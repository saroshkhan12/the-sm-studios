"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, MoveUpRight, Pause, Play } from "lucide-react";
import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { useSwipeNavigation } from "@/hooks/use-swipe-navigation";
import { InteractiveHeroImage } from "@/components/interactive-hero-image";
import { MagneticLink } from "@/components/magnetic-link";

export type HeroSlide = {
  id: string;
  eyebrow: string;
  firstLine: string;
  firstAccent: string;
  secondLine: string;
  secondAccent: string;
  description: string;
  image?: string;
  alt: string;
  caption: string;
  href: string;
};

const fallbackSlide: HeroSlide = {
  id: "studio",
  eyebrow: "INDEPENDENT CREATIVE STUDIO",
  firstLine: "From activism to art —",
  firstAccent: "",
  secondLine: "",
  secondAccent: "designs that speak.",
  description:
    "Meaningful artwork, expressive designs, and creative pieces inspired by culture, identity, and imagination.",
  alt: "",
  caption: "ART · CULTURE · EXPRESSION",
  href: "/shop",
};

export function HeroSlider({ slides }: { slides: HeroSlide[] }) {
  const reduceMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoplayPaused, setAutoplayPaused] = useState(false);
  const [pointerInside, setPointerInside] = useState(false);
  const shouldPauseAutoplay = autoplayPaused || pointerInside;
  const availableSlides = slides.length ? slides : [fallbackSlide];
  const slideCount = availableSlides.length;
  const slide = availableSlides[activeIndex] ?? availableSlides[0];
  const slideTransition = {
    duration: reduceMotion ? 0 : 0.42,
    ease: [0.22, 1, 0.36, 1] as const,
  };

  useEffect(() => {
    if (reduceMotion !== false || shouldPauseAutoplay || slideCount < 2) return;

    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % slideCount);
    }, 7500);

    return () => window.clearInterval(timer);
  }, [shouldPauseAutoplay, reduceMotion, slideCount]);

  function showSlide(index: number) {
    setAutoplayPaused(true);
    setActiveIndex((index + slideCount) % slideCount);
  }

  const swipeHandlers = useSwipeNavigation((direction) => {
    showSlide(activeIndex + (direction === "next" ? 1 : -1));
  });

  return (
    <section
      className="hero architectural-hero"
      aria-label="Featured artwork"
      aria-roledescription="carousel"
      tabIndex={0}
      {...swipeHandlers}
      data-autoplay-paused={shouldPauseAutoplay ? "true" : "false"}
      onPointerEnter={(event) => { if (event.pointerType !== "touch") setPointerInside(true); }}
      onPointerLeave={() => setPointerInside(false)}
      onFocusCapture={(event) => {
        if (!(event.target instanceof HTMLElement) || !event.target.closest("[data-rotation-control]")) setAutoplayPaused(true);
      }}
    >
      <div className="hero-architecture" aria-hidden="true"><span /><span /><span /><span className="hero-architecture-floor" /></div>
      <AnimatePresence mode="wait" initial={false}>
        <m.div
          key={`copy-${slide.id}`}
          className="hero-copy"
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
          transition={slideTransition}
          role="group"
          aria-live="off"
          aria-roledescription="slide"
          aria-label={`${activeIndex + 1} of ${slideCount}`}
        >
          <span className="eyebrow light">{slide.eyebrow}</span>
          <h1>
            <span>
              {slide.firstLine}{slide.firstAccent && <> <em>{slide.firstAccent}</em></>}
            </span>
            <br />
            <span>
              {slide.secondLine}{slide.secondLine && slide.secondAccent ? " " : ""}<em>{slide.secondAccent}</em>
            </span>
          </h1>
          <p>{slide.description}</p>
          <div className="hero-buttons">
            <MagneticLink
              className="btn btn-light"
              href={slide.href}
              data-cursor="SHOP"
            >
              Explore the Gallery <MoveUpRight size={16} aria-hidden="true" />
            </MagneticLink>
            <Link className="btn btn-outline-light studio-hero-experience" href="/experience">
              Enter the Experience <MoveUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </m.div>
      </AnimatePresence>

      <AnimatePresence mode="wait" initial={false}>
        <m.div
          key={`art-${slide.id}`}
          className="hero-art-reveal"
          initial={reduceMotion ? false : { opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, x: -10 }}
          transition={slideTransition}
        >
          <InteractiveHeroImage
            src={slide.image}
            alt={slide.alt}
            caption={slide.caption}
            currentSlide={activeIndex + 1}
            totalSlides={slideCount}
          />
        </m.div>
      </AnimatePresence>

      <div className="hero-bottom">
        <div className="hero-pagination">
          <span className="hero-page-current">
            {String(activeIndex + 1).padStart(2, "0")}
          </span>
          <span className="hero-page-divider" aria-hidden="true">/</span>
          <span className="hero-page-total">
            {String(slideCount).padStart(2, "0")}
          </span>
          <div className="hero-pagination-dots" role="group" aria-label="Choose a slide">
            {availableSlides.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={index === activeIndex ? "active" : ""}
                aria-label={`Go to slide ${index + 1}: ${item.eyebrow}`}
                aria-pressed={index === activeIndex}
                onClick={() => showSlide(index)}
              >
                <span />
              </button>
            ))}
          </div>
        </div>
        <div className="hero-controls" role="group" aria-label="Slide controls">
          {slideCount > 1 && !reduceMotion && (
            <button
              type="button"
              data-rotation-control
              aria-label={autoplayPaused ? "Start slide rotation" : "Stop slide rotation"}
              onClick={() => setAutoplayPaused((paused) => !paused)}
            >
              {autoplayPaused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
            </button>
          )}
          <button
            type="button"
            aria-label="Previous slide"
            onClick={() => showSlide(activeIndex - 1)}
            disabled={slideCount < 2}
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Next slide"
            onClick={() => showSlide(activeIndex + 1)}
            disabled={slideCount < 2}
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
