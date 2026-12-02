"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

type AtelierArtwork = { id: string; slug: string; image: string; title: string; collection: string };

function ExhibitionImage({ artwork, priority }: { artwork: AtelierArtwork; priority: boolean }) {
  const [failed, setFailed] = useState(false);
  return failed ? <span className="va-image-fallback">Artwork preview unavailable</span> : <Image src={artwork.image} alt={artwork.title} fill priority={priority} sizes="(max-width: 760px) 75vw, (max-width: 1200px) 35vw, 480px" style={{ objectFit: "contain", objectPosition: "center" }} onError={() => setFailed(true)} />;
}

export function AtelierHero({ artworks }: { artworks: AtelierArtwork[] }) {
  const [index, setIndex] = useState(0);
  const artwork = artworks[index] ?? artworks[0];
  const move = (direction: number) => setIndex(current => artworks.length ? (current + direction + artworks.length) % artworks.length : 0);
  return <section className="va-hero" aria-labelledby="va-title">
    <div className="va-hero-copy">
      <span className="va-kicker"><span aria-hidden="true" /> THE VIRTUAL ATELIER</span>
      <h1 id="va-title">From activism to art.<br /><em>Designs that speak.</em></h1>
      <p>Every piece tells a story. Every design carries meaning. Discover art shaped by culture, identity and imagination.</p>
      <div className="va-actions"><Link className="va-primary" href="/shop">Explore the Gallery <ArrowUpRight size={18} aria-hidden="true" /></Link><Link className="va-secondary" href="/experience">Enter the Experience <ArrowUpRight size={16} aria-hidden="true" /></Link></div>
      <div className="va-edition"><span>THE SM STUDIOS</span><span>ART · CULTURE · EXPRESSION</span></div>
    </div>
    <div className="va-exhibit">
      <div className="va-room">
        <div className="va-architecture" aria-hidden="true"><div className="va-side-wall" /><div className="va-arch-outline" /><div className="va-arch" /><div className="va-floor" /><div className="va-light" /><div className="va-plinth" /></div>
        <div className="va-mount">
          <div className="va-picture">
            {artwork ? <Link href={"/shop/" + artwork.slug} aria-label={"View " + artwork.title} className="va-image-link"><ExhibitionImage key={artwork.id} artwork={artwork} priority={index === 0} /></Link> : <div className="va-image-fallback"><Image src="/images/sm-studios-logo-dark.png" alt="THE SM STUDIOS" width={144} height={98} style={{ objectFit: "contain" }} /><span>Explore our studio</span></div>}
          </div>
        </div>
        <span className="va-room-label" aria-hidden="true">THE STUDIO EXHIBITION / 01</span>
      </div>
      <div className="va-caption">
        <div className="va-art-info" aria-live="polite"><span className="va-kicker">{artwork?.collection ?? "THE SM STUDIOS"}</span>{artwork ? <Link href={"/shop/" + artwork.slug}>{artwork.title} <ArrowUpRight size={14} aria-hidden="true" /></Link> : <Link href="/shop">Discover the gallery <ArrowUpRight size={14} aria-hidden="true" /></Link>}</div>
        {artworks.length > 1 && <div className="va-controls" role="group" aria-label="Featured artwork navigation"><button type="button" onClick={() => move(-1)} aria-label="Previous artwork"><ChevronLeft size={18} /></button><span aria-label={`Artwork ${index + 1} of ${artworks.length}`}>{String(index + 1).padStart(2,"0")} / {String(artworks.length).padStart(2,"0")}</span><button type="button" onClick={() => move(1)} aria-label="Next artwork"><ChevronRight size={18} /></button></div>}
      </div>
    </div>
  </section>;
}
