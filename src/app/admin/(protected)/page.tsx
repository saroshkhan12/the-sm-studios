"use client";
import { LoadingIndicator, Skeleton } from "@/components/sm-motion";

import { ChangeEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  FileImage,
  LayoutDashboard,
  LogOut,
  PackageCheck,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  UserRound,
  Users, Layers, Menu, Sun, Moon, ArrowUpRight, Search, RefreshCw, Tag, ChevronRight, X,
} from "lucide-react";
import {
  AnimatePresence,
  MotionConfig,
  m,
  useReducedMotion,
} from "framer-motion";
import StatsCard from "@/components/stats-card";
import { AdminAccount } from "@/components/admin-account";
import { MotionButton } from "@/components/motion-button";
import { ScrollReveal } from "@/components/scroll-reveal";
import {
  fadeDown,
  fadeUp,
} from "@/animations/variants";
import type { AdminProfile, AdminActivity } from "@/lib/admin-types";
import type { EtsyProduct } from "@/lib/etsy";
import { useTheme } from "@/components/theme-provider";
import Link from "next/link";
import Image from "next/image";

type AdminSection =
  | "overview"
  | "artwork"
  | "etsy"
  | "profile"
  | "security"
  | "settings"
  | "activity"
  | "accounts";

type ProductRow = {
  title: string;
  category: string;
  type: string;
  price: string;
  slug: string;
};

type SyncMetrics = {
  totalProducts: number;
  activeListings: number;
  successfulProducts: number | null;
  failedImageDownloads: number | null;
  status: "success" | "partial" | null;
  syncedAt: string | null;
};

const emptyMetrics: SyncMetrics = {
  totalProducts: 0,
  activeListings: 0,
  successfulProducts: null,
  failedImageDownloads: null,
  status: null,
  syncedAt: null,
};

const navigation: {
  id: AdminSection;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "artwork", label: "Artwork & listings", icon: FileImage },
  { id: "etsy", label: "Etsy integration", icon: ShoppingBag },
  { id: "activity", label: "Activity", icon: Activity },
  { id: "accounts", label: "Admin accounts", icon: Users },
  { id: "profile", label: "Profile", icon: UserRound },
  { id: "settings", label: "Settings", icon: Settings2 },
  { id: "security", label: "Security", icon: ShieldCheck },
];

async function readJson(response: Response) {
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || `Request failed (HTTP ${response.status}).`);
  }
  return result;
}

export default function Admin() {
  const { theme, toggleTheme } = useTheme();
  const [navOpen, setNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [catalog, setCatalog] = useState<EtsyProduct[] | null>(null);
  const [catalogError, setCatalogError] = useState("");
  const [workspaceQuery, setWorkspaceQuery] = useState("");
  const [catalogQuery, setCatalogQuery] = useState("");
  const [activity, setActivity] = useState<AdminActivity[] | null>(null);
  const [activityError, setActivityError] = useState(false);
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [notice, setNotice] = useState(
    "CSV import and export are local previews; they do not publish catalog changes.",
  );
  const [etsyStatus, setEtsyStatus] = useState("Loading synchronization status…");
  const [syncing, setSyncing] = useState(false);
  const [metrics, setMetrics] = useState(emptyMetrics);
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [profileError, setProfileError] = useState("");
  const [profileLoading, setProfileLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<AdminSection>("overview");
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const systemReduceMotion = useReducedMotion();
  const reduceMotion = Boolean(
    systemReduceMotion || profile?.preferences.reduceMotion,
  );

  const refreshMetrics = useCallback(async () => {
    const response = await fetch("/api/etsy/products", { cache: "no-store" });
    const data = await readJson(response);
    const products = Array.isArray(data.products) ? data.products : [];
    setCatalog(products);
    setCatalogError("");
    const status = data.status;
    setMetrics({
      totalProducts: products.length,
      activeListings:
        status?.activeListings ??
        products.filter((product: { available?: boolean }) => product.available).length,
      successfulProducts: status?.successfulProducts ?? null,
      failedImageDownloads: status?.failedImageDownloads ?? null,
      status: status?.status ?? null,
      syncedAt: status?.syncedAt ?? null,
    });
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/profile", { cache: "no-store" })
      .then(readJson)
      .then((result) => {
        if (active) setProfile(result.profile);
      })
      .catch((cause: unknown) => {
        if (active) {
          setProfileError(
            cause instanceof Error ? cause.message : "Admin profile could not be loaded.",
          );
        }
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });

    refreshMetrics()
      .then(() => setEtsyStatus("Synchronization status loaded."))
      .catch((cause: unknown) => { const message = cause instanceof Error ? cause.message : "Could not load synchronization status."; setEtsyStatus(message); setCatalogError(message); });
    fetch("/api/admin/activity", { cache: "no-store" }).then(readJson).then(data => { if (active) setActivity(Array.isArray(data.activity) ? data.activity : []); }).catch(() => { if (active) setActivityError(true); });
    return () => {
      active = false;
    };
  }, [refreshMetrics]);

  async function syncEtsy() {
    if (syncing) return;
    setSyncing(true);
    setEtsyStatus("Synchronizing active Etsy listings and refreshing product images…");
    try {
      const response = await fetch("/api/etsy/sync", { method: "POST" });
      const data = await readJson(response);
      setMetrics({
        totalProducts: data.count,
        activeListings: data.activeListings,
        successfulProducts: data.successfulProducts,
        failedImageDownloads: data.failedImageDownloads,
        status: data.status,
        syncedAt: data.syncedAt,
      });
      await refreshMetrics();
      setEtsyStatus(
        `${data.count} products synchronized at ${new Date(data.syncedAt).toLocaleString()}. ${
          data.failedImageDownloads
            ? `${data.failedImageDownloads} image request(s) failed; existing cached images were retained where available.`
            : "All image requests completed."
        }`,
      );
    } catch (cause) {
      setEtsyStatus(
        cause instanceof Error ? cause.message : "Etsy synchronization failed.",
      );
    } finally {
      setSyncing(false);
    }
  }

  function importCsv(file?: File) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv") || file.size > 5 * 1024 * 1024) {
      setNotice("Choose a CSV file no larger than 5 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const lines = String(reader.result).split(/\r?\n/).filter(Boolean);
      const parsed = lines.slice(1).map((line) => {
        const columns = line.split(",");
        return {
          title: columns[0] || "",
          category: columns[1] || "",
          type: columns[2] || "physical",
          price: columns[3] || "",
          slug: columns[4] || "",
        };
      });
      setRows(parsed);
      setNotice(
        `${parsed.length} rows loaded in this browser preview. Review and verify before importing to a live catalog.`,
      );
    };
    reader.onerror = () => setNotice("The selected CSV file could not be read.");
    reader.readAsText(file);
  }

  function exportCsv() {
    const csv = [
      "title,category,type,price,slug",
      ...rows.map((row) =>
        [row.title, row.category, row.type, row.price, row.slug]
          .map((value) => `"${value.replaceAll('"', '""')}"`)
          .join(","),
      ),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "sm-studios-products.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function signOut() {
    setLoggingOut(true);
    setLogoutError("");
    try {
      const response = await fetch("/api/admin/auth/logout", { method: "POST" });
      await readJson(response);
      window.location.assign("/admin/login");
    } catch (cause) {
      setLogoutError(
        cause instanceof Error ? cause.message : "Sign out could not be completed.",
      );
      setLoggingOut(false);
    }
  }

  const sidebarRef = useRef<HTMLElement>(null);
  const navTrigger = useRef<HTMLButtonElement>(null);
  const workspaceRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!navOpen) return;
    const media = window.matchMedia("(max-width: 900px)");
    if (!media.matches) { setNavOpen(false); return; }
    const sidebar = sidebarRef.current;
    const workspace = workspaceRef.current;
    const header = navTrigger.current?.closest<HTMLElement>(".os-unified-header");
    const previousHeaderInert = header?.inert ?? false;
    const previousOverflow = document.body.style.overflow;
    const previousInert = workspace?.inert ?? false;
    document.body.style.overflow = "hidden";
    if (workspace) workspace.inert = true;
    if (header) header.inert = true;
    const focusFrame = requestAnimationFrame(() => sidebar?.querySelector<HTMLButtonElement>(".os-drawer-close")?.focus());
    const onResize = () => { if (!media.matches) setNavOpen(false); };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); setNavOpen(false); }
      if (event.key !== "Tab" || !sidebar) return;
      const controls = Array.from(sidebar.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex="0"]')).filter(el => el.getClientRects().length > 0);
      const first = controls[0], last = controls[controls.length - 1];
      if (!first || !last) return;
      if (!sidebar.contains(document.activeElement) || (event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
        event.preventDefault(); (event.shiftKey ? last : first).focus();
      }
    };
    media.addEventListener("change", onResize);
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      if (workspace) workspace.inert = previousInert;
      if (header) header.inert = previousHeaderInert;
      media.removeEventListener("change", onResize);
      document.removeEventListener("keydown", onKey);
      if (media.matches) navTrigger.current?.focus({ preventScroll: true });
    };
  }, [navOpen]);

  const currentLabel =
    navigation.find((item) => item.id === activeSection)?.label || "Overview";
  const statusLabel =
    metrics.status === "partial"
      ? "Partial sync"
      : metrics.status === "success"
        ? "Successful sync"
        : "Not synchronized yet";

  return (
    <MotionConfig reducedMotion={reduceMotion ? "always" : "never"}>
      <div
        className={`admin-shell studio-os${profile?.preferences.compactDashboard ? " is-compact" : ""}${navOpen ? " is-nav-open" : ""}${collapsed ? " is-sidebar-collapsed" : ""}`}
        data-reduce-motion={profile?.preferences.reduceMotion ? "true" : undefined}
      >
      <header className="os-unified-header" aria-label="Studio workspace header">
        <div className="os-unified-identity"><div className="os-mobile-brand"><Layers size={20} aria-hidden="true" /><span><strong>STUDIO OS</strong><small>{currentLabel}</small></span></div><div className="os-desktop-identity"><span className="eyebrow">STUDIO OS</span><span className="admin-current-section">{currentLabel}</span></div></div>
        <div className="os-unified-controls"><div className="os-toolbar-actions"><Link href="/" aria-label="View public website"><ArrowUpRight size={17} aria-hidden="true" /><span>View site</span></Link><button type="button" aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} onClick={() => toggleTheme()}>{theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}</button><button type="button" aria-label="Open profile" onClick={() => setActiveSection("profile")}>{profile?.avatarUrl ? <Image src={profile.avatarUrl} alt="" width={36} height={36} unoptimized /> : <span className="os-account-initials">{(profile?.fullName || profile?.username || "SM").split(/[\s-]+/).slice(0,2).map(part=>part[0]?.toUpperCase()).join("")}</span>}</button></div><div className="os-mobile-menu"><button ref={navTrigger} type="button" aria-label="Toggle workspace navigation" aria-expanded={navOpen} aria-controls="os-sidebar" onClick={() => setNavOpen(v => !v)}><Menu size={22} aria-hidden="true" /></button></div></div>
        <form className="os-workspace-search" role="search" onSubmit={event => { event.preventDefault(); setCatalogQuery(workspaceQuery.trim()); setActiveSection("artwork"); setNavOpen(false); }}><Search size={16} aria-hidden="true" /><input type="search" aria-label="Search studio catalog" placeholder="Search artwork or listings…" value={workspaceQuery} onChange={event => setWorkspaceQuery(event.target.value)} /><button type="submit" aria-label="Search catalog"><ArrowUpRight size={16} aria-hidden="true" /></button></form>
      </header>
      {navOpen && <div className="os-drawer-backdrop" aria-hidden="true" onClick={() => setNavOpen(false)} />}
      <m.aside
        ref={sidebarRef}
        role={navOpen ? "dialog" : undefined}
        aria-modal={navOpen ? true : undefined}
        aria-label={navOpen ? "Workspace navigation" : undefined}
        id="os-sidebar"
        className="admin-side"
        initial={reduceMotion ? false : "hidden"}
        animate="visible"
        variants={fadeDown}
      >
        <button className="os-drawer-close" type="button" aria-label="Close workspace navigation" onClick={() => setNavOpen(false)}><X size={21} aria-hidden="true" /></button>
        <div className="admin-side-brand">
          <div className="os-brand-mark"><Layers size={22} aria-hidden="true" /></div><strong>THE SM STUDIOS</strong>
          <span>STUDIO OS</span>
          <button className="os-collapse" type="button" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} onClick={() => setCollapsed(v => !v)}><Menu size={18} aria-hidden="true" /></button>
        </div>
        <nav className="admin-side-nav" aria-label="Admin sections">
          {navigation.filter((item) => item.id !== "accounts" || profile?.role === "Owner").map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.id} className="os-nav-item">
                {item.id === "overview" && <span className="os-nav-label">WORKSPACE</span>}
                {(item.id === "accounts" || (item.id === "profile" && profile?.role !== "Owner")) && <span className="os-nav-label">ADMINISTRATION</span>}
              <button
                type="button"
                className={activeSection === item.id ? "admin-active" : ""}
                aria-current={activeSection === item.id ? "page" : undefined}
                aria-label={item.label}
                onClick={() => { if (item.id === "artwork") setCatalogQuery(""); setActiveSection(item.id); setNavOpen(false); }}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
              </div>
            );
          })}
        </nav>
        <div className="admin-side-bottom">
          {profile && (
            <div className="admin-side-user">
              <span className="admin-side-user-avatar">
                {profile.avatarUrl ? <Image src={profile.avatarUrl} alt="" width={40} height={40} unoptimized /> : <UserRound size={17} aria-hidden="true" />}
              </span>
              <span>
                <strong>{profile.fullName || profile.username}</strong>
                <small>{profile.role}</small>
              </span>
            </div>
          )}
          <MotionButton
            className="admin-logout-button"
            aria-label="SIGN OUT"
            type="button"
            onClick={signOut}
            disabled={loggingOut}
          >
            <LogOut size={15} aria-hidden="true" />
            {loggingOut ? "SIGNING OUT…" : "SIGN OUT"}
          </MotionButton>
          {logoutError && <p className="admin-sidebar-error" role="alert">{logoutError}</p>}
        </div>
      </m.aside>

      <m.section
        ref={workspaceRef}
        id="admin-content"
        className="admin-main"
        initial={reduceMotion ? false : "hidden"}
        animate="visible"
        variants={fadeUp}
      >
        

        {profileLoading ? (
          <div className="admin-profile-loading sm-motion-loading-row" role="status"><LoadingIndicator variant="gradient-ring" label="Loading profile" decorative /> Loading your admin profile…</div>
        ) : profileError ? (
          <p className="admin-form-message is-error" role="alert">{profileError}</p>
        ) : !profile ? (
          <p className="admin-form-message is-error" role="alert">Admin profile is unavailable.</p>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={activeSection}
              className="admin-section-content"
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: reduceMotion ? 0 : 0.2 }}
            >
              {activeSection === "overview" && (
                <OverviewSection
                  metrics={metrics}
                  statusLabel={statusLabel}
                  profile={profile} catalog={catalog} activity={activity} activityError={activityError}
                  onOpenArtwork={() => { setCatalogQuery(""); setActiveSection("artwork"); }} onOpenActivity={() => setActiveSection("activity")}
                  onOpenEtsy={() => setActiveSection("etsy")}
                  onOpenProfile={() => setActiveSection("profile")}
                />
              )}
              {activeSection === "artwork" && <CatalogWorkspace initialQuery={catalogQuery} products={catalog} error={catalogError} onRefresh={() => { void refreshMetrics().catch(error => setCatalogError(error instanceof Error ? error.message : "Catalog unavailable.")); }} />}
              {activeSection === "etsy" && (
                <EtsySection
                  metrics={metrics}
                  statusLabel={statusLabel}
                  etsyStatus={etsyStatus}
                  syncing={syncing}
                  rows={rows}
                  notice={notice}
                  reduceMotion={reduceMotion}
                  onSync={syncEtsy}
                  onImport={importCsv}
                  onExport={exportCsv}
                />
              )}
              {activeSection === "accounts" && profile.role === "Owner" && <AdminAccountsSection />}
              {activeSection !== "overview" && activeSection !== "artwork" && activeSection !== "etsy" && activeSection !== "accounts" && (
                <AdminAccount
                  section={activeSection}
                  profile={profile}
                  onProfileChange={setProfile}
                />
              )}
            </m.div>
          </AnimatePresence>
        )}
      </m.section>
      </div>
    </MotionConfig>
  );
}

function AdminAccountsSection() {
  const [accounts, setAccounts] = useState<Array<{ username: string; fullName: string; email: string; role: string; status: string; accountCreatedAt: string; lastLoginAt: string | null }>>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/accounts", { cache: "no-store" });
      const data = await readJson(response);
      setAccounts(data.accounts || []);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Accounts could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function review(username: string, decision: "approve" | "reject") {
    setBusy(username);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, decision }),
      });
      await readJson(response);
      setMessage(`${username} was ${decision === "approve" ? "approved" : "rejected"}.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The account could not be reviewed.");
    } finally {
      setBusy("");
    }
  }

  async function remove(username: string) {
    const confirmed = window.confirm(`Permanently remove the administrator account “${username}”? Their active sessions will be revoked and they will no longer be able to sign in.`);
    if (!confirmed) return;
    setBusy(username);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/accounts", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      await readJson(response);
      setMessage(`${username} was removed and their active sessions were revoked.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The account could not be removed.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="admin-account-view">
      <div className="admin-intro">
        <span className="eyebrow">OWNER CONTROLS</span>
        <h1>Admin <em>accounts.</em></h1>
        <p>Review registration requests and manage access to the studio dashboard.</p>
      </div>
      {error && <p className="admin-form-message is-error" role="alert">{error}</p>}
      {message && <p className="admin-form-message is-success" role="status">{message}</p>}
      <section className="admin-card glass-surface">
        <div className="admin-card-heading-row">
          <div>
            <span className="eyebrow">ACCESS REQUESTS</span>
            <h3>Administrator registrations</h3>
          </div>
          <MotionButton className="btn btn-outline-light" type="button" onClick={() => void load()} disabled={loading || !!busy}>REFRESH</MotionButton>
        </div>
        {loading ? (
          <p className="admin-list-status">Loading accounts…</p>
        ) : accounts.length === 0 ? (
          <p className="admin-list-status">No administrator accounts found.</p>
        ) : (
          <div className="admin-table">
            {accounts.map((account) => (
              <article key={account.username} className="admin-account-review-row">
                <div>
                  <strong>{account.fullName || account.username}</strong>
                  <span>{account.email} · @{account.username}</span>
                  <small>{account.role} · {account.status} · Registered {new Date(account.accountCreatedAt).toLocaleDateString()}</small>
                </div>
                {account.role === "Owner" ? (
                  <strong className="admin-status-active">OWNER · PROTECTED</strong>
                ) : (
                  <div className="admin-form-actions">
                    {account.status === "Pending" && (
                      <>
                        <MotionButton className="btn btn-light" type="button" disabled={!!busy} onClick={() => void review(account.username, "approve")}>{busy === account.username ? "SAVING…" : "APPROVE"}</MotionButton>
                        <MotionButton className="btn btn-outline-light" type="button" disabled={!!busy} onClick={() => void review(account.username, "reject")}>REJECT</MotionButton>
                      </>
                    )}
                    <strong className={account.status === "Active" ? "admin-status-active" : ""}>{account.status}</strong>
                    <MotionButton className="btn btn-outline-light" type="button" disabled={!!busy} onClick={() => void remove(account.username)}>{busy === account.username ? "REMOVING…" : "REMOVE"}</MotionButton>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      <p className="admin-form-help">Only the Owner can approve, reject, or remove administrator accounts. The Owner account is protected. Removing an administrator immediately revokes their active sessions.</p>
    </div>
  );
}

function OverviewSection({
  metrics, statusLabel, onOpenEtsy, onOpenProfile, profile, catalog, activity, activityError, onOpenArtwork, onOpenActivity,
}: {
  metrics: SyncMetrics; statusLabel: string; onOpenEtsy: () => void; onOpenProfile: () => void;
  profile: AdminProfile; catalog: EtsyProduct[] | null; activity: AdminActivity[] | null; activityError: boolean;
  onOpenArtwork: () => void; onOpenActivity: () => void;
}) {
  const name = profile.fullName || (profile.role === "Owner" ? "Studio Owner" : profile.username);
  return <div className="admin-overview-view os-overview">
    <header className="admin-intro os-welcome">
      <p className="os-welcome-label">Welcome back,</p>
      <h1>{name === "Studio Owner" ? <>Studio <em>Owner.</em></> : <>{name}<em>.</em></>}</h1>
      <p>Manage your artwork, Etsy listings and studio operations.</p>
    </header>
    <div className="os-metric-grid" aria-label="Catalog and synchronization status">
      <WorkspaceMetric icon={Layers} label="Artwork" value={catalog === null ? "—" : metrics.totalProducts} />
      <WorkspaceMetric icon={Tag} label="Active listings" value={catalog === null ? "—" : metrics.activeListings} />
      <WorkspaceMetric icon={RefreshCw} label="Etsy synchronization" value={metrics.status === "success" ? "Synced" : metrics.status === "partial" ? "Partial" : "Not synced"} />
      <WorkspaceMetric icon={FileImage} label="Image failures" value={catalog === null || !metrics.syncedAt ? "—" : metrics.failedImageDownloads ?? "—"} />
    </div>
    <div className="os-overview-panels">
      <section className="os-overview-panel os-actions" aria-labelledby="os-actions-title">
        <div className="os-panel-title"><h2 id="os-actions-title">Quick actions</h2></div>
        <div className="os-action-grid">
          <button type="button" onClick={onOpenArtwork}><FileImage size={22} aria-hidden="true"/><span><strong>Browse artwork</strong><small>View your catalog</small></span><ChevronRight size={15} aria-hidden="true"/></button>
          <button type="button" onClick={onOpenEtsy}><RefreshCw size={22} aria-hidden="true"/><span><strong>Etsy integration</strong><small>Manage synchronization</small></span><ChevronRight size={15} aria-hidden="true"/></button>
          <button type="button" onClick={onOpenProfile}><UserRound size={22} aria-hidden="true"/><span><strong>Account</strong><small>Profile and preferences</small></span><ChevronRight size={15} aria-hidden="true"/></button>
          <Link href="/"><ArrowUpRight size={22} aria-hidden="true"/><span><strong>View store</strong><small>Open public website</small></span><ChevronRight size={15} aria-hidden="true"/></Link>
        </div>
      </section>
      <section className="os-overview-panel os-activity" aria-labelledby="os-activity-title">
        <div className="os-panel-title"><h2 id="os-activity-title">Studio activity</h2><button type="button" onClick={onOpenActivity}>View activity <ArrowUpRight size={14} aria-hidden="true"/></button></div>
        {activityError ? <p role="alert">Activity could not be loaded.</p> : activity === null ? <p role="status" className="sm-motion-loading-row"><LoadingIndicator variant="dot-grid-wave" size="small" label="Loading activity" decorative /> Loading activity…</p> : <ActivityOverview activity={activity}/>}
      </section>
    </div>
    <section className="os-recent" aria-labelledby="os-catalog-title">
      <div className="os-panel-title"><h2 id="os-catalog-title">Catalog highlights</h2><button type="button" onClick={onOpenArtwork}>View all <ArrowUpRight size={14} aria-hidden="true"/></button></div>
      {catalog?.length ? <div className="os-art-grid">{catalog.slice(0,5).map(product => <CatalogTile key={product.id} product={product} />)}</div> : <div className="os-empty-catalog"><FileImage size={26} aria-hidden="true"/><p>{catalog === null ? "Catalog data unavailable or loading." : "No synchronized artwork yet."}</p><button type="button" onClick={onOpenEtsy}>Open Etsy integration <ArrowUpRight size={14} aria-hidden="true"/></button></div>}
    </section>
    <div className="os-sync-note"><RefreshCw size={15} aria-hidden="true"/><span>{statusLabel} · {metrics.syncedAt ? "Last synchronized " + new Date(metrics.syncedAt).toLocaleString() : "No recorded synchronization"}</span><button type="button" onClick={onOpenEtsy}>Details <ArrowUpRight size={13} aria-hidden="true"/></button></div>
  </div>;
}

function WorkspaceMetric({icon:Icon,label,value}:{icon:typeof Layers;label:string;value:string|number}) {
  return <article className="os-metric" aria-label={label+": "+value}><span className="os-metric-icon"><Icon size={24} aria-hidden="true"/></span><div><strong>{typeof value === "number" ? value.toLocaleString() : value}</strong><span>{label}</span></div></article>;
}

function ActivityOverview({activity}:{activity:AdminActivity[]}) {
  // Count the records actually returned for this account, not inferred studio-wide activity.
  const today = new Date();
  const days = Array.from({length:7},(_,i)=>{
    const date = new Date(today.getFullYear(),today.getMonth(),today.getDate()-6+i);
    const end = new Date(date.getFullYear(),date.getMonth(),date.getDate()+1);
    return {label:date.toLocaleDateString(undefined,{weekday:"short"}),date:date.toLocaleDateString(),count:activity.filter(item=>{const time=Date.parse(item.createdAt);return time>=date.getTime()&&time<end.getTime()}).length};
  });
  const maximum=Math.max(1,...days.map(day=>day.count));
  const total=days.reduce((sum,day)=>sum+day.count,0);
  return <div className="os-activity-overview">
    <p className="os-chart-subtitle">Recorded account events · last 7 days</p>
    <div className="os-chart-summary"><strong>{total}</strong><span>recorded events</span></div>
    <div className="os-activity-chart" role="img" aria-label={days.map(day=>day.date+": "+day.count+" recorded events").join("; ")}>
      {days.map(day=><div className="os-chart-column" key={day.date}><div className="os-chart-track"><span title={day.date+": "+day.count} style={{height:day.count ? (day.count/maximum*100)+"%" : "0%"}}/><small>{day.count}</small></div><span>{day.label}</span></div>)}
    </div>
    {activity.length ? <div className="os-latest-event"><Activity size={15} aria-hidden="true"/><div><strong>{activity[0].description}</strong><small>{new Date(activity[0].createdAt).toLocaleString()}</small></div></div> : <p>No activity recorded yet.</p>}
  </div>;
}

function EtsySection({
  metrics,
  statusLabel,
  etsyStatus,
  syncing,
  rows,
  notice,
  reduceMotion,
  onSync,
  onImport,
  onExport,
}: {
  metrics: SyncMetrics;
  statusLabel: string;
  etsyStatus: string;
  syncing: boolean;
  rows: ProductRow[];
  notice: string;
  reduceMotion: boolean;
  onSync: () => void;
  onImport: (file?: File) => void;
  onExport: () => void;
}) {
  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    onImport(event.target.files?.[0]);
    event.target.value = "";
  }

  return (
    <div className="admin-etsy-view">
      <ScrollReveal className="admin-intro">
        <span className="eyebrow">CATALOG OPERATIONS</span>
        <h1>Etsy <em>integration.</em></h1>
        <p>Keep the storefront catalog synchronized with your active Etsy listings.</p>
        <p className="admin-alert glass-surface--subtle" role="status">{notice}</p>
      </ScrollReveal>

      <div className="admin-stats-grid">
        <StatsCard title="Etsy products" value={metrics.totalProducts} icon={ShoppingBag} gradient="from-[#C6A477] to-[#8B6B42]" />
        <StatsCard title="Active listings" value={metrics.activeListings} icon={Activity} gradient="from-[#762F3C] to-[#A44C5C]" />
        <StatsCard title="Products synchronized" value={metrics.successfulProducts ?? "—"} icon={PackageCheck} gradient="from-[#4F6654] to-[#8A9B79]" />
        <StatsCard title="Failed image downloads" value={metrics.failedImageDownloads ?? "—"} icon={FileImage} gradient="from-[#762F3C] to-[#A44C5C]" />
      </div>

      <m.section
        className="admin-card sync-admin-card glass-surface"
        initial={reduceMotion ? false : "hidden"}
        whileInView={reduceMotion ? undefined : "visible"}
        viewport={{ once: true, amount: 0.1 }}
        variants={fadeUp}
      >
        <div>
          <span className="eyebrow">ETSY STORE CONNECTION</span>
          <h2>Synchronize your Etsy shop.</h2>
          <p>
            Active listings are refreshed from Etsy and upserted by listing ID.
            Inactive listings are removed from the storefront cache. If an image
            request fails, synchronization continues and the previous cached
            image is retained when available.
          </p>
          <p className="admin-alert glass-surface--subtle" role="status">{etsyStatus}</p>
          <div className="sync-summary">
            <span>STATUS <strong>{statusLabel}</strong></span>
            <span>LAST SYNCHRONIZED <strong>{metrics.syncedAt ? new Date(metrics.syncedAt).toLocaleString() : "Never"}</strong></span>
          </div>
        </div>
        <MotionButton className="btn btn-light" onClick={onSync} disabled={syncing}>
          {syncing && <LoadingIndicator variant="infinity-trail" size="small" label="Synchronizing Etsy" decorative />}{syncing ? "SYNCHRONIZING…" : "SYNC ETSY LISTINGS"}
        </MotionButton>
        <a className="btn btn-outline-light" href="/api/etsy/products" target="_blank" rel="noreferrer">
          VIEW CATALOG JSON 
        </a>
      </m.section>

      <section className="admin-card glass-surface">
        <div>
          <span className="eyebrow">CATALOG PREVIEW</span>
          <h2>Review a CSV locally.</h2>
          <p>
            This import is a browser-only preview and does not change the live
            Etsy catalog. Use the Etsy sync above to update verified listings.
          </p>
        </div>
        <label className="btn btn-outline-light admin-file-button">
          CHOOSE CSV
          <input type="file" accept=".csv,text/csv" onChange={handleFileChange} />
        </label>
        <MotionButton className="btn btn-outline-light" onClick={onExport}>
          EXPORT PREVIEW CSV 
        </MotionButton>
      </section>

      {rows.length > 0 && (
        <section className="admin-table glass-surface" aria-live="polite">
          <h3>Imported preview</h3>
          {rows.map((row, index) => (
            <div key={`${row.slug}-${index}`}>
              <strong>{row.title || "Untitled row"}</strong>
              <span>{row.category} · {row.type} · {row.price}</span>
            </div>
          ))}
        </section>
      )}
      <p className="admin-warning">
        Customer and revenue analytics are omitted because no order or customer
        data source is configured.
      </p>
    </div>
  );
}

function CatalogTile({product}:{product:EtsyProduct}) {
  const [failed,setFailed] = useState(false);
  let price = String(product.price) + " " + product.currency;
  try { price = new Intl.NumberFormat(undefined,{style:"currency",currency:product.currency}).format(product.price); } catch {}
  return <article className="os-art-tile"><Link href={"/shop/"+encodeURIComponent(product.slug)}><div className="os-art-image">{product.image && !failed ? <Image src={product.image} alt={product.title} fill sizes="(max-width: 700px) 45vw, 240px" onError={() => setFailed(true)} /> : <span>Image unavailable</span>}</div><h3>{product.title}</h3></Link><p>{price} · {product.available ? "Available" : "Unavailable"}</p><small>Listing {product.listingId} · {product.category}</small></article>;
}
function CatalogWorkspace({products,error,onRefresh,initialQuery}:{products:EtsyProduct[] | null;error:string;onRefresh:()=>void;initialQuery:string}) {
  const [query,setQuery] = useState(initialQuery);
  useEffect(()=>{setQuery(initialQuery);setLimit(24)},[initialQuery]); const [filter,setFilter] = useState("all"); const [sort,setSort] = useState("catalog"); const [limit,setLimit] = useState(24);
  const results = (products ?? []).filter(p => (filter === "all" || (filter === "available" ? p.available : !p.available)) && query.toLowerCase().trim().split(/\s+/).every(term => [p.title,p.category,p.collection,p.listingId].join(" ").toLowerCase().includes(term)));
  if (sort === "title") results.sort((a,b) => a.title.localeCompare(b.title));
  return <div className="admin-account-view"><div className="admin-intro"><span className="eyebrow">VERIFIED ETSY CATALOG</span><h1>Artwork & <em>listings.</em></h1><p>Browse the synchronized catalog. Listing edits remain in Etsy.</p></div><section className="admin-card glass-surface"><div className="os-catalog-tools"><label><span>Search artwork</span><input type="search" value={query} onChange={e=>{setQuery(e.target.value);setLimit(24)}} placeholder="Title, category or listing ID" /></label><label><span>Availability</span><select value={filter} onChange={e=>{setFilter(e.target.value);setLimit(24)}}><option value="all">All listings</option><option value="available">Available</option><option value="unavailable">Unavailable</option></select></label><label><span>Sort</span><select value={sort} onChange={e=>setSort(e.target.value)}><option value="catalog">Catalog order</option><option value="title">Title A–Z</option></select></label><button type="button" onClick={onRefresh}><RefreshCw size={16} /> Refresh catalog</button></div>{error && <p role="alert">{error}</p>}{products === null ? <p role="status">Catalog not yet available.</p> : <><p role="status">{results.length} matching listings</p><div className="os-art-grid">{results.slice(0,limit).map(product=><CatalogTile key={product.id} product={product}/>)}</div>{!results.length && <p>No matching artwork.</p>}{limit<results.length && <button type="button" className="btn btn-outline-light" onClick={()=>setLimit(n=>n+24)}>Show more artwork</button>}</>}</section></div>;
}
