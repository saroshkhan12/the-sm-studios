"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { useState, useRef, type PointerEvent } from "react";
import { useReducedMotion } from "framer-motion";

type World = { slug: string; name: string; subtitle: string; number: string; image?: string };
function WorldImage({ item }: { item: World }) {
  const [failed, setFailed] = useState(false);
  return item.image && !failed ? <Image src={item.image} alt="" fill draggable={false} sizes="(max-width: 650px) 65vw, 320px" onError={() => setFailed(true)} /> : <div className="worlds-text-frame" aria-hidden="true"><span>{item.number}</span><span>{item.name}</span></div>;
}
export function CreativeWorlds({ items }: { items: World[] }) {
  const [active, setActive] = useState(0);
  const reduceMotion = useReducedMotion();
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const count = items.length;
  const index = Math.min(active, Math.max(0, count - 1));
  const current = items[index];
  const go = (delta: number) => { if (count > 1) setActive(value => (value + delta + count) % count); };
  function start(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest("a,button")) return;
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function finish(event: PointerEvent<HTMLDivElement>) {
    const from = pointer.current; pointer.current = null;
    if (from?.id !== event.pointerId) return;
    const dx = event.clientX - from.x, dy = event.clientY - from.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) go(dx < 0 ? 1 : -1);
  }
  if (!current) return null;
  const visible = [-2, 2, -1, 1, 0].map(offset => ({ offset, index: (index + offset + count * 2) % count })).filter((item, _, all) => !all.some(other => other.index === item.index && (Math.abs(other.offset) < Math.abs(item.offset) || (Math.abs(other.offset) === Math.abs(item.offset) && other.offset < item.offset))));
  return <div className="creative-worlds">
    <div className="worlds-stage" role="region" aria-roledescription="carousel" aria-label="Creative worlds" tabIndex={0}
      onPointerDown={start} onPointerUp={finish} onPointerCancel={() => { pointer.current = null; }}
      onKeyDown={event => { if (event.target !== event.currentTarget) return; if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); go(event.key === "ArrowRight" ? 1 : -1); } }}>
      {visible.map(({ offset, index: itemIndex }) => {
        const item = items[itemIndex]; const selected = offset === 0;
        return <div className={"worlds-card" + (selected ? " is-active" : "")} key={item.slug} aria-hidden={!selected}
          style={{transform: `translate3d(calc(var(--world-step) * ${offset}), ${Math.abs(offset) * 12}px, 0) rotate(${offset * 4}deg) scale(${1 - Math.abs(offset) * .095})`, zIndex: 6 - Math.abs(offset), opacity: selected ? 1 : .82 - Math.abs(offset) * .18, transition: reduceMotion ? "none" : undefined}}>
          <div className="worlds-art"><WorldImage item={item} /></div>
          <div className="worlds-card-label"><span>{item.number} / CREATIVE WORLD</span><h3>{item.name}</h3></div>
          {!selected && <button className="worlds-neighbor" type="button" tabIndex={-1} aria-label={"Preview " + item.name} onClick={() => setActive(itemIndex)} />}
        </div>;
      })}
    </div>
    <div className="worlds-controls">
      <button type="button" className="worlds-arrow" aria-label="Previous creative world" onClick={() => go(-1)} disabled={count < 2}><ArrowLeft aria-hidden="true" size={20} /></button>
      <div className="worlds-caption" aria-live="polite"><span>{current.number} / {String(count).padStart(2,"0")}</span><p>{current.subtitle}</p><Link href={"/shop?collection=" + encodeURIComponent(current.slug)} aria-label={"Explore " + current.name}>Explore {current.name} <ArrowUpRight size={15} aria-hidden="true" /></Link></div>
      <button type="button" className="worlds-arrow" aria-label="Next creative world" onClick={() => go(1)} disabled={count < 2}><ArrowRight aria-hidden="true" size={20} /></button>
    </div>
    <div className="worlds-dots" role="group" aria-label="Choose creative world">{items.map((item,i) => <button key={item.slug} type="button" aria-label={item.name} aria-pressed={index === i} onClick={() => setActive(i)}><span /></button>)}</div>
  </div>;
}
