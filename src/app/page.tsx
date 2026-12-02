import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Diamond, Globe2, Heart, ShieldCheck } from "lucide-react";
import { collections } from "@/data/catalog";
import { readEtsyProducts } from "@/lib/etsy";
import { CreativeWorlds } from "@/components/creative-worlds";
import { ProductCard } from "@/components/product-card";
import { HeroSlider } from "@/components/hero-slider";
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

  const heroSlides = [
    {
      id: "identity",
      collection: "palestine-identity",
      eyebrow: "THE SM STUDIOS · INDEPENDENT CREATIVE STUDIO",
      firstLine: "From activism to art —",
      firstAccent: "",
      secondLine: "",
      secondAccent: "designs that speak.",
      description: "Creative work with a point of view. Art that carries stories, culture and connection.",
      href: "/shop",
    },
    {
      id: "islamic-art",
      collection: "islamic-art",
      eyebrow: "ISLAMIC ART · FORM & SPIRIT",
      firstLine: "Form, light,",
      firstAccent: "and devotion.",
      secondLine: "A study in",
      secondAccent: "balance.",
      description: "A study in form, light and devotion.",
      href: "/shop?collection=islamic-art",
    },
    {
      id: "digital-artwork",
      collection: "digital-artwork",
      eyebrow: "THE DIGITAL ART STUDIO",
      firstLine: "Original worlds",
      firstAccent: "for your space.",
      secondLine: "Ideas without",
      secondAccent: "edges.",
      description: "Original worlds for your space.",
      href: "/shop?collection=digital-artwork",
    },
  ].flatMap((slide) => {
    const product = products.find((item) => item.collection === slide.collection && item.image);
    const collection = collections.find((item) => item.slug === slide.collection);
    if (!product?.image || !collection) return [];

    return [{
      ...slide,
      image: product.image,
      alt: product.title,
      caption: collection.name.toUpperCase(),
    }];
  });

  return (
    <div className="architectural-home">
      <HeroSlider slides={heroSlides} />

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

<section className="featured-section">
        <div className="section-wrap">
          <ScrollReveal className="section-heading">
            <div>
              <span className="eyebrow light">THE STUDIO EDIT</span>
              <h2>Curated works <em>from the studio.</em></h2>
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

      <section className="studio-experience-feature" aria-labelledby="studio-experience-title">
        <div className="studio-experience-visual">
          <Image src="/landing-pages/secret-pathways-assets/generated/kage-sanmon-preview.webp" alt="Illustration of a Kyoto mountain temple at night" fill sizes="(max-width: 700px) 100vw, 58vw" className="studio-experience-image" />
          <span className="studio-experience-index">IMMERSIVE EDITION / 01</span>
        </div>
        <div className="studio-experience-copy">
          <span className="studio-experience-kicker">BEYOND THE GALLERY</span>
          <h2 id="studio-experience-title">THE SM STUDIOS <em>EXPERIENCE</em></h2>
          <p className="studio-experience-tagline">From Activism to Art — Designs That Speak.</p>
          <p>A five-chapter cinematic journey through a Japanese mountain temple after dark.</p>
          <Link href="/experience" className="studio-experience-link">ENTER THE EXPERIENCE <ArrowUpRight size={17} aria-hidden="true" /></Link>
        </div>
      </section>

      <section className="studio-invitation studio-invitation-editorial" aria-labelledby="studio-invitation-title">
        <div className="studio-invitation-inner">
          <div className="studio-invitation-heading">
            <span className="studio-invitation-kicker"><span aria-hidden="true" /> AN OPEN INVITATION</span>
            <h2 id="studio-invitation-title">Let's create something<br /><em>meaningful.</em></h2>
            <p>Discover art that reflects your story, or get in touch with the studio. We'd love to hear from you.</p>
          </div>
          <div className="studio-invitation-destinations">
            <Link href="/shop" className="studio-invitation-destination studio-invitation-primary">
              <span><small>01 / DISCOVER</small><strong>Explore the gallery</strong><span>Find a piece that speaks to you.</span></span>
              <span className="studio-invitation-arrow"><ArrowUpRight size={22} aria-hidden="true" /></span>
            </Link>
            <Link href="/contact" className="studio-invitation-destination">
              <span><small>02 / CONNECT</small><strong>Contact the studio</strong><span>Start a conversation.</span></span>
              <span className="studio-invitation-arrow"><ArrowUpRight size={22} aria-hidden="true" /></span>
            </Link>
          </div>
        </div>
        <div className="studio-invitation-signature"><span>THE SM STUDIOS</span><span>ART · CULTURE · EXPRESSION</span></div>
      </section>
    </div>
  );
}
