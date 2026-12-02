"use client";

import Image from "next/image";
import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { Expand, X, ChevronLeft, ChevronRight } from "lucide-react";
import { useSwipeNavigation } from "@/hooks/use-swipe-navigation";
import { MotionButton } from "@/components/motion-button";

const galleryImageVariants = {
  enter: (swipeDirection: number) => ({
    opacity: 0,
    x: swipeDirection * 24,
  }),
  center: { opacity: 1, x: 0 },
  exit: (swipeDirection: number) => ({
    opacity: 0,
    x: swipeDirection * -24,
  }),
};

export function ProductGallery({
  title,
  images,
}: {
  title: string;
  images: string[];
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const expandRef = useRef<HTMLButtonElement>(null);
  const thumbnailsRef = useRef<HTMLDivElement>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  useEffect(() => {
    if (!lightboxOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [lightboxOpen]);
  const [selected, setSelected] = useState(0);
  const [direction, setDirection] = useState(1);
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const reduceMotion = useReducedMotion();
  const availableImages = images.filter((src) => !failedImages.includes(src));
  const currentImage = availableImages[selected] || availableImages[0];
  useEffect(() => {
    const strip = thumbnailsRef.current;
    const active = strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (strip && active) {
      const offset = active.getBoundingClientRect().left - strip.getBoundingClientRect().left;
      if (offset < 0 || offset + active.offsetWidth > strip.clientWidth) strip.scrollTo({ left: strip.scrollLeft + offset - (strip.clientWidth - active.offsetWidth) / 2, behavior: reduceMotion ? "auto" : "smooth" });
    }
  }, [selected, currentImage, reduceMotion]);

  const handleSwipe = useCallback(
    (swipeDirection: "next" | "previous") => {
      if (availableImages.length < 2) return;
      const step = swipeDirection === "next" ? 1 : -1;
      setDirection(step);
      setSelected((current) => (current + step + availableImages.length) % availableImages.length);
    },
    [availableImages.length],
  );
  const swipeHandlers = useSwipeNavigation(handleSwipe);

  function selectImage(index: number) {
    setDirection(index >= selected ? 1 : -1);
    setSelected(index);
  }

  function markFailed(src: string) {
    setFailedImages((failed) =>
      failed.includes(src) ? failed : [...failed, src],
    );
    setSelected(0);
  }

  return (
    <div className="product-gallery">
      <div
        className="gallery-main glass-inset"
        role="group"
        aria-label={`${title} image gallery`}
        aria-roledescription="carousel"
        tabIndex={availableImages.length > 1 ? 0 : undefined}
        {...swipeHandlers}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            handleSwipe(event.key === "ArrowLeft" ? "previous" : "next");
          }
        }}
      >
        {currentImage ? (
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            <m.div
              key={currentImage}
              className="gallery-image"
              custom={direction}
              variants={galleryImageVariants}
              initial={reduceMotion ? false : "enter"}
              animate="center"
              exit={reduceMotion ? undefined : "exit"}
              transition={{
                duration: reduceMotion ? 0 : 0.34,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <Image
                src={currentImage}
                alt={`${title}, image ${selected + 1}`}
                fill
                sizes="(max-width: 650px) calc(100vw - 40px), (max-width: 860px) calc(100vw - 56px), (max-width: 1480px) 52vw, 720px"
                priority={selected === 0}
                className="object-contain"
                style={{ objectFit: "contain", objectPosition: "center" }}
                onError={() => markFailed(currentImage)}
              />
            </m.div>
          </AnimatePresence>
        ) : (
          <div className="gallery-fallback" role="img" aria-label={`${title}: no image available`}>
            Image unavailable
          </div>
        )}
        {currentImage && (
          <button ref={expandRef} className="gallery-expand" type="button" aria-label="Enlarge artwork image" onClick={() => { dialogRef.current?.showModal(); setLightboxOpen(true); }}><Expand size={18} aria-hidden="true" /></button>
        )}
      </div>

      {availableImages.length > 1 && (
        <div className="collector-thumbnail-panel">
          <div className="collector-thumbnail-nav"><span aria-live="polite">Image {selected + 1} of {availableImages.length}</span><div><button type="button" aria-label="Previous product image" onClick={() => handleSwipe("previous")}><ChevronLeft size={18} aria-hidden="true" /></button><button type="button" aria-label="Next product image" onClick={() => handleSwipe("next")}><ChevronRight size={18} aria-hidden="true" /></button></div></div>
          <div ref={thumbnailsRef} className="gallery-thumbnails" aria-label="Product images">
          {availableImages.map((src, index) => (
            <MotionButton
              key={src}
              type="button"
              className={`gallery-thumbnail glass-inset${src === currentImage ? " selected" : ""}`}
              onClick={() => selectImage(index)}
              aria-label={`View image ${index + 1} of ${availableImages.length}`}
              aria-pressed={src === currentImage}
            >
              <Image
                src={src}
                alt=""
                fill
                sizes="88px"
                className="object-contain"
                onError={() => markFailed(src)}
              />
            </MotionButton>
          ))}
          </div>
        </div>
      )}
      <dialog ref={dialogRef} className="gallery-lightbox" aria-label={title + " enlarged images"} onClose={() => { setLightboxOpen(false); expandRef.current?.focus({ preventScroll: true }); }} onClick={(event) => { if (event.target === event.currentTarget) { const bounds = event.currentTarget.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialogRef.current?.close(); } }}>
        <div className="gallery-lightbox-content">
          <div className="gallery-lightbox-toolbar">
            <div className="gallery-lightbox-caption"><span>Artwork preview</span><p>{title}</p></div>
            <button type="button" aria-label="Close enlarged image" onClick={() => dialogRef.current?.close()}><X size={22} aria-hidden="true" /></button>
          </div>
          <div className="gallery-lightbox-image">
            {lightboxOpen && (currentImage ? <Image src={currentImage} alt={title} fill sizes="(max-width: 700px) 94vw, (max-width: 1280px) 92vw, 1200px" style={{ objectFit: "contain", objectPosition: "center" }} onError={() => markFailed(currentImage)} /> : <div className="gallery-lightbox-unavailable" role="status">Image unavailable</div>)}
          </div>
          {availableImages.length > 1 && <div className="gallery-lightbox-controls">
            <button type="button" aria-label="Previous image" onClick={() => handleSwipe("previous")}><ChevronLeft size={20} aria-hidden="true" /></button>
            <span aria-live="polite">{selected + 1} / {availableImages.length}</span>
            <button type="button" aria-label="Next image" onClick={() => handleSwipe("next")}><ChevronRight size={20} aria-hidden="true" /></button>
          </div>}
        </div>
      </dialog>
    </div>
  );
}
