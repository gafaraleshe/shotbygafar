import type { MetadataRoute } from "next";

const pages = ["", "/booking", "/pricing", "/portfolio", "/services", "/contact", "/faq", "/terms", "/links"];

export default function sitemap(): MetadataRoute.Sitemap {
  return pages.map(p => ({
    url: `https://www.shotbygafar.com${p}`,
    changeFrequency: "weekly",
    priority: p === "" ? 1 : p === "/booking" || p === "/pricing" ? 0.9 : 0.6,
  }));
}
