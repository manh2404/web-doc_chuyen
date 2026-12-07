import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const origin = new URL(process.env.APP_URL ?? "http://localhost:3001").origin;
  if (process.env.ALLOW_PUBLIC_INDEX !== "1") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", disallow: ["/admin", "/tai-khoan", "/tu-sach", "/dang-nhap", "/dang-ky", "/quen-mat-khau", "/dat-lai-mat-khau", "/api/"] },
    sitemap: origin + "/sitemap.xml",
  };
}
