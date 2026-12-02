import { permanentRedirect } from "next/navigation";

export default function AboutPage() {
  permanentRedirect("/experience#story-origin");
}
