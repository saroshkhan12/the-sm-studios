"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Expand, Heart, ShoppingBag, X } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { collections, currencyLabel } from "@/data/catalog";
import type { EtsyProduct } from "@/lib/etsy";
import { addToCart, FAVORITES_EVENT, CART_EVENT, readCart, readFavorites, toggleFavorite } from "@/lib/shop-storage";

function ArtworkImage({ product, active, preview = false }: { product: EtsyProduct; active: boolean; preview?: boolean }) {
  const [failed, setFailed] = useState(false);
  return product.image && !failed ? (
    <Image key={product.image} src={product.image} alt={active ? product.title : ""} fill
      style={{ objectFit: "contain", objectPosition: "center" }}
      sizes={preview ? "(max-width: 700px) 94vw, (max-width: 1280px) 92vw, 1200px" : active ? "(max-width: 700px) 94vw, (max-width: 1100px) 55vw, 560px" : "(max-width: 700px) 45vw, 340px"}
      draggable={false} onError={() => setFailed(true)} />
  ) : <div className="studio-artwork-unavailable">Image unavailable</div>;
}

// Adapted from ArtworkCardStack on feature/full-mobile-optimization.
// Retain the original offsets, rotation, depth and editorial controls; bound
// mounted cards and keep shopping actions outside the drag interaction.
export function ArtworkCardStack({ items, activeId, onSelect }: {
  items: EtsyProduct[]; activeId: string; onSelect: (id: string) => void;
}) {
  const reduceMotion = useReducedMotion();
  const active = Math.max(0, items.findIndex(item => item.id === activeId));
  const count = items.length;
  const product = items[active];
  const [favorites, setFavorites] = useState<string[]>([]);
  const [cartIds, setCartIds] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const gesture = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  useEffect(() => {
    const sync = () => { setFavorites(readFavorites()); setCartIds(readCart().map(item => item.id)); };
    sync();
    for (const event of [FAVORITES_EVENT, CART_EVENT, "storage"]) window.addEventListener(event, sync);
    return () => { for (const event of [FAVORITES_EVENT, CART_EVENT, "storage"]) window.removeEventListener(event, sync); };
  }, []);
  useEffect(() => { setNotice(""); }, [product?.id]);
  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [expanded]);

  function move(direction: number) {
    if (count > 1) onSelect(items[(active + direction + count) % count].id);
  }
  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    if ((event.target as Element).closest("a,button,input,select")) return;
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const start = gesture.current;
    if (start?.id === event.pointerId && Math.abs(event.clientX - start.x) > 12) start.moved = true;
  }
  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const start = gesture.current;
    if (start?.id !== event.pointerId) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    gesture.current = null;
    suppressClick.current = start.moved || Math.abs(dx) > 12;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.15) move(dx < 0 ? 1 : -1);
  }
  function save() {
    try { const next = toggleFavorite(product.id); setFavorites(next); setNotice(next.includes(product.id) ? "Artwork saved to your wishlist." : "Artwork removed from your wishlist."); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Could not save artwork."); }
  }
  function add() {
    if (!product.available) return;
    try {
      if (!readCart().some(item => item.id === product.id)) {
        addToCart({ id: product.id, slug: product.slug, title: product.title, price: product.price, currency: product.currency, url: product.url, image: product.image });
      }
      setNotice("Saved to your bag. Complete your purchase on Etsy.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not save artwork."); }
  }
  if (!product) return null;
  const collection = collections.find(item => item.slug === product.collection);
  // The original stack wraps around; choose unique neighbors even for 1–4 items.
  const neighbors = [-2, 2, -1, 1, 0].map(offset => ({ offset, index: (active + offset + 2 * count) % count }))
    .filter(({ offset, index }, _, all) => !all.some(other => other.index === index && (Math.abs(other.offset) < Math.abs(offset) || (Math.abs(other.offset) === Math.abs(offset) && other.offset < offset))));
  return (
    <section className="artwork-stack-section studio-product-stack" aria-label="The Studio Gallery">
      <div className="artwork-stack-heading">
        <div><span className="eyebrow">A CLOSER LOOK</span><h2>{collection?.name ?? "The studio edit"}</h2></div>
        <p>{collection?.subtitle ?? "Move through the studio, one piece at a time."}</p>
      </div>
      <div className="artwork-stack-stage" role="region" aria-roledescription="carousel" aria-label="Product gallery" tabIndex={0}
        onKeyDown={event => { if (event.target !== event.currentTarget) return; if (event.key === "ArrowRight" || event.key === "ArrowLeft") { event.preventDefault(); move(event.key === "ArrowRight" ? 1 : -1); } }}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => { gesture.current = null; suppressClick.current = false; }} onLostPointerCapture={() => { gesture.current = null; }}
        onClickCapture={event => { if (suppressClick.current) { event.preventDefault(); event.stopPropagation(); suppressClick.current = false; } }}
      >
        <div className="artwork-stack-orbit artwork-stack-orbit-one" aria-hidden="true" />
        <div className="artwork-stack-orbit artwork-stack-orbit-two" aria-hidden="true" />
        {neighbors.map(({ offset, index }) => {
          const item = items[index];
          const isActive = offset === 0;
          return <article key={item.id} className={"artwork-stack-card" + (isActive ? " is-active" : "")}
            data-position={offset} aria-hidden={!isActive} style={{
              transform: `translate3d(calc(var(--artwork-stack-offset) * ${offset}), ${Math.abs(offset) * 13}px, 0) rotate(${offset * 3.8}deg) scale(${isActive ? 1 : Math.max(.82, 1 - Math.abs(offset) * .065)})`,
              zIndex: 10 - Math.abs(offset), opacity: isActive ? 1 : Math.max(.22, .68 - Math.abs(offset) * .2),
              transition: reduceMotion ? "none" : "transform 340ms cubic-bezier(.22,1,.36,1), opacity 220ms ease",
            }}>
            <div className="artwork-stack-image">
              <ArtworkImage key={item.image || item.id} product={item} active={isActive} />
              {isActive && <>
                {item.image && <button ref={expandButton} type="button" className="studio-stack-expand" aria-label="Enlarge artwork image" onClick={() => { dialog.current?.showModal(); setExpanded(true); }}><Expand size={18} aria-hidden="true" /></button>}
              </>}
            </div>
            <div className="artwork-stack-copy">
              <span className="eyebrow">{collections.find(c => c.slug === item.collection)?.name ?? item.category}</span>
              <h3>{isActive ? <Link href={"/shop/" + encodeURIComponent(item.slug)} title={item.title}>{item.title}</Link> : item.title}</h3>
              <div className="studio-stack-price"><strong>{currencyLabel(item.price, item.currency)}</strong><span>{item.available ? "Available on Etsy" : "Currently unavailable"}</span></div>
              {isActive ? <>
                <div className="studio-stack-actions">
                  <Link className="studio-stack-primary" href={"/shop/" + encodeURIComponent(item.slug)}>View artwork <ArrowUpRight size={16} aria-hidden="true" /></Link>
                  <button type="button" className="studio-stack-icon" aria-label={favorites.includes(item.id) ? "Remove " + item.title + " from wishlist" : "Add " + item.title + " to wishlist"} aria-pressed={favorites.includes(item.id)} onClick={save}><Heart size={19} fill={favorites.includes(item.id) ? "currentColor" : "none"} aria-hidden="true" /></button>
                  <button type="button" className="studio-stack-bag" disabled={!item.available || cartIds.includes(item.id)} onClick={add}><ShoppingBag size={17} aria-hidden="true" />{cartIds.includes(item.id) ? "In your bag" : "Add to bag"}</button>
                </div>
                <p className="studio-stack-checkout">Purchase and fulfilment through Etsy.</p>
                <p className="studio-stack-notice" role="status">{notice}</p>
              </> : <div className="studio-stack-preview-spacer" />}
            </div>
            {!isActive && <button className="studio-stack-adjacent" type="button" tabIndex={-1} aria-hidden="true" onClick={() => onSelect(item.id)} />}
          </article>;
        })}
        <div className="artwork-stack-controls studio-exhibition-controls" role="group" aria-label="Artwork navigation">
              <button type="button" disabled={count < 2} onClick={() => move(-1)} aria-label="Previous artwork"><ArrowLeft size={18} aria-hidden="true" /></button>
              <div className="studio-exhibition-position">
                <span className="artwork-stack-current" role="status" aria-label={`Artwork ${active + 1} of ${count}`}><strong>{String(active + 1).padStart(2, "0")}</strong><span aria-hidden="true"> — </span>{String(count).padStart(2, "0")}</span>
                <div className="studio-stack-progress" aria-hidden="true"><span style={{ width: `${100 * (active + 1) / count}%` }} /></div>
              </div>
              <button type="button" disabled={count < 2} onClick={() => move(1)} aria-label="Next artwork"><ArrowRight size={18} aria-hidden="true" /></button>
            </div>
      </div>
      <dialog ref={dialog} className="gallery-lightbox" aria-label="Enlarged artwork" onClose={() => { setExpanded(false); expandButton.current?.focus({ preventScroll: true }); }} onClick={event => { if (event.target === event.currentTarget) { const bounds = event.currentTarget.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.current?.close(); } }}>
        <div className="gallery-lightbox-content">
          <div className="gallery-lightbox-toolbar"><div className="gallery-lightbox-caption"><span>{collection?.name ?? product.category}</span><p>{product.title}</p></div><button type="button" aria-label="Close enlarged image" onClick={() => dialog.current?.close()}><X size={20} aria-hidden="true" /></button></div>
          <div className="gallery-lightbox-image">{expanded && <ArtworkImage key={product.id} product={product} active preview />}</div>
        </div>
      </dialog>
    </section>
  );
}
