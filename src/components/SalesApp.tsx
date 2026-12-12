"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ArrowLeft, CalendarCheck, Camera, Check, FileText, MapPin, MessageSquare, Mic, Navigation, Phone, Plus, Trash2, Trees, UserPlus, WifiOff, X } from "lucide-react";
import { shrinkImage } from "@/lib/address";
import { ADDONS, COMPANY, SALES, TODAY, mkCustomer, sitePhoto, slug, usd, type AddonKey, type EstimateVisit, type LineItem } from "@/lib/data";
import { HUB_HOST, LEAD_NEEDS, hubPath, type LeadNeed } from "@/lib/hub";
import { calcQuote, type QuoteState } from "@/lib/quote";
import { NUDGE_CAP, useStore } from "@/lib/store";
import { VOICE_SAMPLES, parseWalkthrough } from "@/lib/voice";
import { DrawnCheck, SPRING, cx } from "./ui";

// The estimator's phone. Everything here is about the yard in front of him: who is next, what
// it costs the homeowner, and whether the price is safe to send. Company financials never load
// into this view; pricing protection shows up only as a three-state guardrail.

type Tab = "today" | "quote" | "quotes" | "lead";
type Row = { id: number; desc: string; price: number; hours: number; viaVoice?: boolean };
type Mark = { id: number; x: number; y: number };
interface Who { name: string; phone: string; address: string }

const TABS: { key: Tab; label: string; icon: typeof MapPin }[] = [
  { key: "today", label: "Today", icon: MapPin },
  { key: "quote", label: "Quote", icon: Mic },
  { key: "quotes", label: "Quotes", icon: FileText },
  { key: "lead", label: "+ Lead", icon: UserPlus },
];

/** One-tap line items. The hours are the usual crew time, so a discounted price trips the guardrail. */
const PRESETS = [
  { label: "Remove tree", desc: "Remove tree to grade", price: 1800, hours: 4 },
  { label: "Prune / deadwood", desc: "Prune and deadwood", price: 950, hours: 2 },
  { label: "Crown raise", desc: "Crown raise over drive", price: 450, hours: 1 },
  { label: "Storm cleanup", desc: "Storm cleanup · buck and chip", price: 1400, hours: 3 },
] as const;

const YARD_PHOTOS = [
  { src: "/photos/hackberry.jpg", label: "Hackberry, side yard" },
  { src: "/photos/deadpines.jpg", label: "Dead pines, back lot" },
  { src: "/photos/oak.jpg", label: "Oak by the house" },
  { src: "/photos/maple.jpg", label: "Maple by the fence" },
] as const;

const OFFERS: AddonKey[] = ["stump", "haul"];
const OFFER_LABEL: Record<string, string> = { stump: "Stump grinding", haul: "Wood hauling" };

const INPUT = "h-12 w-full rounded-xl bg-white px-3.5 text-[15px] text-ink ring-1 ring-inset ring-line-strong placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-forest";
const PRIMARY = "flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald text-[15px] font-semibold text-white transition duration-150 hover:bg-emerald-hover active:scale-[0.99] disabled:opacity-40";
const QUIET = "flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-3 text-[13px] font-semibold text-ink ring-1 ring-inset ring-line-strong transition duration-150 hover:bg-canvas active:scale-[0.98] disabled:opacity-40";
const CARD = "rounded-xl border border-line bg-white";
const EYEBROW = "text-[11px] font-medium uppercase tracking-[0.07em] text-faint";

const tel = (phone: string) => phone.replace(/[^\d+]/g, "");
const mapsUrl = (address: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${address}, ${COMPANY.town}`)}`;
const digits = (s: string) => Number(s.replace(/[^\d]/g, "")) || 0;
const BLANK: Who = { name: "", phone: "", address: "" };

type Guard = "healthy" | "tight" | "owner";
const GUARD: Record<Guard, { label: string; cls: string; dot: string; hint: string }> = {
  healthy: { label: "Healthy", cls: "bg-tint text-forest ring-forest/25", dot: "bg-forest", hint: "Good to send as priced." },
  tight: { label: "Tight", cls: "bg-warn-tint text-amber-ink ring-gold/50", dot: "bg-gold", hint: "You can send it, but there is no room left to discount." },
  owner: { label: "Needs Owner OK", cls: "bg-danger-tint text-over ring-over/25", dot: "bg-conflict", hint: "Priced under the floor for this much crew time. The owner signs off before it goes out." },
};

function SalesToasts() {
  const { toasts } = useStore();
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-[84px] z-30 flex flex-col items-center gap-1.5" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.slice(-1).map((t) => (
          <motion.p key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={SPRING} className="num flex max-w-full items-center gap-2 rounded-lg bg-rail py-2 pl-2.5 pr-3.5 text-[13px] font-medium text-white shadow-pop">
            {t.tone === "ok" ? <DrawnCheck className="!bg-mint !text-rail" /> : <WifiOff className="size-4 shrink-0 text-gold" />}
            <span className="min-w-0">{t.text}</span>
          </motion.p>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function SalesApp() {
  const [tab, setTab] = useState<Tab>("today");
  const [who, setWho] = useState<Who>(BLANK);
  const [seed, setSeed] = useState(0);
  const { quotes } = useStore();
  const open = quotes.filter((q) => q.sent && !q.convertedJobId).length;

  const startQuote = (w: Who) => {
    setWho(w);
    setSeed((n) => n + 1);
    setTab("quote");
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh flex-col bg-canvas">
        <div className="shrink-0 border-b border-line bg-canvas max-sm:hidden">
          <div className="mx-auto flex h-10 max-w-[1100px] items-center px-4">
            <Link href="/" className="group inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-muted transition-colors hover:text-ink">
              <ArrowLeft className="size-3.5 transition-transform duration-150 group-hover:-translate-x-0.5" />Back to Office
            </Link>
          </div>
        </div>

        <main className="flex min-h-0 flex-1 justify-center sm:py-5">
          <div className="relative flex w-full max-w-[420px] flex-col overflow-hidden bg-canvas sm:rounded-xl sm:border sm:border-line" data-testid="sales-app">
            <header className="shrink-0 bg-rail px-4 py-3 text-white">
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/10 text-sage"><Trees className="size-4" /></span>
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="truncate text-sm font-semibold">ArborFleet Sales</p>
                  <p className="num truncate text-xs text-sage">{SALES.name} · {TODAY.label}</p>
                </div>
                <Link href="/" className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-sage ring-1 ring-inset ring-white/15 hover:text-white sm:hidden"><ArrowLeft className="size-3.5" />Office</Link>
              </div>
            </header>

            <SalesToasts />

            <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-4">
              {tab === "today" && <Today onStart={startQuote} />}
              {tab === "quote" && <Quoter key={seed} who={who} onSent={() => { setWho(BLANK); setSeed((n) => n + 1); setTab("quotes"); }} />}
              {tab === "quotes" && <Quotes />}
              {tab === "lead" && <WalkIn onQuote={startQuote} />}
            </div>

            <nav className="grid shrink-0 grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]" aria-label="Sales" data-testid="sales-nav">
              {TABS.map((t) => {
                const on = t.key === tab;
                return (
                  <button key={t.key} type="button" aria-current={on ? "page" : undefined} data-sales-tab={t.key} onClick={() => setTab(t.key)} className={cx("relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors", on ? "text-forest" : "text-muted hover:text-ink")}>
                    {on && <span className="absolute inset-x-5 top-0 h-[3px] rounded-b bg-forest" />}
                    <span className="relative">
                      <t.icon className="size-5" strokeWidth={on ? 2.4 : 2} />
                      {t.key === "quotes" && open > 0 && <span className="num absolute -right-3 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-rail px-1 text-[10px] font-bold text-white">{open}</span>}
                    </span>
                    {t.label}
                  </button>
                );
              })}
            </nav>
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}

// ── Today ────────────────────────────────────────────────────

function Today({ onStart }: { onStart: (w: Who) => void }) {
  const { visits, leads } = useStore();
  const stops = visits.filter((v) => v.day === TODAY.dayIndex);
  const later = visits.filter((v) => v.day > TODAY.dayIndex).length;
  const leadFor = (v: EstimateVisit) => leads.find((l) => l.id === v.id || l.customer.name === v.client);

  return (
    <section aria-label="Today's estimate stops" data-testid="sales-today">
      <p className={EYEBROW}>{TODAY.long}</p>
      <h1 className="mt-1 text-xl font-semibold tracking-tight">{stops.length} estimate {stops.length === 1 ? "stop" : "stops"} today</h1>
      <p className="num mt-0.5 text-[13px] text-muted">{later} more booked later this week.</p>

      <ul className="mt-4 space-y-3">
        {stops.map((v, i) => {
          const lead = leadFor(v);
          const phone = lead?.customer.phone ?? `865-555-01${String(31 + i * 17).padStart(2, "0")}`;
          const photo = lead?.photoUrl ?? sitePhoto(v.client, lead?.pin.kind);
          const first = v.client.split(/[\s&]+/)[0];
          return (
            <li key={v.id} className={cx(CARD, "overflow-hidden")} data-testid="sales-stop">
              <div className="flex items-start gap-3 px-4 pt-4">
                <span className="num grid h-11 w-[58px] shrink-0 place-items-center rounded-lg bg-canvas text-[13px] font-semibold ring-1 ring-inset ring-line">{v.time}</span>
                <div className="min-w-0 flex-1 leading-tight">
                  <h2 className="truncate text-[16px] font-semibold tracking-tight">{v.client}</h2>
                  <p className="num mt-1 truncate text-[13px] text-muted">{v.address} · {COMPANY.town}</p>
                </div>
              </div>
              <div className="mt-3 flex gap-3 px-4">
                <span role="img" aria-label={`Homeowner photo, ${v.what}`} className="size-[72px] shrink-0 rounded-lg bg-pill bg-cover bg-center" style={{ backgroundImage: `url(${photo})` }} />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold">{v.what}</p>
                  <p className="mt-1 line-clamp-3 text-[13px] leading-snug text-muted">{lead?.request ?? `${first} asked for a walk-through and a firm price. Confirm access and where the wood goes.`}</p>
                </div>
              </div>
              <div className="mt-3.5 grid grid-cols-3 gap-2 px-4">
                <a href={mapsUrl(v.address)} target="_blank" rel="noreferrer" className={QUIET} data-testid="stop-navigate"><Navigation className="size-4" />Navigate</a>
                <a href={`tel:${tel(phone)}`} className={QUIET} data-testid="stop-call"><Phone className="size-4" />Call</a>
                <a href={`sms:${tel(phone)}`} className={QUIET} data-testid="stop-text"><MessageSquare className="size-4" />Text</a>
              </div>
              <div className="p-4 pt-2.5">
                {i === 0 ? (
                  <button type="button" onClick={() => onStart({ name: v.client, phone, address: v.address })} className={cx(PRIMARY, "!h-12")} data-testid="start-quote">Start Quote</button>
                ) : (
                  <button type="button" onClick={() => onStart({ name: v.client, phone, address: v.address })} className={cx(QUIET, "!h-12 w-full !text-[15px] !text-forest !ring-forest/40")} data-testid="start-quote">Start Quote</button>
                )}
              </div>
            </li>
          );
        })}
        {stops.length === 0 && <li className={cx(CARD, "px-4 py-8 text-center text-sm text-muted")}>No estimate stops booked today.</li>}
      </ul>
    </section>
  );
}

// ── Walk-and-Talk Quoter ─────────────────────────────────────

function Quoter({ who: seedWho, onSent }: { who: Who; onSent: () => void }) {
  const { sendQuote, addNote, toast } = useStore();
  const [who, setWho] = useState(seedWho);
  const [photo, setPhoto] = useState("");
  const [marks, setMarks] = useState<Mark[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [offers, setOffers] = useState<Record<AddonKey, boolean>>({ stump: false, haul: false, mulch: false });
  const [voice, setVoice] = useState(false);
  const [said, setSaid] = useState("");
  const [tried, setTried] = useState(false);
  const [asked, setAsked] = useState(false);
  const seq = useRef(0);
  const next = () => ++seq.current;

  const lines: LineItem[] = rows.map((r, i) => ({ id: `line-${i + 1}`, pinId: null, pinN: marks[i] ? i + 1 : null, desc: r.desc, detail: r.viaVoice ? "From the yard walk-through" : "Quoted on site", price: r.price, hours: r.hours, viaVoice: r.viaVoice }));
  const name = who.name.trim();
  const draft: Omit<QuoteState, "id"> = {
    customer: mkCustomer(name || "Walk-in", (name || "there").split(/[\s&]+/)[0], who.address.trim(), who.phone.trim() || "No phone on file"),
    propertyId: "p2",
    pins: [],
    lines,
    addons: offers,
    selectedPinId: null,
    leadSource: `Yard walk · ${SALES.name}`,
  };
  const m = calcQuote({ ...draft, id: "draft" });
  const guard: Guard = m.health === "green" ? "healthy" : m.health === "yellow" ? "tight" : "owner";
  const g = GUARD[guard];
  const missing = !name ? "Add the homeowner's name" : !who.address.trim() ? "Add the address" : rows.length === 0 ? "Add at least one line item" : rows.some((r) => r.price <= 0) ? "Every line needs a price" : "";

  const apply = (text: string) => {
    const w = parseWalkthrough(text);
    if (!w || w.rows.length === 0) return toast("Couldn't pull a line item out of that. Say the tree and the work.", "info");
    setRows((rs) => [...rs, ...w.rows.map((r) => ({ id: next(), desc: r.desc, price: r.price, hours: r.hours, viaVoice: true }))]);
    if (w.offer.length) setOffers((o) => ({ ...o, ...Object.fromEntries(w.offer.map((k) => [k, true])) }));
    setVoice(false);
    setSaid("");
    toast(`Added ${w.rows.length} ${w.rows.length === 1 ? "line" : "lines"} from your walk-through`);
  };

  const drop = (e: React.MouseEvent<HTMLDivElement>) => {
    if (marks.length >= 6) return;
    const box = e.currentTarget.getBoundingClientRect();
    const clamp = (n: number) => Math.min(92, Math.max(8, n));
    setMarks((ms) => [...ms, { id: next(), x: clamp(((e.clientX - box.left) / box.width) * 100), y: clamp(((e.clientY - box.top) / box.height) * 100) }]);
  };

  const send = () => {
    setTried(true);
    if (missing) return;
    if (guard === "owner") {
      addNote(slug(name), `${SALES.name} asked for a price OK · ${rows.map((r) => r.desc).join(", ")} · ${usd(m.total)}`, "note", "Price check · Sales");
      setAsked(true);
      toast(`Texted ${COMPANY.owner.split(" ")[0]} for a price OK · ${usd(m.total)}`);
      return;
    }
    const id = sendQuote(draft);
    toast(`Quote ${id} texted to ${draft.customer.first} · ${usd(m.total)}`);
    onSent();
  };

  return (
    <section aria-label="Walk-and-talk quoter" data-testid="sales-quote">
      <p className={EYEBROW}>Walk-and-Talk Quoter</p>
      <h1 className="mt-1 text-xl font-semibold tracking-tight">{name ? `Quote for ${name}` : "New driveway quote"}</h1>

      <div className="mt-3 space-y-2">
        <input aria-label="Homeowner name" data-testid="quote-name" value={who.name} onChange={(e) => setWho({ ...who, name: e.target.value })} placeholder="Homeowner name" autoComplete="off" className={INPUT} />
        <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-2">
          <input aria-label="Address" data-testid="quote-address" value={who.address} onChange={(e) => setWho({ ...who, address: e.target.value })} placeholder="Address" autoComplete="off" className={INPUT} />
          <input aria-label="Phone" inputMode="tel" value={who.phone} onChange={(e) => setWho({ ...who, phone: e.target.value })} placeholder="Phone" autoComplete="off" className={cx(INPUT, "num")} />
        </div>
      </div>

      {/* Yard photo with circled trees */}
      <div className={cx(CARD, "mt-4 overflow-hidden")} data-testid="yard-photo-card">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <h2 className="text-[15px] font-semibold tracking-tight">Yard photo</h2>
          <span className="num text-xs text-muted">{photo ? `${marks.length} ${marks.length === 1 ? "tree" : "trees"} circled` : "Snap it or pick one"}</span>
        </div>
        {photo ? (
          <div className="px-4">
            <div role="img" aria-label="Yard photo. Tap a tree to circle it." onClick={drop} data-testid="yard-photo" className="relative aspect-[4/3] w-full cursor-crosshair touch-manipulation select-none overflow-hidden rounded-lg bg-pill bg-cover bg-center" style={{ backgroundImage: `url(${photo})` }}>
              {marks.map((mk, i) => (
                <button key={mk.id} type="button" aria-label={`Tree ${i + 1}. Tap to remove.`} data-testid="yard-mark" onClick={(e) => { e.stopPropagation(); setMarks((ms) => ms.filter((x) => x.id !== mk.id)); }} className="absolute grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-start rounded-full border-[3px] border-lime shadow-[0_0_0_1.5px_rgb(7_29_20/0.55),inset_0_0_0_1.5px_rgb(7_29_20/0.35)]" style={{ left: `${mk.x}%`, top: `${mk.y}%` }}>
                  <span className="num -ml-2 -mt-2 grid size-6 place-items-center rounded-full bg-lime text-[12px] font-bold text-rail">{i + 1}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">Tap each tree to circle it. Tap a circle to remove it.</p>
          </div>
        ) : null}
        <div className="flex gap-2 overflow-x-auto p-4 pt-3">
          <label className="flex size-16 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg bg-canvas text-[11px] font-semibold text-muted ring-1 ring-inset ring-line-strong transition-colors hover:text-ink focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald">
            <Camera className="size-5" />Snap
            <input type="file" accept="image/*" capture="environment" aria-label="Snap a yard photo" className="sr-only" data-testid="yard-photo-input" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) shrinkImage(f, 720).then((u) => { setPhoto(u); setMarks([]); }).catch(() => toast("That file could not be read as a photo", "info")); }} />
          </label>
          {YARD_PHOTOS.map((p) => (
            <button key={p.src} type="button" aria-label={`Use photo: ${p.label}`} aria-pressed={photo === p.src} data-yard-pick={p.src} onClick={() => { setPhoto(p.src); setMarks([]); }} className={cx("size-16 shrink-0 rounded-lg bg-pill bg-cover bg-center ring-inset transition", photo === p.src ? "ring-[3px] ring-forest" : "ring-1 ring-line hover:opacity-90")} style={{ backgroundImage: `url(${p.src})` }} />
          ))}
        </div>
      </div>

      {/* Voice */}
      <button type="button" onClick={() => setVoice((v) => !v)} aria-expanded={voice} data-testid="voice-button" className="mt-3 flex h-14 w-full items-center gap-3 rounded-xl bg-rail px-4 text-left text-white transition duration-150 hover:bg-pine active:scale-[0.99]">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-lime text-rail"><Mic className="size-5" /></span>
        <span className="min-w-0 leading-tight"><span className="block text-[15px] font-semibold">Voice-to-Quote</span><span className="block truncate text-xs text-sage">Say what you see. It writes the line items.</span></span>
      </button>
      {voice && (
        <div className={cx(CARD, "mt-2 p-3")} data-testid="voice-panel">
          <textarea aria-label="What you said" value={said} onChange={(e) => setSaid(e.target.value)} rows={3} placeholder="“Sixty-foot leaning pine near the back fence, tight gate, haul all brush…”" className="w-full resize-none rounded-lg bg-canvas px-3 py-2.5 text-[14px] leading-snug text-ink ring-1 ring-inset ring-line placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-forest" />
          <div className="mt-2 flex flex-wrap gap-2">
            {VOICE_SAMPLES.map((v) => (
              <button key={v.key} type="button" data-voice-sample={v.key} onClick={() => apply(v.text)} className="h-9 rounded-full bg-white px-3 text-xs font-semibold text-ink ring-1 ring-inset ring-line-strong hover:bg-canvas">Try: {v.title}</button>
            ))}
          </div>
          <button type="button" disabled={!said.trim()} onClick={() => apply(said)} className={cx(QUIET, "mt-2 w-full")}>Turn into line items</button>
        </div>
      )}

      {/* Lines */}
      <div className={cx(CARD, "mt-4")} data-testid="quote-lines">
        <h2 className="px-4 pt-3.5 text-[15px] font-semibold tracking-tight">Line items</h2>
        {rows.length === 0 && <p className="px-4 pt-1.5 text-[13px] text-muted">Nothing yet. Use your voice or tap a quick add.</p>}
        <ul className="mt-1 divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-2 px-4 pb-2.5 pt-1.5" data-testid="quote-line">
              <textarea aria-label="Line item" rows={2} value={r.desc} onChange={(e) => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, desc: e.target.value.replace(/\n/g, " ") } : x)))} className="-mx-1 min-h-11 w-[calc(100%+8px)] basis-full resize-none rounded-lg bg-transparent px-1 py-1.5 text-[14px] font-medium leading-snug [field-sizing:content] focus:bg-canvas focus:outline-none" />
              <span className="num mr-auto text-xs text-muted">{r.viaVoice ? "From your voice" : "Quick add"}</span>
              <label className="num flex h-11 w-[92px] shrink-0 items-center rounded-lg bg-white pl-2.5 text-[15px] font-semibold ring-1 ring-inset ring-line-strong focus-within:ring-2 focus-within:ring-forest">
                <span className="text-muted">$</span>
                <input inputMode="numeric" aria-label={`Price for ${r.desc}`} data-testid="quote-line-price" value={r.price ? String(r.price) : ""} onChange={(e) => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, price: digits(e.target.value.slice(0, 6)) } : x)))} className="num h-full w-full min-w-0 bg-transparent pl-1 pr-1.5 font-semibold focus:outline-none" />
              </label>
              <button type="button" aria-label={`Remove ${r.desc}`} onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))} className="grid size-10 shrink-0 place-items-center rounded-lg text-faint hover:bg-canvas hover:text-over"><Trash2 className="size-4" /></button>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2 px-4 pb-4 pt-2.5">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" data-preset={p.label} onClick={() => setRows((rs) => [...rs, { id: next(), desc: p.desc, price: p.price, hours: p.hours }])} className="flex h-10 items-center gap-1 whitespace-nowrap rounded-full bg-white pl-2.5 pr-3.5 text-[13px] font-semibold text-ink ring-1 ring-inset ring-line-strong hover:bg-canvas"><Plus className="size-4 text-muted" />{p.label}</button>
          ))}
        </div>
      </div>

      {/* Optional homeowner add-ons */}
      <div className={cx(CARD, "mt-3")} data-testid="quote-offers">
        <h2 className="px-4 pt-3.5 text-[15px] font-semibold tracking-tight">Optional add-ons</h2>
        <p className="px-4 pt-0.5 text-[13px] text-muted">Offered on the proposal. The homeowner can untick them.</p>
        <ul className="mt-2 divide-y divide-line border-t border-line">
          {ADDONS.filter((a) => OFFERS.includes(a.key)).map((a) => {
            const on = offers[a.key];
            return (
              <li key={a.key}>
                <button type="button" role="switch" aria-checked={on} data-offer={a.key} onClick={() => setOffers((o) => ({ ...o, [a.key]: !o[a.key] }))} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left">
                  <span className={cx("grid size-6 shrink-0 place-items-center rounded-md ring-[1.5px]", on ? "bg-forest text-white ring-forest" : "ring-line-strong")}>{on && <Check className="size-4" strokeWidth={3.25} />}</span>
                  <span className="min-w-0 flex-1 leading-tight"><span className="block text-[14px] font-semibold">{OFFER_LABEL[a.key]}</span><span className="mt-0.5 block truncate text-xs text-muted">{a.hint}</span></span>
                  <span className="num shrink-0 text-[14px] font-semibold">+{usd(a.price)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Total + guardrail */}
      <div className={cx(CARD, "mt-3 p-4")} data-testid="quote-total-card">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className={EYEBROW}>Price to homeowner</p>
            <p className="num mt-1 text-[28px] font-semibold leading-none tracking-tight" data-testid="quote-total">{usd(m.total)}</p>
          </div>
          {rows.length > 0 && (
            <span className={cx("inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-bold ring-1 ring-inset", g.cls)} data-testid="guardrail" data-guard={guard}>
              <span className={cx("size-2 rounded-full", g.dot)} />{g.label}
            </span>
          )}
        </div>
        {rows.length > 0 && <p className="mt-2.5 text-[13px] leading-snug text-muted"><span className="font-semibold text-ink">Margin Guardrail · </span>{g.hint}</p>}
      </div>

      <p className="mt-3 min-h-4 text-xs font-medium text-over" role="alert">{tried ? missing : ""}</p>
      {asked && guard === "owner" && <p className="num mb-2 rounded-lg bg-canvas px-3 py-2 text-[13px] text-muted ring-1 ring-line" role="status" data-testid="owner-asked">Asked {COMPANY.owner.split(" ")[0]} for a price OK. Raise the price to send it now.</p>}
      <button type="button" onClick={send} className={cx(PRIMARY, "mt-1")} data-testid="quote-send">
        {guard === "owner" && rows.length > 0 ? "Ask Owner to OK Price" : `Text Quote to ${name ? draft.customer.first : "Homeowner"}`}
      </button>
    </section>
  );
}

// ── Open quotes ──────────────────────────────────────────────

function Quotes() {
  const { quotes, nudges, sendNudge, addNote, scheduleQuote, toast } = useStore();
  const open = quotes.filter((q) => q.sent && !q.convertedJobId).reverse();
  const booked = quotes.filter((q) => q.convertedJobId && q.created === "Today");
  const status = (q: QuoteState) => (q.approved ? "Approved" : /viewed/i.test(q.sent ?? "") ? "Viewed" : "Sent");
  const PILL: Record<string, string> = { Approved: "bg-tint text-forest ring-forest/25", Viewed: "bg-sky-tint text-sky ring-sky/20", Sent: "bg-pill text-muted ring-line-strong" };

  const follow = (q: QuoteState) => {
    const n = sendNudge(q.id);
    if (!n) return toast(`${q.customer.first} already has ${NUDGE_CAP} follow-ups. Give them a call.`, "info");
    addNote(slug(q.customer.name), `Hi ${q.customer.first}, ${SALES.name} with ${COMPANY.name}. Any questions on the quote I left you? It's here whenever you're ready: https://${HUB_HOST}${hubPath(q.id)}`, "text", "Follow-up · Sales");
    toast(`Follow-up texted to ${q.customer.first}`);
  };
  const schedule = (q: QuoteState) => {
    const job = scheduleQuote(q.id);
    if (job) toast(`${q.customer.name} sent to schedule · ${job.id}`);
  };

  return (
    <section aria-label="Open quotes" data-testid="sales-quotes">
      <p className={EYEBROW}>My quotes</p>
      <h1 className="mt-1 text-xl font-semibold tracking-tight">{open.length} open {open.length === 1 ? "quote" : "quotes"}</h1>
      <ul className="mt-4 space-y-3">
        {open.map((q) => {
          const st = status(q);
          const sent = nudges[q.id] ?? 0;
          return (
            <li key={q.id} className={cx(CARD, "p-4")} data-testid="sales-quote-card" data-status={st}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 leading-tight">
                  <h2 className="truncate text-[16px] font-semibold tracking-tight">{q.customer.name}</h2>
                  <p className="num mt-1 truncate text-[13px] text-muted">{q.id} · {q.customer.address}</p>
                </div>
                <span className={cx("inline-flex h-7 shrink-0 items-center rounded-full px-2.5 text-xs font-bold ring-1 ring-inset", PILL[st])} data-testid="sales-quote-status">{st}</span>
              </div>
              <p className="mt-2.5 line-clamp-2 text-[13px] leading-snug text-muted">{q.lines.map((l) => l.desc).join(" · ") || "No lines yet"}</p>
              <div className="mt-2.5 flex items-baseline justify-between gap-3">
                <span className="num text-lg font-semibold tracking-tight">{usd(calcQuote(q).total)}</span>
                <span className="num truncate text-xs text-muted">{q.sent}</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {q.approved ? (
                  <button type="button" onClick={() => schedule(q)} className={cx(QUIET, "col-span-2 !h-12 !bg-rail !text-white !ring-rail hover:!bg-pine")} data-testid="send-to-schedule"><CalendarCheck className="size-4" />Send to Schedule</button>
                ) : (
                  <>
                    <button type="button" onClick={() => follow(q)} disabled={sent >= NUDGE_CAP} className={QUIET} data-testid="text-follow-up"><MessageSquare className="size-4" />{sent >= NUDGE_CAP ? "Followed up 2×" : sent ? "Follow Up Again" : "Text Follow-Up"}</button>
                    <a href={`tel:${tel(q.customer.phone)}`} className={QUIET}><Phone className="size-4" />Call</a>
                  </>
                )}
              </div>
              {sent > 0 && !q.approved && <p className="num mt-2 text-xs text-muted" data-testid="follow-up-count">{sent} of {NUDGE_CAP} follow-ups sent</p>}
            </li>
          );
        })}
        {open.length === 0 && <li className={cx(CARD, "px-4 py-8 text-center text-sm text-muted")}>No open quotes. Go walk a yard.</li>}
      </ul>

      {booked.length > 0 && (
        <>
          <h2 className="mt-6 text-[15px] font-semibold tracking-tight">Sent to schedule</h2>
          <ul className="mt-2 space-y-2">
            {booked.map((q) => (
              <li key={q.id} className={cx(CARD, "flex items-center gap-3 px-4 py-3")} data-testid="sales-booked">
                <DrawnCheck />
                <span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-[14px] font-semibold">{q.customer.name}</span><span className="num block text-xs text-muted">{q.convertedJobId} · on the board</span></span>
                <span className="num shrink-0 text-[14px] font-semibold">{usd(calcQuote(q).total)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

// ── Neighbor / walk-in lead ──────────────────────────────────

function WalkIn({ onQuote }: { onQuote: (w: Who) => void }) {
  const { addLead, toast } = useStore();
  const [f, setF] = useState<Who>(BLANK);
  const [need, setNeed] = useState<LeadNeed>("removal");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState("");
  const [tried, setTried] = useState(false);
  const [saved, setSaved] = useState<Who | null>(null);
  const missing = f.name.trim().length < 2 ? "Add a name" : tel(f.phone).length < 7 ? "Add a phone number" : !f.address.trim() ? "Add the address" : "";

  const save = () => {
    setTried(true);
    if (missing) return;
    addLead({ name: f.name, phone: f.phone, address: f.address, need, urgency: "flexible", photo: null, photoUrl: photo || undefined, source: `Neighbor walk-in · ${SALES.name}`, note });
    toast(`${f.name.trim()} saved to Leads · office can see it now`);
    setSaved({ name: f.name.trim(), phone: f.phone.trim(), address: f.address.trim() });
    setF(BLANK); setNote(""); setPhoto(""); setTried(false);
  };

  return (
    <section aria-label="Neighbor or walk-in lead" data-testid="sales-lead">
      <p className={EYEBROW}>Ten seconds, then back to the quote</p>
      <h1 className="mt-1 text-xl font-semibold tracking-tight">Neighbor / Walk-In Lead</h1>

      {saved && (
        <div className={cx(CARD, "mt-4 flex items-center gap-3 p-3.5")} role="status" data-testid="lead-saved">
          <DrawnCheck />
          <p className="min-w-0 flex-1 text-[13px] leading-snug"><span className="font-semibold">{saved.name}</span> is in the lead inbox.</p>
          <button type="button" onClick={() => onQuote(saved)} className={cx(QUIET, "!h-10 shrink-0")}>Quote now</button>
          <button type="button" aria-label="Dismiss" onClick={() => setSaved(null)} className="grid size-9 shrink-0 place-items-center rounded-lg text-faint hover:text-ink"><X className="size-4" /></button>
        </div>
      )}

      <div className="mt-4 space-y-2.5">
        <input aria-label="Name" data-testid="lead-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Name" autoComplete="off" className={INPUT} />
        <input aria-label="Phone" data-testid="lead-phone" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="Phone" autoComplete="off" className={cx(INPUT, "num")} />
        <input aria-label="Address" data-testid="lead-address" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder="Address (next door? just the house number)" autoComplete="off" className={INPUT} />
      </div>

      <p className="mt-4 text-[13px] font-semibold">What do they need</p>
      <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="What they need">
        {LEAD_NEEDS.map((n) => (
          <button key={n.key} type="button" role="radio" aria-checked={need === n.key} onClick={() => setNeed(n.key)} className={cx("h-11 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold ring-1 ring-inset transition-colors", need === n.key ? "bg-rail text-white ring-rail" : "bg-white text-ink ring-line-strong hover:bg-canvas")}>{n.label}</button>
        ))}
      </div>

      <p className="mt-4 text-[13px] font-semibold">Quick photo or note</p>
      <div className="mt-2 flex gap-2.5">
        <label className={cx("relative flex size-[76px] shrink-0 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-xl text-[11px] font-semibold ring-1 ring-inset transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald", photo ? "text-white ring-2 ring-forest" : "bg-white text-muted ring-line-strong hover:text-ink")} style={photo ? { backgroundImage: `linear-gradient(rgb(7 29 20 / 0.3), rgb(7 29 20 / 0.3)), url(${photo})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}>
          <Camera className="size-5" />{photo ? "Retake" : "Photo"}
          <input type="file" accept="image/*" capture="environment" aria-label="Quick photo" className="sr-only" data-testid="lead-photo-input" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) shrinkImage(file).then(setPhoto).catch(() => toast("That file could not be read as a photo", "info")); }} />
        </label>
        <textarea aria-label="Note" data-testid="lead-note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={140} placeholder="Two pines leaning at the shed, wants a price this week" className="min-w-0 flex-1 resize-none rounded-xl bg-white px-3.5 py-2.5 text-[14px] leading-snug text-ink ring-1 ring-inset ring-line-strong placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-forest" />
      </div>
      {!photo && (
        <button type="button" onClick={() => setPhoto("/photos/pines.jpg")} data-testid="lead-sample-photo" className="mt-2 text-xs font-medium text-muted underline underline-offset-4 hover:text-ink">No camera here? Use a sample photo</button>
      )}

      <p className="mt-3 min-h-4 text-xs font-medium text-over" role="alert">{tried ? missing : ""}</p>
      <button type="button" onClick={save} className={cx(PRIMARY, "mt-1")} data-testid="lead-save"><UserPlus className="size-5" />Save Lead</button>
    </section>
  );
}
