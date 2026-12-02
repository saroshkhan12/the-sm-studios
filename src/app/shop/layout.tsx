import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  "title": "Shop Original Artwork | THE SM STUDIOS",
  "description": "Discover expressive artwork, prints and apparel from THE SM STUDIOS.",
  "alternates": {
    "canonical": "/shop"
  }
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
