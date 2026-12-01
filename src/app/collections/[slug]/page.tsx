import { notFound, permanentRedirect } from "next/navigation";
import { collections } from "@/data/catalog";

export default function Collection({ params }: { params: { slug: string } }) {
  if (!collections.some(item => item.slug === params.slug)) notFound();
  permanentRedirect("/shop?collection=" + encodeURIComponent(params.slug));
}
