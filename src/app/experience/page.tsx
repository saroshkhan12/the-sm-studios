import type { Metadata } from "next";
import { KageExperience } from "@/components/experience/kage-experience";
import "./kage.css";
import "./studio-experience.css";
import Link from "next/link";
import { StudioEditorial } from "@/components/experience/studio-editorial";

export const metadata: Metadata = {
  alternates: { canonical: "/experience" },
  title: "Beyond the Art — The Studio Experience | THE SM STUDIOS",
  openGraph: { title: "THE SM STUDIOS EXPERIENCE", description: "Five chapters through a Japanese mountain temple after dark.", images: ["/landing-pages/secret-pathways-assets/generated/kage-sanmon-preview.webp"] },
  description: "Discover the story, art and philosophy of THE SM STUDIOS, a five-chapter Kyoto temple journey, and The Quiet Garden.",
};

export const dynamic = "force-dynamic";

export default function ExperiencePage() {
  return <div className="studio-unified-experience">
    <section className="studio-experience-intro" aria-label="Beyond the art">
      <div><span className="studio-experience-label">THE SM STUDIOS / BEYOND THE ART</span><p className="studio-experience-statement">Every piece tells a story.<br />Every design carries meaning.</p><p className="studio-experience-motto">From Activism to Art — Designs That Speak.</p></div>
      <nav aria-label="Studio experience destinations"><a href="#immersive-journey">Enter the immersive experience <span aria-hidden="true">↘</span></a><a href="#story-origin">Discover the studio <span aria-hidden="true">↓</span></a><Link href="/experience/quiet-garden">The Quiet Garden <span aria-hidden="true">↗</span></Link></nav>
    </section>
    <div id="immersive-journey"><KageExperience /></div>
    <div className="studio-experience-threshold"><span className="studio-experience-label">BEYOND THE JOURNEY</span><p>Art, culture and expression.</p><a href="#story-origin">Continue to our story <span aria-hidden="true">↓</span></a></div>
    <StudioEditorial />
  </div>;
}
