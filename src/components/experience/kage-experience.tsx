"use client";
import { LoadingIndicator } from "@/components/sm-motion";

import { useCallback, useEffect, useState, useRef } from "react";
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

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => { root.style.overflow = previous; };
  }, []);
  const restart = useCallback(() => {
    setStatus("loading");
    setRevision(current => current + 1);
  }, []);
  const customization = usePageTypography(KAGE_TYPOGRAPHY, {
    headingFont: "onest", bodyFont: "onest", headingWeight: "400",
    bodyWeight: "300", primaryColor: "#e0231c", headingSize: 46,
    bodySize: 17, headingLetterSpacing: -0.012,
  });
  const observeScene = useCallback((frame: HTMLIFrameElement) => {
    const doc = frame.contentDocument;
    if (!doc || doc.readyState === "loading" || doc.URL === "about:blank") return;
    const canvas = doc.querySelector("#gl");
    if (!canvas) { setStatus("unavailable"); return; }
    if (observed.current.has(doc)) return;
    observed.current.add(doc);
    const restartButton = doc.getElementById("sm-restart");
    restartButton?.addEventListener("click", restart);
    const fullscreenButton = doc.getElementById("sm-fullscreen");
    const stage = stageRef.current;
    if (fullscreenButton) {
      if (!stage?.requestFullscreen || !document.fullscreenEnabled) fullscreenButton.hidden = true;
      fullscreenButton.addEventListener("click", async () => {
        try {
          if (document.fullscreenElement === stage) await document.exitFullscreen();
          else await stage?.requestFullscreen();
        } catch { fullscreenButton.hidden = true; }
      });
    }
    setStatus("loaded");
    canvas.addEventListener("webglcontextlost", () => setStatus("lost"), { once: true });
  }, [restart]);

  return (
    <section className="sm-kage" aria-labelledby="kage-title">
      <h1 id="kage-title" className="sm-kage-sr">THE SM STUDIOS EXPERIENCE — From Activism to Art</h1>
      <div ref={stageRef} className="sm-kage-stage">
        <LandingPageFrame allowTopNavigationByUserActivation key={revision} className="sm-kage-frame" title="THE SM STUDIOS EXPERIENCE — From Activism to Art" sourceUrl="/landing-pages/sm-studio-experience.html" customization={customization} applyScene={observeScene} />
        {status === "loading" && <p className="sm-kage-status sm-motion-loading-row" role="status"><LoadingIndicator variant="orbit" label="Preparing experience" decorative /> Preparing the studio experience…</p>}
        {(status === "lost" || status === "unavailable") && (
          <div className="sm-kage-status sm-kage-error" role="status">
            <p>{status === "lost" ? "The graphics context was interrupted." : "The experience document could not load."}</p>
            <button type="button" onClick={restart}>Reload experience</button>
            <a href="/shop">Exit to gallery</a>
          </div>
        )}
      </div>
      <noscript><a className="sm-kage-noscript" href="/shop">Return to the gallery</a></noscript>
    </section>
  );
}
