import type { Metadata } from "next";
import { KageExperience } from "@/components/experience/kage-experience";
import "./kage.css";

export const metadata: Metadata = {
  alternates: { canonical: "/experience" },
  title: "THE SM STUDIOS EXPERIENCE — From Activism to Art",
  openGraph: { title: "THE SM STUDIOS EXPERIENCE", description: "Five immersive chapters exploring the identity, art and collections of THE SM STUDIOS.", images: ["/landing-pages/secret-pathways-assets/generated/kage-sanmon-preview.webp"] },
  description: "Discover the creative world of THE SM STUDIOS through an immersive artistic journey.",
};

export default function ExperiencePage() {
  return <KageExperience />;
}
