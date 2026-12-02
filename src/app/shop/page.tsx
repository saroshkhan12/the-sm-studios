"use client";
import { LoadingIndicator, Skeleton } from "@/components/sm-motion";

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { Layers, LayoutGrid, SlidersHorizontal, Search, X, Check } from "lucide-react";
import Link from "next/link";
import "./studio-gallery.css";
import { ArtworkCardStack } from "@/components/artwork-card-stack";
import { collections } from "@/data/catalog";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ProductCard } from "@/components/product-card";
import type { EtsyProduct } from "@/lib/etsy";
import { MotionButton } from "@/components/motion-button";
import { ScrollReveal } from "@/components/scroll-reveal";

type ProductType = "all" | "physical" | "apparel" | "digital";
type SortOrder = "relevance" | "featured" | "newest" | "price-low" | "price-high" | "title";

type View = "gallery" | "grid";
type Discovery = { query: string; type: ProductType; sort: SortOrder; collection: string; view: View; active: string };
const defaults: Discovery = { query: "", type: "all", sort: "relevance", collection: "all", view: "gallery", active: "" };
const types = ["all", "physical", "apparel", "digital"];
const sorts = ["relevance", "featured", "newest", "price-low", "price-high", "title"];
function readDiscovery(): Discovery {
  const params = new URLSearchParams(window.location.search);
  const collection = params.get("collection") || "all";
  let preference = "gallery";
  try { preference = localStorage.getItem("sm-shop-view") || "gallery"; } catch {}
  return {
    query: (params.get("q") || "").slice(0, 300),
    collection: collections.some(item => item.slug === collection) ? collection : "all",
    type: types.includes(params.get("type") || "") ? params.get("type") as ProductType : "all",
    sort: sorts.includes(params.get("sort") || "") ? params.get("sort") as SortOrder : "relevance",
    view: (params.get("view") || preference) === "grid" ? "grid" : "gallery",
    active: params.get("artwork") || "",
  };
}
function relevanceScore(product: EtsyProduct, needle: string) {
  const title = product.title.toLocaleLowerCase();
  const category = product.category.toLocaleLowerCase();
  const collection = product.collection.toLocaleLowerCase();
  const description = product.description.toLocaleLowerCase();
  const tokens = needle.split(/\s+/).filter(Boolean);
  const tokenScore = (text: string, weight: number) =>
    tokens.filter((token) => text.includes(token)).length * weight;
  const tagScore = tokens.reduce(
    (score, token) =>
      score +
      (product.tags || []).filter((tag) =>
        tag.toLocaleLowerCase().includes(token),
      ).length *
        25,
    0,
  );

  return (
    (title === needle ? 1000 : title.startsWith(needle) ? 700 : title.includes(needle) ? 500 : 0) +
    tokenScore(title, 60) +
    (category === needle ? 300 : category.startsWith(needle) ? 220 : category.includes(needle) ? 160 : 0) +
    tokenScore(category, 35) +
    (collection.includes(needle) ? 120 : 0) +
    tokenScore(collection, 25) +
    tagScore +
    tokenScore(description, 3)
  );
}

export default function ShopPage() {
  return <Suspense fallback={<div className="page-shell studio-gallery-page grand-exhibition"><p role="status">Opening the studio gallery…</p></div>}><ShopGallery /></Suspense>;
}

function ShopGallery() {
  const searchParams = useSearchParams();
  const searchKey = searchParams.toString();
  const [products, setProducts] = useState<EtsyProduct[]>([]);
  const [discovery, setDiscovery] = useState<Discovery>(defaults);
  const current = useRef<Discovery>(defaults);
  const { query, type, sort, collection, view, active } = discovery;
  function update(patch: Partial<Discovery>, replace = false) {
    const next = { ...current.current, ...patch };
    current.current = next;
    setDiscovery(next);
    const params = new URLSearchParams();
    if (next.query) params.set("q", next.query);
    if (next.type !== "all") params.set("type", next.type);
    if (next.sort !== "relevance") params.set("sort", next.sort);
    if (next.collection !== "all") params.set("collection", next.collection);
    params.set("view", next.view);
    if (next.active) params.set("artwork", next.active);
    const url = "/shop?" + params.toString();
    if (window.location.pathname + window.location.search !== url) {
      window.history[replace ? "replaceState" : "pushState"](window.history.state, "", url);
    }
    try {
      sessionStorage.setItem("sm-shop-return", url);
      if (patch.view) localStorage.setItem("sm-shop-view", patch.view);
    } catch {}
  }
  useEffect(() => {
    const sync = () => {
      const next = readDiscovery(); current.current = next; setDiscovery(next);
      try { sessionStorage.setItem("sm-shop-return", "/shop" + window.location.search); } catch {}
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [searchKey]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const reduceMotion = useReducedMotion();
  const filterDialog = useRef<HTMLDialogElement>(null);
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState<Pick<Discovery, "query" | "type" | "sort">>({ query: "", type: "all", sort: "relevance" });
  const activeFilters = Number(Boolean(query.trim())) + Number(type !== "all") + Number(sort !== "relevance");
  function openFilters() {
    setDraft({ query, type, sort });
    filterDialog.current?.showModal();
    setFilterOpen(true);
  }
  useEffect(() => {
    if (!filterOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [filterOpen]);
  useEffect(() => {
    const selected = document.querySelector(".studio-gallery-page .studio-collection-selector button[aria-pressed=true]");
    if (selected instanceof HTMLElement && window.matchMedia("(max-width:700px)").matches) {
      const parent = selected.parentElement;
      if (parent) parent.scrollLeft = Math.max(0, selected.offsetLeft - parent.offsetLeft - (parent.clientWidth - selected.offsetWidth) / 2);
    }
  }, [collection]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    fetch("/api/etsy/products", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("The studio collection could not be loaded.");
        return response.json();
      })
      .then((data) => {
        if (!active) return;
        if (!Array.isArray(data.products)) {
          throw new Error("The studio collection returned an invalid response.");
        }
        setProducts(data.products);
      })
      .catch((fetchError: unknown) => {
        if (active) {
          setError(fetchError instanceof Error ? fetchError.message : "The studio collection could not be loaded.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    const tokens = needle.split(/\s+/).filter(Boolean);
    const matches = products.filter((product) => {
      const searchable = [
        product.title,
        product.description,
        product.category,
        product.collection.replaceAll("-", " "),
        collections.find(item => item.slug === product.collection)?.name || "",
        ...(product.tags || []),
      ]
        .join(" ")
        .toLocaleLowerCase();
      return (
        tokens.every((token) => searchable.includes(token)) &&
        (type === "all" || product.type === type) &&
        (collection === "all" || product.collection === collection)
      );
    });

    switch (sort) {
      case "relevance":
        return needle
          ? matches.sort(
              (a, b) =>
                relevanceScore(b, needle) - relevanceScore(a, needle) ||
                a.title.localeCompare(b.title),
            )
          : matches;
      case "newest":
        return matches.sort(
          (a, b) =>
            (Date.parse(b.createdAt || b.updatedAt || "") || 0) -
            (Date.parse(a.createdAt || a.updatedAt || "") || 0) || a.title.localeCompare(b.title),
        );
      case "price-low":
        return matches.sort((a, b) => a.currency.localeCompare(b.currency) || a.price - b.price);
      case "price-high":
        return matches.sort((a, b) => a.currency.localeCompare(b.currency) || b.price - a.price);
      case "title":
        return matches.sort((a, b) => a.title.localeCompare(b.title));
      default:
        return matches;
    }
  }, [products, query, sort, type, collection]);
  const selected = filtered.find(item => item.id === active) ?? filtered[0];
  const mixedCurrencies = new Set(filtered.map(item => item.currency)).size > 1;

  return (
    <div className="page-shell studio-gallery-page grand-exhibition">
      <div className="page-hero">
        <div><span className="eyebrow">THE STUDIO GALLERY</span>
        <h1>Discover your next <em>piece.</em></h1></div>
      </div>

      <div className="shop-toolbar studio-gallery-toolbar">
        <div className="studio-collection-selector glass-filter-group" role="group" aria-label="Filter by collection">
          {[{ slug: "all", name: "All Work" }, ...collections].map(item => <button key={item.slug} type="button" className={"glass-chip" + (collection === item.slug ? " filter-active" : "")} aria-pressed={collection === item.slug} onClick={() => update({ collection: item.slug, active: "" })}>{item.name}</button>)}
        </div>
      <div className="studio-discovery-summary">
        <button ref={filterTrigger} type="button" className="atelier-filter-trigger" aria-haspopup="dialog" aria-expanded={filterOpen} onClick={openFilters}><SlidersHorizontal size={17} aria-hidden="true" /><span>Filters</span>{activeFilters > 0 && <span className="atelier-filter-count" aria-label={activeFilters + " active filters"}>{activeFilters}</span>}</button>
      {!loading && !error && products.length > 0 && (
        <p className="sr-only" role="status" aria-live="polite">
          {filtered.length === products.length ? `${filtered.length} ${filtered.length === 1 ? "piece" : "pieces"}` : `${filtered.length} of ${products.length} pieces`}
        </p>
      )}
        <div className="studio-view-switch glass-filter-group" role="group" aria-label="Shop viewing mode">
          <button type="button" aria-pressed={view === "gallery"} onClick={() => update({ view: "gallery" })}><Layers size={17} aria-hidden="true" /> Gallery</button>
          <button type="button" aria-pressed={view === "grid"} onClick={() => update({ view: "grid" })}><LayoutGrid size={17} aria-hidden="true" /> Grid</button>
        </div>
      </div>
      </div>

      <dialog ref={filterDialog} className="atelier-filter-dialog" aria-labelledby="atelier-filter-title" onClose={() => { setFilterOpen(false); filterTrigger.current?.focus({ preventScroll: true }); }} onClick={event => { if (event.target === event.currentTarget) filterDialog.current?.close(); }}>
        <form className="atelier-filter-panel" onSubmit={event => { event.preventDefault(); update({ ...draft, query: draft.query.trim(), active: "" }); filterDialog.current?.close(); }}>
          <header className="atelier-filter-header">
            <div><span className="atelier-filter-kicker">THE STUDIO GALLERY</span><h2 id="atelier-filter-title">Refine your <em>selection.</em></h2></div>
            <button type="button" className="atelier-filter-close" aria-label="Close filters" onClick={() => filterDialog.current?.close()}><X size={20} /></button>
          </header>
          <div className="atelier-filter-fields">
            <label className="atelier-filter-label" htmlFor="atelier-filter-search">Find a piece</label>
            <div className="atelier-filter-search"><Search size={18} aria-hidden="true"/><input id="atelier-filter-search" type="search" placeholder="Search artwork…" value={draft.query} maxLength={300} onChange={event => setDraft(d => ({ ...d, query: event.target.value }))}/></div>
            <fieldset><legend>Product type</legend><div className="atelier-filter-types">{([["all","All pieces"],["physical","Physical art"],["apparel","Apparel"],["digital","Digital"]] as const).map(([value,label]) => <button key={value} type="button" aria-pressed={draft.type === value} onClick={() => setDraft(d => ({ ...d, type: value }))}><span>{label}</span>{draft.type === value && <Check size={15} aria-hidden="true"/>}</button>)}</div></fieldset>
            <label className="atelier-filter-label" htmlFor="atelier-filter-sort">Sort by</label>
            <select id="atelier-filter-sort" value={draft.sort} onChange={event => setDraft(d => ({ ...d, sort: event.target.value as SortOrder }))}>
              <option value="relevance">Relevance</option><option value="featured">Featured</option><option value="newest">Newest arrivals</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="title">Alphabetical: A–Z</option>
            </select>
          </div>
          <footer className="atelier-filter-actions"><button type="button" onClick={() => setDraft({ query: "", type: "all", sort: "relevance" })}>Reset</button><button type="submit">Apply filters <Check size={16} aria-hidden="true"/></button></footer>
        </form>
      </dialog>
      {mixedCurrencies && sort.startsWith("price-") && <p className="studio-collection-note">Prices sorted within each currency.</p>}



      {error ? (
        <ScrollReveal className="empty-catalog" role="alert">
          <h2>The collection<br /><em>could not be loaded.</em></h2>
          <p>{error}</p>
          <MotionButton type="button" className="btn btn-outline-dark" onClick={() => window.location.reload()}>
            TRY AGAIN
          </MotionButton>
        </ScrollReveal>
      ) : loading ? (
        <m.div className={"product-grid product-grid-loading"+(view==="gallery"?" sm-gallery-loading":"")} role="status" aria-label="Loading products" aria-busy="true">
          {Array.from({ length: 8 }, (_, index) => (
            <div className="sm-shop-skeleton" key={index}><Skeleton/><Skeleton/><Skeleton/></div>
          ))}
        </m.div>
      ) : filtered.length && view === "gallery" ? (
        <ArtworkCardStack items={filtered} activeId={selected?.id ?? ""} onSelect={id => update({ active: id }, true)} />
      ) : filtered.length ? (
        <m.div className="product-grid">
          <AnimatePresence mode="popLayout">
            {filtered.map((product) => (
              <m.div
                key={product.id}
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: 8 }}
                transition={{ duration: reduceMotion ? 0 : 0.2 }}
              >
                <ProductCard product={product} />
              </m.div>
            ))}
          </AnimatePresence>
        </m.div>
      ) : products.length ? (
        <ScrollReveal className="empty-catalog compact" role="status">
          <span aria-hidden="true"></span>
          <h2>No pieces<br /><em>found this time.</em></h2>
          <p>Try another search or clear the current filters to explore the full collection.</p>
          <MotionButton type="button" className="btn btn-outline-dark" onClick={() => update({ query: "", type: "all", collection: "all", sort: "relevance", active: "" })}>
            CLEAR SEARCH & FILTERS
          </MotionButton>
        </ScrollReveal>
      ) : (
        <ScrollReveal className="empty-catalog">
          <span aria-hidden="true"></span>
          <h2>The collection is<br /><em>being curated.</em></h2>
          <p>Explore the studio on Etsy for currently available artwork, prints and apparel.</p>
          <a href="https://thesmstudios.etsy.com" target="_blank" rel="noreferrer" className="btn btn-dark">VISIT OUR ETSY SHOP </a>
        </ScrollReveal>
      )}
      <div className="studio-gallery-end"><span className="eyebrow">ART · CULTURE · EXPRESSION</span><Link href="/experience">Discover the studio <span aria-hidden="true">↗</span></Link><Link href="/contact">Artwork enquiries <span aria-hidden="true">↗</span></Link></div>
    </div>
  );
}
