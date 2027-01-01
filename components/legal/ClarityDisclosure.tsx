const MICROSOFT_PRIVACY_URL = "https://privacy.microsoft.com/en-US/privacystatement";

/** Standard Microsoft Clarity disclosure used across the ModFX privacy-policy rollout. */
export function ClarityDisclosure() {
  return (
    <section className="bg-[color:var(--mh-bg)]" aria-labelledby="microsoft-clarity-disclosure">
      <div className="mh-container pb-8 md:pb-20">
        <article className="mh-prose mx-auto max-w-3xl">
          <h2 id="microsoft-clarity-disclosure">Microsoft Clarity</h2>
      <p>
        We partner with Microsoft Clarity and Microsoft Advertising to capture how you use and interact with our
        website through behavioral metrics, heatmaps, and session replay to improve and market our products/services.
      </p>
      <p>
        Website usage data is captured using first- and third-party cookies and other tracking technologies to
        determine the popularity of products/services and online activity.
      </p>
      <p>We also use this information for site optimization, fraud/security purposes, and advertising.</p>
      <p>
        For more information about how Microsoft collects and uses your data, visit the Microsoft Privacy Statement at{" "}
        <a
          href={MICROSOFT_PRIVACY_URL}
          className=""
          target="_blank"
          rel="noreferrer"
        >
          {MICROSOFT_PRIVACY_URL}
        </a>
        .
      </p>
        </article>
      </div>
    </section>
  );
}
