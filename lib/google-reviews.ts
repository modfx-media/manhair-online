import { cache } from "react";
import { connection } from "next/server";
import {
  cleanReviewQuote,
  fiveStarReviews,
  googleReviewsMeta,
  isFiveStarReview,
  type GoogleReview,
  type GoogleReviewsMeta,
} from "./reviews";
import { isProductionBuild } from "./cms/safe";

const REVIEWS_REVALIDATE_SECONDS = 60 * 60 * 24 * 3;
const PLACES_TIMEOUT_MS = 5000;
const PLACES_FIELD_MASK = "id,rating,userRatingCount,googleMapsUri,reviews";

export type GoogleReviewsPayload = {
  reviews: GoogleReview[];
  meta: GoogleReviewsMeta;
};

type PlacesReview = {
  rating?: number;
  relativePublishTimeDescription?: string;
  text?: { text?: string };
  originalText?: { text?: string };
  authorAttribution?: { displayName?: string };
};

type PlacesDetailsResponse = {
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  reviews?: PlacesReview[];
  error?: { message?: string; status?: string };
};

function reviewKey(review: GoogleReview): string {
  return `${review.name.trim().toLowerCase()}\n${review.quote.trim()}`;
}

function uniqueFiveStarReviews(
  primary: GoogleReview[],
  extra: GoogleReview[],
): GoogleReview[] {
  const seen = new Set<string>();
  const merged: GoogleReview[] = [];
  for (const review of [...primary, ...extra]) {
    if (!isFiveStarReview(review)) continue;
    const key = reviewKey(review);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(review);
  }
  return merged;
}

function fallbackPayload(): GoogleReviewsPayload {
  const reviews = uniqueFiveStarReviews(fiveStarReviews, []);
  return {
    reviews,
    meta: {
      ...googleReviewsMeta,
      fiveStarCount: reviews.length,
    },
  };
}

function mapPlaceReview(review: PlacesReview): GoogleReview | null {
  const quote = cleanReviewQuote(
    review.text?.text ?? review.originalText?.text ?? "",
  );
  const name = review.authorAttribution?.displayName?.trim() ?? "";
  const rating = review.rating ?? 0;

  if (rating !== 5 || !quote || !name) return null;

  return {
    quote,
    name,
    rating: 5,
    relativeTime: review.relativePublishTimeDescription,
  };
}

function placesApiKey(): string {
  return (
    process.env.GOOGLE_PLACES_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim() ||
    ""
  );
}

function placesConfigured(): boolean {
  const apiKey = placesApiKey();
  const placeId =
    process.env.GOOGLE_PLACE_ID?.trim() || googleReviewsMeta.placeId;
  return Boolean(apiKey && placeId && !placeId.startsWith("REPLACE_"));
}

/**
 * Live Places payload only. Throws on a failed or incomplete response so the
 * static review count is never written into the fetch cache.
 */
export async function fetchLiveGoogleReviews(): Promise<GoogleReviewsPayload> {
  const apiKey = placesApiKey();
  const placeId =
    process.env.GOOGLE_PLACE_ID?.trim() || googleReviewsMeta.placeId;

  if (!apiKey || !placeId || placeId.startsWith("REPLACE_")) {
    throw new Error("Google Places credentials are not configured");
  }

  const response = await fetch(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`,
    {
      headers: {
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": PLACES_FIELD_MASK,
      },
      signal: AbortSignal.timeout(PLACES_TIMEOUT_MS),
      next: {
        revalidate: REVIEWS_REVALIDATE_SECONDS,
        tags: ["google-reviews"],
      },
    },
  );

  const data = (await response.json()) as PlacesDetailsResponse;

  if (!response.ok || data.error) {
    throw new Error(
      data.error?.message ?? response.statusText ?? "Google Places request failed",
    );
  }

  if (typeof data.rating !== "number" || typeof data.userRatingCount !== "number") {
    throw new Error("Google Places response did not include a rating and review count");
  }

  const liveReviews = (data.reviews ?? [])
    .map(mapPlaceReview)
    .filter((review): review is GoogleReview => review !== null);

  const reviews = uniqueFiveStarReviews(liveReviews, fiveStarReviews);
  if (reviews.length === 0) {
    throw new Error("Google Places response did not include a usable review");
  }

  return {
    reviews,
    meta: {
      rating: data.rating,
      reviewCount: data.userRatingCount,
      fiveStarCount: reviews.length,
      placeId,
      reviewsUrl: data.googleMapsUri ?? googleReviewsMeta.reviewsUrl,
    },
  };
}

/**
 * Places API (New), then every 5-star review with text.
 * Google returns at most 5 most-relevant reviews. Those are merged
 * with verified on-file 5-star Google quotes so the site can show
 * more than Google's 5-review cap.
 *
 * Unconfigured Places keeps the designed static reviews and stays cacheable.
 * A configured request that fails is not stored: the current request renders
 * the static fallback after `connection()`, except during `next build`.
 */
export const getDisplayedGoogleReviews = cache(
  async (): Promise<GoogleReviewsPayload> => {
    if (!placesConfigured()) return fallbackPayload();

    try {
      return await fetchLiveGoogleReviews();
    } catch (error) {
      console.error("Google Places reviews fetch error:", error);
      if (!isProductionBuild()) await connection();
      return fallbackPayload();
    }
  },
);
