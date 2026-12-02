"use client";
import { LoadingIndicator } from "@/components/sm-motion";

import Link from "next/link";
import { useCallback, useEffect, useState, useRef } from "react";
import { ArrowUpRight, Maximize, Minimize, RotateCcw } from "lucide-react";
import { LandingPageFrame } from "./threeui/LandingPageFrame";
import { GEIST, INSTRUMENT_SERIF, NEWSREADER, usePageTypography, type PageFont, type PageTypographyRecipe } from "./threeui/pageTypography";

const ONEST: PageFont = {
  value: "onest", label: "Onest",
  stack: "'Onest', system-ui, -apple-system, 'Helvetica Neue', sans-serif",
};
const px = (value: number) => `${Number(value.toFixed(3))}px`;
// The original registered Kage typography recipe, isolated from unrelated pages.
const KAGE_TYPOGRAPHY: PageTypographyRecipe = {
  headingFonts: [ONEST, INSTRUMENT_SERIF, NEWSREADER, GEIST],
  bodyFonts: [ONEST, GEIST, NEWSREADER, INSTRUMENT_SERIF],
  headingWeights: ["400", "500", "600", "700"],
  headingWeight: "400",
  bodyWeights: ["300", "400", "500", "600"],
  bodyWeight: "300",
  primaryColor: "#e0231c",
  headingSize: [30, 46, 72],
  bodySize: [13, 17, 24],
  headingLetterSpacing: [-0.06, -0.012, 0.12],
  css: (type) => `
:root {
  --vermilion: ${type.primary};
  --ember: ${type.retone("#ff5a3c")};
}
body { font-family: ${type.body}; }
body, .body, .body-lg, .num { font-weight: ${type.bodyWeight}; }
h1:not(.jp), h2:not(.jp), h3:not(.jp), .display:not(.jp) {
  font-family: ${type.heading};
  font-weight: ${type.headingWeight};
}
.display { letter-spacing: ${type.headingLetterSpacing}em; }
.h-hero { font-size: clamp(26px, 3.05vw, ${px(type.headingSize)}); }
.h-sec { font-size: clamp(30px, 4vw, ${px((type.headingSize * 60) / 46)}); }
.body-lg { font-size: clamp(14px, 1.02vw, ${px(type.bodySize)}); }
.body { font-size: ${px(Math.max(11, type.bodySize - 3))}; }
`,
};

export function KageExperience() {
  const [revision, setRevision] = useState(0);
  const [status, setStatus] = useState<"loading" | "loaded" | "lost" | "unavailable">("loading");
  const observed = useRef(new WeakSet<Document>());
  const stageRef = useRef<HTMLDivElement>(null);
  const expandRef = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    const sync = () => {
      setFullscreen(document.fullscreenElement === stageRef.current);
      if (!document.fullscreenElement) expandRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  useEffect(() => {
    if (!expanded) return;
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setExpanded(false); expandRef.current?.focus(); }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [expanded]);
  async function expand() {
    const stage = stageRef.current;
    if (!stage) return;
    if (document.fullscreenElement === stage) { try { await document.exitFullscreen(); } catch {} return; }
    if (expanded) { setExpanded(false); return; }
    if (typeof stage.requestFullscreen === "function") {
      try { await stage.requestFullscreen(); return; } catch {}
    }
    setExpanded(true);
  }
  const customization = usePageTypography(KAGE_TYPOGRAPHY, {
    headingFont: "onest", bodyFont: "onest", headingWeight: "400",
    bodyWeight: "300", primaryColor: "#e0231c", headingSize: 46,
    bodySize: 17, headingLetterSpacing: -0.012,
  });
  const observeScene = useCallback((frame: HTMLIFrameElement) => {
    const doc = frame.contentDocument;
    if (!doc || doc.readyState === "loading" || doc.URL === "about:blank") return;
    // Presentation-only text changes in the loaded document. Original source and authored geometry stay untouched.
    doc.title = "THE SM STUDIOS EXPERIENCE — From Activism to Art";
    const wordmark = doc.querySelector(".brand-tx > b");
    if (wordmark) wordmark.textContent = "THE SM STUDIOS";
    const intro = doc.querySelector("#gate .lead");
    if (intro?.textContent?.includes("Kage begins")) intro.textContent = intro.textContent.replace("Kage begins", "The journey begins");
    if (!doc.getElementById("sm-experience-branding")) {
      const style = doc.createElement("style"); style.id = "sm-experience-branding";
      style.textContent = ".brand-tx b{font-size:clamp(11px,1.15vw,17px);letter-spacing:.06em;white-space:nowrap}";
      doc.head.append(style);
    }
    const canvas = doc.querySelector("#gl");
    if (!canvas) { setStatus("unavailable"); return; }
    if (observed.current.has(doc)) return;
    observed.current.add(doc);
    setStatus("loaded");
    canvas.addEventListener("webglcontextlost", () => setStatus("lost"), { once: true });
  }, []);

  function restart() {
    setStatus("loading");
    setRevision((current) => current + 1);
  }

  return (
    <section className="sm-kage" aria-labelledby="kage-title">
      <div className="sm-kage-bar">
        <div className="sm-kage-brand">
          <span>THE SM STUDIOS / IMMERSIVE EDITION</span>
          <h1 id="kage-title">THE SM STUDIOS EXPERIENCE</h1>
        </div>
        <div className="sm-kage-actions">
          <button type="button" onClick={restart} aria-label="Restart experience"><RotateCcw size={16} aria-hidden="true" /> Restart</button>
          <button type="button" ref={expandRef} aria-label="Expand experience" onClick={expand}><Maximize size={16} aria-hidden="true" /> Expand</button>
        </div>
      </div>
      <div ref={stageRef} className={"sm-kage-stage" + (expanded ? " is-expanded" : "")}>
        <LandingPageFrame key={revision} className="sm-kage-frame" title="THE SM STUDIOS EXPERIENCE — From Activism to Art" sourceUrl="/landing-pages/sm-studio-experience.html" customization={customization} applyScene={observeScene} />
        {(expanded || fullscreen) && <button className="sm-kage-exit-expanded" type="button" aria-label="Exit expanded experience" onClick={expand}><Minimize size={16} aria-hidden="true" /> Exit expanded view</button>}
        {status === "loading" && <p className="sm-kage-status sm-motion-loading-row" role="status"><LoadingIndicator variant="orbit" label="Preparing experience" decorative /> Preparing the studio experience…</p>}
        {(status === "lost" || status === "unavailable") && (
          <div className="sm-kage-status sm-kage-error" role="status">
            <p>{status === "lost" ? "The graphics context was interrupted." : "The experience document could not load."}</p>
            <button type="button" onClick={restart}>Reload experience</button>
          </div>
        )}
      </div>
      <div className="sm-kage-colophon">
        <p>Five chapters. Scroll inside the scene to discover our art, culture and creative collections.</p>
        <p className="sm-kage-credit">Presented by THE SM STUDIOS · Original Kage experience by ThreeUI.</p>
        <Link href="/shop">Return to the gallery <ArrowUpRight size={15} aria-hidden="true" /></Link>
      </div>
      <noscript><p><a href="/landing-pages/sm-studio-experience.html">Open the studio experience</a> or <a href="/shop">return to the gallery</a>.</p></noscript>
    </section>
  );
}
