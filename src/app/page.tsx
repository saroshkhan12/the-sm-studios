import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Diamond, Globe2, Heart, ShieldCheck } from "lucide-react";
import { collections } from "@/data/catalog";
import { readEtsyProducts } from "@/lib/etsy";
import { CreativeWorlds } from "@/components/creative-worlds";
import { ProductCard } from "@/components/product-card";
import { AtelierHero } from "@/components/virtual-atelier/atelier-hero";
import "./virtual-atelier.css";
import { ScrollReveal, StaggerItem, StaggerReveal } from "@/components/scroll-reveal";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function Home() {
  const products = await readEtsyProducts();
  const featuredProducts = products.filter(product => product.available && product.image).slice(0, 4);

  const featuredCollections = collections.map(item => ({
    slug: item.slug, name: item.name, subtitle: item.subtitle, number: item.number,
    image: products.find(product => product.collection === item.slug && product.image)?.image,
  }));

  const philosophyArtwork =
    products.find(
      (product) =>
        product.image &&
        (product.collection === "palestine-identity" || product.collection === "islamic-art"),
    ) ?? products.find((product) => product.image);

  const heroArtworks = collections.flatMap(collection => {
    const product = products.find(item => item.collection === collection.slug && item.available && item.image);
    return product?.image ? [{ id: product.id, slug: product.slug, image: product.image, title: product.title, collection: collection.name }] : [];
  }).slice(0, 4);

  return (
    <div className="architectural-home virtual-atelier">
      <AtelierHero artworks={heroArtworks} />

<section className="brand-values" aria-label="Studio values">
        <div>
          <Diamond aria-hidden="true" />
          <span className="benefit-copy"><strong>PREMIUM QUALITY</strong><small>Art &amp; Designs</small></span>
        </div>
        <div>
          <Globe2 aria-hidden="true" />
          <span className="benefit-copy"><strong>WORLDWIDE</strong><small>Shipping</small></span>
        </div>
        <div>
          <ShieldCheck aria-hidden="true" />
          <span className="benefit-copy"><strong>SECURE CHECKOUT</strong><small>via Etsy</small></span>
        </div>
        <div>
          <Heart aria-hidden="true" />
          <span className="benefit-copy"><strong>A CREATIVE COMMUNITY</strong></span>
        </div>
      </section>

<section className="featured-section">
        <div className="section-wrap">
          <ScrollReveal className="section-heading">
            <div>
              <span className="eyebrow light">THE FEATURED EXHIBITION</span>
              <h2>Art that <em>carries meaning.</em></h2>
            </div>
            <Link className="text-link light-link" href="/shop">
              DISCOVER THE SHOP <ArrowUpRight size={15} />
            </Link>
          </ScrollReveal>
          {featuredProducts.length ? (
            <StaggerReveal className="product-grid studio-editorial-products">
              {featuredProducts.map((product) => (
                <StaggerItem key={product.id}>
                  <ProductCard product={product} />
                </StaggerItem>
              ))}
            </StaggerReveal>
          ) : (
            <ScrollReveal className="catalog-note">
              <span className="note-symbol" aria-hidden="true"></span>
              <div>
                <span className="eyebrow light">THE FIRST EDITION IS TAKING SHAPE</span>
                <h3>Original work.<br /><em>Coming into focus.</em></h3>
                <p>
                  Our verified catalog is being prepared. We’ll share the
                  artwork, details and prices as soon as they’re confirmed.
                </p>
                <Link className="btn btn-outline-light" href="/shop">
                  VISIT THE SHOP <ArrowUpRight size={15} />
                </Link>
              </div>
            </ScrollReveal>
          )}
        </div>
      </section>

      <section className="collections-section home-collections-section section-wrap" aria-labelledby="home-collections-title">
        <ScrollReveal className="home-collections-intro">
          <div className="home-collections-title">
            <span className="eyebrow">THE WORLD OF THE STUDIO</span>
            <h2 id="home-collections-title">Explore the <em>creative worlds.</em></h2>
          </div>
          <div className="home-collections-description">
            <p>Six distinct creative worlds, brought together by art with meaning. Discover pieces shaped by culture, identity and imagination.</p>
            <Link className="text-link" href="/shop">
              EXPLORE THE GALLERY <ArrowUpRight size={15} />
            </Link>
          </div>
        </ScrollReveal>
        <CreativeWorlds items={featuredCollections} />
      </section>

<section className="editorial-manifesto">
        <div className="editorial-manifesto-inner">
          <ScrollReveal className="manifesto-artwork" variant="slideInLeft">
            {philosophyArtwork?.image ? (
              <Image
                src={philosophyArtwork.image}
                alt={philosophyArtwork.title}
                fill
                sizes="(max-width: 700px) 100vw, 48vw"
                className="manifesto-image"
              />
            ) : (
              <div className="manifesto-artwork-fallback" aria-hidden="true">
                <span>THE SM</span>
                <strong>STUDIOS</strong>
              </div>
            )}
            <span className="manifesto-artwork-label">ART · CULTURE · IDENTITY</span>
            <span className="manifesto-artwork-index">EST. IN IDEAS / 001</span>
          </ScrollReveal>

          <ScrollReveal className="editorial-manifesto-copy" variant="slideInRight">
            <span className="eyebrow light">ART · CULTURE · EXPRESSION</span>
            <h2>More than an image.<br /><em>A deeper expression.</em></h2>
            <span className="manifesto-rule" aria-hidden="true"></span>
            <p>
              Every design begins with an idea. Every artwork carries a story.
              At THE SM STUDIOS, creativity is more than decoration. It is a
              way to express identity, preserve culture, communicate emotion,
              and connect people through art.
            </p>
            
            <Link href="/experience" className="manifesto-link">
              DISCOVER THE EXPERIENCE <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </ScrollReveal>
        </div>
      </section>

<section className="studio-experience-feature" aria-labelledby="studio-experience-title">
        <div className="studio-experience-visual">
          <Image src="/landing-pages/secret-pathways-assets/generated/kage-sanmon-preview.webp" alt="Illustration of a Kyoto mountain temple at night" fill sizes="(max-width: 700px) 100vw, 58vw" className="studio-experience-image" />
          <span className="studio-experience-index">IMMERSIVE EDITION / 01</span>
        </div>
        <div className="studio-experience-copy">
          <span className="studio-experience-kicker">BEYOND THE GALLERY</span>
          <h2 id="studio-experience-title">THE SM STUDIOS <em>EXPERIENCE</em></h2>
          <p className="studio-experience-tagline">From Activism to Art — Designs That Speak.</p>
          <p>Discover our creative philosophy through a five-chapter cinematic journey.</p>
          <Link href="/experience" className="studio-experience-link">ENTER THE EXPERIENCE <ArrowUpRight size={17} aria-hidden="true" /></Link>
        </div>
      </section>

      <section className="studio-invitation" aria-labelledby="studio-invitation-title">
        <div><span className="eyebrow">AN OPEN INVITATION</span><h2 id="studio-invitation-title">Discover art that <em>speaks to you.</em></h2></div>
        <div><p>Discover the artwork, get to know the studio or start a conversation.</p><div className="studio-invitation-actions"><Link className="btn btn-light" href="/contact">CONTACT THE STUDIO <ArrowUpRight size={16} aria-hidden="true" /></Link><Link className="text-link" href="/shop">EXPLORE THE GALLERY <ArrowUpRight size={15} aria-hidden="true" /></Link></div></div>
      </section>
    </div>
  );
}
