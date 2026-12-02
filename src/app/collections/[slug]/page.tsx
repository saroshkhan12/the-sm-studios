import { notFound, permanentRedirect } from "next/navigation";
import { collections } from "@/data/catalog";

export default async function Collection({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!collections.some(item => item.slug === slug)) notFound();
  permanentRedirect("/shop?collection=" + encodeURIComponent(slug));
}
