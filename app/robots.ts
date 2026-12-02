import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/creators", "/creators/"],
        disallow: [
          "/admin",
          "/client",
          "/creator/",
          "/creator$",
          "/checkout",
          "/book/",
          "/api/",
          "/onboarding/",
          "/reset-password/",
          "/design-system",
        ],
      },
    ],
    sitemap: env.AUTH_URL + "/sitemap.xml",
  };
}
