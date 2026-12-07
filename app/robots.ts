import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/studio", "/pay", "/api"] },
    sitemap: "https://www.shotbygafar.com/sitemap.xml",
  };
}
