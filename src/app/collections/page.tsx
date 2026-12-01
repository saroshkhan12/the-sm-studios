
import type { Metadata } from "next";
import { collections } from "@/data/catalog";
import { readEtsyProducts } from "@/lib/etsy";
import { CollectionCard } from "@/components/collection-card";
import { ScrollReveal, StaggerItem, StaggerReveal } from "@/components/scroll-reveal";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Art Collections | THE SM STUDIOS",
  description: "Explore six creative worlds connected by art, culture and expression.",
  alternates: { canonical: "/collections" },
};

export default async function Collections() {
  const products = await readEtsyProducts();

  return (
    <div className="page-shell">
      <ScrollReveal className="page-hero" variant="fadeDown">
        <span className="eyebrow">SIX WORLDS · ONE STUDIO</span>
        <h1>Explore our<br /><em>collections.</em></h1>
        <p>Different visual languages, connected by a shared belief in art with meaning.</p>
      </ScrollReveal>
      <StaggerReveal className="collection-grid collection-grid-page">
        {collections.map((item, index) => (
          <StaggerItem className="collection-reveal" key={item.slug}>
            <CollectionCard
              item={item}
              index={index}
              image={products.find((product) => product.collection === item.slug && product.image)?.image}
            />
          </StaggerItem>
        ))}
      </StaggerReveal>
    </div>
  );
}
