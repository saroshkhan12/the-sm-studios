import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  "title": "Contact the Studio | THE SM STUDIOS",
  "description": "Contact THE SM STUDIOS about artwork, orders and creative enquiries.",
  "alternates": {
    "canonical": "/contact"
  }
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
