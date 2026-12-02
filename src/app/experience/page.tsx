import type { Metadata } from "next";
import { KageExperience } from "@/components/experience/kage-experience";
import "./kage.css";

export const metadata: Metadata = {
  alternates: { canonical: "/experience" },
  title: "THE SM STUDIOS EXPERIENCE — Where stillness reveals the unseen",
  openGraph: { title: "THE SM STUDIOS EXPERIENCE", description: "Five chapters through a Japanese mountain temple after dark.", images: ["/landing-pages/secret-pathways-assets/generated/kage-sanmon-preview.webp"] },
  description: "A five-chapter cinematic journey through a Kyoto mountain temple after dark.",
};

export default function ExperiencePage() {
  return <KageExperience />;
}
