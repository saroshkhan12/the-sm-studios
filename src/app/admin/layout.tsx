import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./studio-os.css";

export const metadata: Metadata = {
  "title": "Studio OS | THE SM STUDIOS",
  icons: { icon: "/images/sm-studios-logo-dark.png" },
  "robots": {
    "index": false,
    "follow": false
  }
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
