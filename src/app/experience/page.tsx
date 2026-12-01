import type { Metadata } from "next";
import { KageExperience } from "@/components/experience/kage-experience";
import "./kage.css";

export const metadata: Metadata = {
  alternates: { canonical: "/experience" },
  title: "Kage — An Immersive Night Walk | THE SM STUDIOS",
  description: "Explore Kage, a five-chapter WebGL journey through a Kyoto mountain temple after dark.",
};

export default function ExperiencePage() {
  return <KageExperience />;
}
