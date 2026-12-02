import type { Metadata } from "next";
import "./globals.css";
import "./home.css";
import "./theme.css";
import "./liquid-glass.css";
import "./architectural.css";
import "./sm-motion.css";
import "./experience/experience.css";
import { SiteShell } from "@/components/site-shell";
import { AnimationProvider } from "@/components/animation-provider";
import { ThemeProvider } from "@/components/theme-provider";

const themeInitScript = `(() => {
  try {
    const saved = localStorage.getItem("sm-studios-theme");
    const theme = saved === "light" || saved === "dark"
      ? saved
      : (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
  } catch {
    document.documentElement.dataset.theme = "dark";
    document.documentElement.style.colorScheme = "dark";
  }
})();`;

export const metadata: Metadata = {
  metadataBase: new URL("https://smstudios.khansproduction.pk"),
  applicationName: "THE SM STUDIOS",
  manifest: "/manifest.webmanifest",
  icons: { icon: [{ url: "/studio-icon.svg", type: "image/svg+xml" }, { url: "/studio-icon-192.png", sizes: "192x192", type: "image/png" }], apple: [{ url: "/studio-icon-180.png", sizes: "180x180", type: "image/png" }] },
  appleWebApp: { capable: true, title: "SM Studios", statusBarStyle: "default" },
  openGraph: { type: "website", siteName: "THE SM STUDIOS", locale: "en_US" },
  title: "THE SM STUDIOS — From Activism to Art",
  description:
    "Meaningful artwork, expressive designs, and creative pieces inspired by culture, identity, and imagination.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <ThemeProvider>
          <AnimationProvider>
            <SiteShell>{children}</SiteShell>
          </AnimationProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
