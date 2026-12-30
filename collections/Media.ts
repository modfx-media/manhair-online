import type { CollectionConfig } from "payload";
import { anyone, payloadOwner } from "./access";
import { cmsAfterChange, cmsAfterDelete } from "./revalidate";

export const Media: CollectionConfig = {
  slug: "media",
  access: {
    create: payloadOwner,
    delete: payloadOwner,
    read: anyone,
    update: payloadOwner,
  },
  fields: [
    {
      name: "alt",
      type: "text",
    },
  ],
  hooks: {
    afterChange: [cmsAfterChange("cms-media")],
    afterDelete: [cmsAfterDelete("cms-media")],
  },
  upload: true,
};
