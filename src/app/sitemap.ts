import type { MetadataRoute } from "next";
import { readEtsyProducts } from "@/lib/etsy";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = "https://smstudios.khansproduction.pk";
  const paths = ["/", "/shop", "/about", "/contact", "/experience", "/experience/quiet-garden"];
  const products = await readEtsyProducts();
  return [
    ...paths.map(path => ({ url: base + path })),
    ...products.filter(product => product.available && product.slug).map(product => ({
      url: base + "/shop/" + encodeURIComponent(product.slug),
      ...(product.updatedAt && Number.isFinite(Date.parse(product.updatedAt))
        ? { lastModified: new Date(product.updatedAt) } : {}),
    })),
  ];
}
