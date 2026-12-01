import type { MetadataRoute } from "next";
import { collections } from "@/data/catalog";
import { readEtsyProducts } from "@/lib/etsy";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = "https://smstudios.khansproduction.pk";
  const paths = ["/", "/shop", "/collections", "/about", "/contact", "/experience", "/experience/quiet-garden",
    ...collections.map(item => "/collections/" + item.slug)];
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
