"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarClock, Camera, Check, ChevronDown, ClipboardList, Mic, Minus, Pencil, Play, Plus, Square, Trash2, X } from "lucide-react";
import { shrinkImage } from "@/lib/address";
import { ADDONS, COMPANY, EQUIPMENT, SALES, mkCustomer, slug, usd, type AddonKey, type EquipId, type LineItem, type SitePhoto } from "@/lib/data";
import { calcQuote, type QuoteState } from "@/lib/quote";
import { nextOpenSlot, slotDay, slotWho, workOrderFrom } from "@/lib/sales";
import { useStore } from "@/lib/store";
import { VOICE_SAMPLES, parseWalkthrough } from "@/lib/voice";
import { DrawnCheck, EASE, cx } from "./ui";

// The Walk-and-Talk Quoter. One tap records the yard walk; stopping it writes the homeowner's
// line items and the crew's work order together, so a won quote never gets typed in twice.

export interface Who { name: string; phone: string; address: string }
export const BLANK: Who = { name: "", phone: "", address: "" };

export const INPUT = "h-12 w-full rounded-xl bg-white px-3.5 text-[15px] text-ink ring-1 ring-inset ring-line-strong placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-forest";
export const PRIMARY = "flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald text-[15px] font-semibold text-white transition duration-150 hover:bg-emerald-hover active:scale-[0.99] disabled:opacity-40";
export const QUIET = "flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-3 text-[13px] font-semibold text-ink ring-1 ring-inset ring-line-strong transition duration-150 hover:bg-canvas active:scale-[0.98] disabled:opacity-40";
export const CARD = "rounded-xl border border-line bg-white";
export const EYEBROW = "text-[11px] font-medium uppercase tracking-[0.07em] text-faint";
export const digits = (s: string) => Number(s.replace(/[^\d]/g, "")) || 0;

type Row = { id: number; desc: string; price: number; hours: number; viaVoice?: boolean };
type Mark = { id: number; x: number; y: number; label: string };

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

type Guard = "healthy" | "tight" | "owner";
const GUARD: Record<Guard, { label: string; cls: string; dot: string; hint: string }> = {
  healthy: { label: "Healthy", cls: "bg-tint text-forest ring-forest/25", dot: "bg-forest", hint: "Good to send as priced." },
  tight: { label: "Tight", cls: "bg-warn-tint text-amber-ink ring-gold/50", dot: "bg-gold", hint: "You can send it, but there is no room left to discount." },
  owner: { label: "Needs Owner OK", cls: "bg-danger-tint text-over ring-over/25", dot: "bg-conflict", hint: "Priced under the floor for this much crew time. The owner signs off before it goes out." },
};

const hrs = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} hrs`;
const sitePhotoOf = (src: string, marks: Mark[]): SitePhoto => ({ src, marks: marks.map((k, i) => ({ n: i + 1, x: k.x, y: k.y, label: k.label.trim() })) });

/** A yard photo with its numbered tree circles. */
function MarkedPhoto({ photo, className, big }: { photo: SitePhoto; className?: string; big?: boolean }) {
  return (
    <span role="img" aria-label={`Yard photo, ${photo.marks.length} ${photo.marks.length === 1 ? "tree" : "trees"} circled`} className={cx("relative block overflow-hidden bg-pill bg-cover bg-center", className)} style={{ backgroundImage: `url(${photo.src})` }}>
      {photo.marks.map((k) => (
        <span key={k.n} data-testid="photo-mark" className={cx("absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-lime shadow-[0_0_0_1.5px_rgb(7_29_20/0.55)]", big ? "size-14 border-[3px]" : "size-9 border-2")} style={{ left: `${k.x}%`, top: `${k.y}%` }}>
          <span className={cx("num absolute grid place-items-center rounded-full bg-lime font-bold text-rail", big ? "-left-2 -top-2 size-6 text-[12px]" : "-left-1.5 -top-1.5 size-[18px] text-[10px]")}>{k.n}</span>
        </span>
      ))}
    </span>
  );
}

function MarkLegend({ photo, className }: { photo: SitePhoto; className?: string }) {
  if (photo.marks.length === 0) return null;
  return (
    <ul className={cx("flex flex-wrap gap-x-3 gap-y-1 text-[13px]", className)} data-testid="mark-legend">
      {photo.marks.map((k) => (
        <li key={k.n} className="num flex items-center gap-1.5"><span className="grid size-[18px] place-items-center rounded-full bg-rail text-[10px] font-bold text-lime">{k.n}</span><span className="font-medium">{k.label || `Tree ${k.n}`}</span></li>
      ))}
    </ul>
  );
}

export function Quoter({ who: seedWho, onSent }: { who: Who; onSent: () => void }) {
  const { sendQuote, signOnSite, addNote, toast, jobs, blocks } = useStore();
  const [who, setWho] = useState(seedWho);
  const [editing, setEditing] = useState(!seedWho.name.trim() || !seedWho.address.trim());
  const [photo, setPhoto] = useState("");
  const [marks, setMarks] = useState<Mark[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [offers, setOffers] = useState<Record<AddonKey, boolean>>({ stump: false, haul: false, mulch: false });
  const [alerts, setAlerts] = useState<string[]>([]);
  const [equip, setEquip] = useState<EquipId[] | null>(null);
  const [hoursEdit, setHoursEdit] = useState<number | null>(null);
  const [woOpen, setWoOpen] = useState(false);
  const [alertDraft, setAlertDraft] = useState("");
  const [sheet, setSheet] = useState<"voice" | "markup" | "present" | null>(null);
  const [won, setWon] = useState<{ jobId: string; when: string } | null>(null);
  const [tried, setTried] = useState(false);
  const [asked, setAsked] = useState(false);
  const seq = useRef(0);
  const next = () => ++seq.current;

  const name = who.name.trim();
  const first = (name || "there").split(/[\s&]+/)[0];
  const lines: LineItem[] = rows.map((r, i) => ({ id: `line-${i + 1}`, pinId: null, pinN: marks[i] ? i + 1 : null, desc: r.desc, detail: r.viaVoice ? "From the yard walk-through" : "Quoted on site", price: r.price, hours: r.hours, viaVoice: r.viaVoice }));
  const base: Omit<QuoteState, "id"> = {
    customer: mkCustomer(name || "Walk-in", first, who.address.trim(), who.phone.trim() || "No phone on file"),
    propertyId: "p2",
    pins: [],
    lines,
    addons: offers,
    selectedPinId: null,
    leadSource: `Yard walk · ${SALES.name}`,
  };
  const m = calcQuote({ ...base, id: "draft" });
  const equipment = equip ?? m.equipment.map((e) => e.id);
  const woHours = hoursEdit ?? m.hours;
  const sitePhoto = photo ? sitePhotoOf(photo, marks) : undefined;
  const draft: Omit<QuoteState, "id"> = { ...base, photo: sitePhoto, workOrder: rows.length ? { alerts, equipment, hours: woHours } : undefined };
  const guard: Guard = m.health === "green" ? "healthy" : m.health === "yellow" ? "tight" : "owner";
  const g = GUARD[guard];
  const missing = !name ? "Add the homeowner's name" : !who.address.trim() ? "Add the address" : rows.length === 0 ? "Add at least one line item" : rows.some((r) => r.price <= 0) ? "Every line needs a price" : "";
  const slot = rows.length ? nextOpenSlot(jobs, blocks, equipment, woHours) : null;

  /** Build from the walk-through. Returns what went wrong, or null when lines were added. */
  const build = (text: string): string | null => {
    const w = parseWalkthrough(text);
    if (!w || w.rows.length === 0) return "Couldn't hear a tree in that. Name the tree and the work.";
    const wo = workOrderFrom(text, w);
    setRows((rs) => [...rs, ...w.rows.map((r) => ({ id: next(), desc: r.desc, price: r.price, hours: r.hours, viaVoice: true }))]);
    if (w.offer.length) setOffers((o) => ({ ...o, ...Object.fromEntries(w.offer.map((k) => [k, true])) }));
    setAlerts((a) => [...new Set([...a, ...wo.alerts])]);
    setEquip((e) => EQUIPMENT.map((x) => x.id).filter((id) => (e ?? []).includes(id) || wo.equipment.includes(id)));
    // The first unlabeled circle on the photo is the tree he just described.
    setMarks((ms) => { const i = ms.findIndex((k) => !k.label.trim()); return i < 0 ? ms : ms.map((k, j) => (j === i ? { ...k, label: w.pin.label.replace(/^./, (c) => c.toUpperCase()) } : k)); });
    setSheet(null);
    toast(`Built ${w.rows.length} ${w.rows.length === 1 ? "line" : "lines"} + the crew work order`);
    return null;
  };

  const pick = (src: string) => {
    if (src !== photo) { setPhoto(src); setMarks([]); }
    setSheet("markup");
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
    toast(`Quote ${id} texted to ${first} · ${usd(m.total)}`);
    onSent();
  };

  const present = () => {
    setTried(true);
    if (missing) return;
    if (guard === "owner") return setAsked(true);
    setSheet("present");
  };

  const approve = (picked: Record<AddonKey, boolean>, signedBy: string) => {
    const signed = { ...base, addons: picked };
    const eq = picked.stump && !equipment.includes("grinder") ? [...equipment, "grinder" as EquipId] : equipment;
    const hours = hoursEdit ?? calcQuote({ ...signed, id: "draft" }).hours;
    const { job } = signOnSite({ ...signed, photo: sitePhoto, workOrder: { alerts, equipment: eq, hours } }, signedBy, nextOpenSlot(jobs, blocks, eq, hours) ?? undefined);
    setWon({ jobId: job.id, when: slotDay(job.day) });
    toast(`Won · ${first} signed for ${usd(job.price)} · ${job.id} queued`);
  };

  return (
    <section aria-label="Walk-and-talk quoter" data-testid="sales-quote">
      {/* Customer */}
      {editing ? (
        <div data-testid="customer-fields">
          <p className={EYEBROW}>Walk-and-Talk Quoter</p>
          <div className="mt-2 space-y-2">
            <input aria-label="Homeowner name" data-testid="quote-name" value={who.name} onChange={(e) => setWho({ ...who, name: e.target.value })} placeholder="Homeowner name" autoComplete="off" className={INPUT} />
            <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-2">
              <input aria-label="Address" data-testid="quote-address" value={who.address} onChange={(e) => setWho({ ...who, address: e.target.value })} placeholder="Address" autoComplete="off" className={INPUT} />
              <input aria-label="Phone" inputMode="tel" value={who.phone} onChange={(e) => setWho({ ...who, phone: e.target.value })} placeholder="Phone" autoComplete="off" className={cx(INPUT, "num")} />
            </div>
          </div>
          {name && who.address.trim() && <button type="button" onClick={() => setEditing(false)} className="mt-2 text-xs font-semibold text-forest">Done</button>}
        </div>
      ) : (
        <div className={cx(CARD, "flex h-12 items-center gap-2 pl-3.5 pr-1.5")} data-testid="customer-bar">
          <p className="num min-w-0 flex-1 truncate text-[14px]"><span className="font-semibold">{name}</span><span className="text-muted"> · {who.address}</span></p>
          <button type="button" onClick={() => setEditing(true)} data-testid="customer-edit" className="flex h-9 shrink-0 items-center gap-1 rounded-lg px-2.5 text-[13px] font-semibold text-forest hover:bg-canvas"><Pencil className="size-3.5" />Edit</button>
        </div>
      )}

      {/* Voice */}
      <button type="button" onClick={() => setSheet("voice")} data-testid="voice-button" className="mt-3 flex h-16 w-full items-center gap-3.5 rounded-xl bg-rail px-4 text-left text-white transition duration-150 hover:bg-pine active:scale-[0.99]">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-lime text-rail"><Mic className="size-5" strokeWidth={2.4} /></span>
        <span className="min-w-0 leading-tight"><span className="block text-[16px] font-semibold">Tap to Voice-Quote</span><span className="block truncate text-xs text-sage">Walk the yard and talk. It writes the quote and the work order.</span></span>
      </button>

      {/* Yard photo */}
      <div className={cx(CARD, "mt-3 p-3")} data-testid="yard-photo-card">
        {sitePhoto && (
          <>
            <button type="button" onClick={() => setSheet("markup")} aria-label="Open photo markup" data-testid="yard-photo" className="block w-full overflow-hidden rounded-lg">
              <MarkedPhoto photo={sitePhoto} className="aspect-[16/9] w-full" />
            </button>
            <MarkLegend photo={sitePhoto} className="mt-2" />
          </>
        )}
        <div className={cx("flex items-center gap-2 overflow-x-auto", sitePhoto && "mt-2.5")}>
          <label className="flex size-14 shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg bg-canvas text-[10px] font-semibold text-muted ring-1 ring-inset ring-line-strong transition-colors hover:text-ink focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald">
            <Camera className="size-5" />Snap
            <input type="file" accept="image/*" capture="environment" aria-label="Snap a yard photo" className="sr-only" data-testid="yard-photo-input" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) shrinkImage(f, 720).then(pick).catch(() => toast("That file could not be read as a photo", "info")); }} />
          </label>
          {YARD_PHOTOS.map((p) => (
            <button key={p.src} type="button" aria-label={`Mark up photo: ${p.label}`} aria-pressed={photo === p.src} data-yard-pick={p.src} onClick={() => pick(p.src)} className={cx("size-14 shrink-0 rounded-lg bg-pill bg-cover bg-center ring-inset transition", photo === p.src ? "ring-[3px] ring-forest" : "ring-1 ring-line hover:opacity-90")} style={{ backgroundImage: `url(${p.src})` }} />
          ))}
          {!sitePhoto && <p className="min-w-[88px] flex-1 pl-1 text-xs leading-snug text-muted">Tap a photo to circle the trees.</p>}
        </div>
      </div>

      {/* Lines */}
      <div className={cx(CARD, "mt-3")} data-testid="quote-lines">
        <h2 className="px-4 pt-3.5 text-[15px] font-semibold tracking-tight">Line items</h2>
        {rows.length === 0 && <p className="px-4 pt-1 text-[13px] text-muted">Nothing yet. Voice-quote it, or tap a quick add.</p>}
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
        <div className="flex flex-wrap gap-2 px-4 pb-3.5 pt-2.5">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" data-preset={p.label} onClick={() => setRows((rs) => [...rs, { id: next(), desc: p.desc, price: p.price, hours: p.hours }])} className="flex h-9 items-center gap-1 whitespace-nowrap rounded-full bg-white pl-2 pr-3 text-[13px] font-semibold text-ink ring-1 ring-inset ring-line-strong hover:bg-canvas"><Plus className="size-4 text-muted" />{p.label}</button>
          ))}
        </div>
      </div>

      {/* Crew work order, written from the same walk-through */}
      {rows.length > 0 && (
        <div className={cx(CARD, "mt-3 overflow-hidden")} data-testid="work-order-card">
          <button type="button" onClick={() => setWoOpen((v) => !v)} aria-expanded={woOpen} data-testid="work-order-toggle" className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-rail text-lime"><ClipboardList className="size-4" /></span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-[14px] font-semibold">Crew Work Order · auto-built</span>
              <span className="num mt-0.5 block truncate text-xs text-muted" data-testid="work-order-summary">{alerts.length} {alerts.length === 1 ? "alert" : "alerts"} · {equipment.map((id) => EQUIPMENT.find((e) => e.id === id)!.short).join(", ") || "No iron"} · {hrs(woHours)}</span>
            </span>
            <ChevronDown className={cx("size-5 shrink-0 text-muted transition-transform", woOpen && "rotate-180")} />
          </button>
          {woOpen && (
            <div className="border-t border-line px-4 pb-4 pt-3" data-testid="work-order-body">
              <p className={EYEBROW}>Site alerts</p>
              <ul className="mt-2 flex flex-wrap gap-1.5" data-testid="work-order-alerts">
                {alerts.map((a) => (
                  <li key={a} className="flex h-8 items-center gap-1 rounded-md bg-warn-tint pl-2.5 pr-1 text-[13px] font-semibold text-amber-ink">
                    {a}
                    <button type="button" aria-label={`Remove alert: ${a}`} onClick={() => setAlerts((xs) => xs.filter((x) => x !== a))} className="grid size-6 place-items-center rounded hover:bg-white/60"><X className="size-3.5" /></button>
                  </li>
                ))}
                {alerts.length === 0 && <li className="text-[13px] text-muted">Open access · nothing flagged</li>}
              </ul>
              <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const a = alertDraft.trim(); if (a) setAlerts((xs) => [...new Set([...xs, a])]); setAlertDraft(""); }}>
                <input aria-label="Add a site alert" value={alertDraft} onChange={(e) => setAlertDraft(e.target.value)} maxLength={48} placeholder="Add an alert, e.g. dog in yard" className={cx(INPUT, "!h-10 !text-[14px]")} />
                <button type="submit" className={cx(QUIET, "!h-10 shrink-0")}>Add</button>
              </form>

              <p className={cx(EYEBROW, "mt-4")}>Equipment needed</p>
              <div className="mt-2 flex flex-wrap gap-1.5" data-testid="work-order-equipment">
                {EQUIPMENT.map((e) => {
                  const on = equipment.includes(e.id);
                  return <button key={e.id} type="button" aria-pressed={on} onClick={() => setEquip(EQUIPMENT.map((x) => x.id).filter((id) => (id === e.id ? !on : equipment.includes(id))))} className={cx("h-9 rounded-full px-3 text-[13px] font-semibold ring-1 ring-inset transition-colors", on ? "bg-rail text-white ring-rail" : "bg-white text-muted ring-line-strong hover:text-ink")}>{e.short}</button>;
                })}
              </div>

              <div className="mt-4 flex items-center justify-between gap-3">
                <p className={EYEBROW}>Estimated crew hours</p>
                <div className="flex items-center gap-1.5">
                  <button type="button" aria-label="Less time" onClick={() => setHoursEdit(Math.max(0.5, woHours - 0.5))} className="grid size-9 place-items-center rounded-lg ring-1 ring-inset ring-line-strong hover:bg-canvas"><Minus className="size-4" /></button>
                  <span className="num w-16 text-center text-[15px] font-semibold" data-testid="work-order-hours">{hrs(woHours)}</span>
                  <button type="button" aria-label="More time" onClick={() => setHoursEdit(woHours + 0.5)} className="grid size-9 place-items-center rounded-lg ring-1 ring-inset ring-line-strong hover:bg-canvas"><Plus className="size-4" /></button>
                </div>
              </div>

              {sitePhoto && sitePhoto.marks.length > 0 && (
                <div className="mt-4" data-testid="work-order-photo">
                  <p className={EYEBROW}>Trees, as circled</p>
                  <MarkedPhoto photo={sitePhoto} className="mt-2 aspect-[16/9] w-full rounded-lg" />
                  <MarkLegend photo={sitePhoto} className="mt-2" />
                </div>
              )}
              <p className="mt-3 text-xs text-muted">Saved with the quote. When it&apos;s won, this is the crew&apos;s work order.</p>
            </div>
          )}
        </div>
      )}

      {/* Optional homeowner add-ons */}
      <div className={cx(CARD, "mt-3")} data-testid="quote-offers">
        <h2 className="px-4 pt-3.5 text-[15px] font-semibold tracking-tight">Optional add-ons</h2>
        <ul className="mt-2 divide-y divide-line border-t border-line">
          {ADDONS.filter((a) => OFFERS.includes(a.key)).map((a) => {
            const on = offers[a.key];
            return (
              <li key={a.key}>
                <button type="button" role="switch" aria-checked={on} data-offer={a.key} onClick={() => setOffers((o) => ({ ...o, [a.key]: !o[a.key] }))} className="flex min-h-[52px] w-full items-center gap-3 px-4 py-2 text-left">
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
        <div className="flex min-h-7 flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <p className={EYEBROW}>Price to homeowner</p>
          {rows.length > 0 && (
            <span className={cx("inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-bold ring-1 ring-inset", g.cls)} data-testid="guardrail" data-guard={guard}>
              <span className={cx("size-2 rounded-full", g.dot)} />{g.label}
            </span>
          )}
        </div>
        <p className="num mt-1.5 text-[30px] font-semibold leading-none tracking-tight" data-testid="quote-total">{usd(m.total)}</p>
        {rows.length > 0 && <p className="mt-2.5 text-[13px] leading-snug text-muted"><span className="font-semibold text-ink">Margin Guardrail · </span>{g.hint}</p>}
      </div>

      {/* Next open slot */}
      {rows.length > 0 && (
        <p className="num mt-3 flex items-center gap-2 px-1 text-[13px] text-muted" data-testid="next-slot">
          <CalendarClock className="size-4 shrink-0 text-forest" />
          {slot ? <span>Next open slot ({slotWho(slot.crew, equipment)}): <span className="font-semibold text-ink">{slotDay(slot.day)}</span></span> : <span>No open slot this week · the office will fit it in next week</span>}
        </p>
      )}

      <p className="mt-2 min-h-4 text-xs font-medium text-over" role="alert">{tried ? missing : ""}</p>
      {asked && guard === "owner" && <p className="num mb-2 rounded-lg bg-canvas px-3 py-2 text-[13px] text-muted ring-1 ring-line" role="status" data-testid="owner-asked">This price needs {COMPANY.owner.split(" ")[0]}&apos;s OK before it goes out. Raise it to send or sign now.</p>}
      <button type="button" onClick={send} className={cx(PRIMARY, "mt-1")} data-testid="quote-send">
        {guard === "owner" && rows.length > 0 ? "Ask Owner to OK Price" : `Text Quote to ${name ? first : "Homeowner"}`}
      </button>
      <button type="button" onClick={present} data-testid="present-sign" className="mt-2.5 flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-white text-[15px] font-semibold text-ink ring-1 ring-inset ring-line-strong transition duration-150 hover:bg-canvas active:scale-[0.99]">Present &amp; Sign Here</button>

      <AnimatePresence>
        {sheet === "voice" && <VoiceSheet key="voice" onBuild={build} onClose={() => setSheet(null)} />}
        {sheet === "markup" && sitePhoto && <MarkupSheet key="markup" src={photo} marks={marks} setMarks={setMarks} next={next} onClose={() => setSheet(null)} />}
        {sheet === "present" && (
          <Present key="present" customer={base.customer} rows={rows} photo={sitePhoto} offers={offers} won={won} onApprove={approve} onClose={() => (won ? onSent() : setSheet(null))} />
        )}
      </AnimatePresence>
    </section>
  );
}

// ── Voice recorder ───────────────────────────────────────────

// Minimal typing for the Web Speech API, which TypeScript's DOM lib does not ship.
interface Recognizer {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  start(): void;
  abort(): void;
}
function speechCtor(): (new () => Recognizer) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognizer; webkitSpeechRecognition?: new () => Recognizer };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const BARS = 36;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function VoiceSheet({ onBuild, onClose }: { onBuild: (text: string) => string | null; onClose: () => void }) {
  const [text, setText] = useState("");
  const [secs, setSecs] = useState(0);
  const [mic, setMic] = useState<"asking" | "on" | "off">(() => (speechCtor() || (typeof navigator !== "undefined" && navigator.mediaDevices) ? "asking" : "off"));
  const [sampling, setSampling] = useState(false);
  const [error, setError] = useState("");
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const analyser = useRef<AnalyserNode | null>(null);
  const rec = useRef<Recognizer | null>(null);
  const sampled = useRef(false);
  const stream = useRef<ReturnType<typeof setInterval> | null>(null);

  // Real capture: speech-to-text where the browser has it, and the mic level for the waveform.
  useEffect(() => {
    let dead = false;
    let media: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    const Ctor = speechCtor();
    if (Ctor) {
      const r = new Ctor();
      r.lang = "en-US";
      r.continuous = true;
      r.interimResults = true;
      r.onresult = (e) => {
        if (sampled.current) return;
        let said = "";
        for (let i = 0; i < e.results.length; i++) said += e.results[i][0].transcript;
        setText(said.trim());
        setMic("on");
      };
      r.onerror = () => setMic((s) => (s === "on" ? s : "off"));
      try { r.start(); rec.current = r; } catch { /* the browser refused to start listening */ }
    }
    navigator.mediaDevices?.getUserMedia?.({ audio: true }).then((s) => {
      if (dead) return s.getTracks().forEach((t) => t.stop());
      media = s;
      ctx = new AudioContext();
      const a = ctx.createAnalyser();
      a.fftSize = 128;
      ctx.createMediaStreamSource(s).connect(a);
      analyser.current = a;
      setMic("on");
    }).catch(() => setMic((s) => (s === "on" ? s : "off")));

    const tick = setInterval(() => setSecs((n) => n + 1), 1000);
    const data = new Uint8Array(64);
    const t0 = performance.now();
    let raf = 0;
    const draw = (now: number) => {
      const a = sampled.current ? null : analyser.current;
      if (a) a.getByteFrequencyData(data);
      const t = now - t0;
      bars.current.forEach((el, i) => {
        if (!el) return;
        const v = a ? data[i + 2] / 255 : 0.18 + 0.82 * Math.abs(Math.sin(t / (170 + i * 9) + i * 1.7)) * Math.abs(Math.sin(t / 820 + i * 0.4));
        el.style.transform = `scaleY(${Math.max(0.08, v).toFixed(3)})`;
      });
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      dead = true;
      clearInterval(tick);
      cancelAnimationFrame(raf);
      if (stream.current) clearInterval(stream.current);
      rec.current?.abort();
      media?.getTracks().forEach((t) => t.stop());
      ctx?.close().catch(() => {});
    };
  }, []);

  /** Speak the sample for him: the words stream in as if dictated. */
  const sample = () => {
    if (sampling) return;
    sampled.current = true;
    rec.current?.abort();
    const words = VOICE_SAMPLES[0].text.split(" ");
    let i = 0;
    setError("");
    setText("");
    setSampling(true);
    stream.current = setInterval(() => {
      i += 1;
      setText(words.slice(0, i).join(" "));
      if (i < words.length) return;
      if (stream.current) clearInterval(stream.current);
      stream.current = null;
      setSampling(false);
    }, 70);
  };

  const stop = () => {
    const body = sampled.current ? VOICE_SAMPLES[0].text : text.trim();
    if (!body) return setError("Nothing recorded yet. Talk through the yard, or run the sample.");
    const problem = onBuild(body);
    if (problem) setError(problem);
  };

  return (
    <div className="absolute inset-0 z-40 flex items-end" role="dialog" aria-modal="true" aria-label="Voice-to-Quote recorder">
      <motion.button type="button" aria-label="Cancel recording" className="absolute inset-0 cursor-default bg-rail-deep/55" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
      <motion.div className="relative w-full rounded-t-[18px] bg-rail px-5 pb-[calc(20px+env(safe-area-inset-bottom))] pt-4 text-white" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%", transition: { duration: 0.18 } }} transition={{ duration: 0.28, ease: EASE }} data-testid="voice-sheet">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-[13px] font-semibold" role="status" data-testid="voice-status">
            <span className="relative grid size-2.5 place-items-center"><span className="absolute size-2.5 animate-ping rounded-full bg-[#FF6B5E]/70" /><span className="size-2 rounded-full bg-[#FF6B5E]" /></span>
            {sampling ? "Playing sample walkthrough" : mic === "off" ? "Mic unavailable here · run the sample or type" : mic === "on" ? "Recording · listening" : "Recording"}
          </p>
          <button type="button" onClick={onClose} aria-label="Close recorder" className="-mr-2 grid size-10 place-items-center rounded-lg text-sage hover:bg-white/10 hover:text-white"><X className="size-5" /></button>
        </div>

        <p className="num mt-2 text-center text-[44px] font-semibold leading-none tracking-tight" data-testid="voice-timer">{clock(secs)}</p>

        <div className="mt-4 flex h-16 items-center justify-center gap-[3px]" aria-hidden data-testid="voice-waveform">
          {Array.from({ length: BARS }, (_, i) => (
            <span key={i} ref={(el) => { bars.current[i] = el; }} className="h-full w-[5px] origin-center rounded-full bg-lime will-change-transform" style={{ transform: "scaleY(0.08)", opacity: 0.55 + 0.45 * Math.abs(Math.sin(i * 0.9)) }} />
          ))}
        </div>

        <textarea aria-label="Transcript" data-testid="voice-transcript" value={text} onChange={(e) => { sampled.current = false; setText(e.target.value); }} rows={3} placeholder="“Sixty-foot leaning pine near the back fence, tight 36-inch gate, haul all brush…”" className="mt-4 w-full resize-none rounded-xl bg-white/[0.07] px-3.5 py-3 text-[15px] leading-snug text-white ring-1 ring-inset ring-white/10 placeholder:text-sage/70 focus:outline-none focus:ring-2 focus:ring-lime/70" />
        <p className="mt-2 min-h-4 text-xs font-medium text-gold" role="alert">{error}</p>

        <button type="button" onClick={stop} disabled={sampling} data-testid="voice-stop" className="mt-1 flex h-14 w-full items-center justify-center gap-2.5 rounded-xl bg-lime text-[16px] font-semibold text-rail transition duration-150 hover:brightness-95 active:scale-[0.99] disabled:opacity-60">
          <Square className="size-4 fill-current" />Stop &amp; Build Quote
        </button>
        <button type="button" onClick={sample} disabled={sampling} data-testid="voice-sample" className="mt-2.5 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[14px] font-semibold text-white ring-1 ring-inset ring-white/20 transition duration-150 hover:bg-white/[0.06] disabled:opacity-60">
          <Play className="size-4" />Run Sample Walkthrough
        </button>
      </motion.div>
    </div>
  );
}

// ── Photo markup ─────────────────────────────────────────────

function MarkupSheet({ src, marks, setMarks, next, onClose }: { src: string; marks: Mark[]; setMarks: (up: (ms: Mark[]) => Mark[]) => void; next: () => number; onClose: () => void }) {
  const drop = (e: React.MouseEvent<HTMLDivElement>) => {
    if (marks.length >= 8) return;
    const box = e.currentTarget.getBoundingClientRect();
    const clamp = (n: number) => Math.round(Math.min(92, Math.max(8, n)) * 10) / 10;
    const at = { x: clamp(((e.clientX - box.left) / box.width) * 100), y: clamp(((e.clientY - box.top) / box.height) * 100) };
    setMarks((ms) => [...ms, { id: next(), ...at, label: "" }]);
  };
  const photo = sitePhotoOf(src, marks);
  return (
    <motion.div className="thin-scroll absolute inset-0 z-40 flex flex-col overflow-y-auto bg-white" role="dialog" aria-modal="true" aria-label="Circle the trees" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.24, ease: EASE }} data-testid="markup-sheet">
      <div className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-3 border-b border-line bg-white px-4 pb-3 pt-[calc(12px+env(safe-area-inset-top))]">
        <div className="min-w-0 leading-tight">
          <h2 className="text-[17px] font-semibold tracking-tight">Circle the trees</h2>
          <p className="text-xs text-muted">Tap the photo to drop a numbered circle.</p>
        </div>
        <button type="button" onClick={onClose} data-testid="markup-done" className="h-10 shrink-0 rounded-lg bg-rail px-4 text-[14px] font-semibold text-white hover:bg-pine">Done</button>
      </div>
      <div className="px-4 pb-6 pt-4">
        <div onClick={drop} data-testid="markup-photo" className="cursor-crosshair touch-manipulation select-none overflow-hidden rounded-xl">
          <MarkedPhoto photo={photo} big className="aspect-[4/3] w-full" />
        </div>
        <ul className="mt-4 space-y-2">
          {marks.map((k, i) => (
            <li key={k.id} className="flex items-center gap-2" data-testid="markup-row">
              <span className="num grid size-8 shrink-0 place-items-center rounded-full bg-rail text-[13px] font-bold text-lime">{i + 1}</span>
              <input aria-label={`Label for tree ${i + 1}`} data-testid="markup-label" value={k.label} maxLength={32} onChange={(e) => setMarks((ms) => ms.map((x) => (x.id === k.id ? { ...x, label: e.target.value } : x)))} placeholder={i === 0 ? "Leaning pine" : i === 1 ? "Dead oak limb" : "Short label"} className={cx(INPUT, "!h-11")} />
              <button type="button" aria-label={`Remove circle ${i + 1}`} onClick={() => setMarks((ms) => ms.filter((x) => x.id !== k.id))} className="grid size-10 shrink-0 place-items-center rounded-lg text-faint hover:bg-canvas hover:text-over"><Trash2 className="size-4" /></button>
            </li>
          ))}
          {marks.length === 0 && <li className="rounded-xl bg-canvas px-4 py-5 text-center text-[13px] text-muted ring-1 ring-line">No circles yet. Tap each tree in the photo.</li>}
        </ul>
      </div>
    </motion.div>
  );
}

// ── Present & Sign Here ──────────────────────────────────────

type Pt = [number, number];

/** What the homeowner sees when the phone is turned around: the work, the price, a place to sign. Nothing internal. */
function Present({ customer, rows, photo, offers, won, onApprove, onClose }: { customer: QuoteState["customer"]; rows: Row[]; photo?: SitePhoto; offers: Record<AddonKey, boolean>; won: { jobId: string; when: string } | null; onApprove: (picked: Record<AddonKey, boolean>, signedBy: string) => void; onClose: () => void }) {
  const [picked, setPicked] = useState(offers);
  const [strokes, setStrokes] = useState<Pt[][]>([]);
  const [tapped, setTapped] = useState(false);
  const drawing = useRef(false);
  const points = useRef(0);
  const extras = ADDONS.filter((a) => OFFERS.includes(a.key));
  const total = rows.reduce((s, r) => s + r.price, 0) + extras.reduce((s, a) => s + (picked[a.key] ? a.price : 0), 0);
  const signed = tapped || strokes.some((s) => s.length > 3);

  const at = (e: React.PointerEvent<SVGSVGElement>): Pt => {
    const b = e.currentTarget.getBoundingClientRect();
    return [Math.round(e.clientX - b.left), Math.round(e.clientY - b.top)];
  };
  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    drawing.current = true;
    points.current = 1;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = at(e);
    setStrokes((s) => [...s, [p]]);
  };
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drawing.current) return;
    points.current += 1;
    const p = at(e);
    setStrokes((s) => s.map((st, i) => (i === s.length - 1 ? [...st, p] : st)));
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    // A plain tap signs with their name; a drawn line is their own signature.
    if (points.current > 3) return;
    setTapped(true);
    setStrokes((s) => s.slice(0, -1));
  };

  return (
    <motion.div className="thin-scroll absolute inset-0 z-50 flex flex-col overflow-y-auto bg-canvas" role="dialog" aria-modal="true" aria-label="Proposal for the homeowner" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.24, ease: EASE }} data-testid="present-screen">
      <div className="flex shrink-0 items-center justify-between gap-3 bg-rail px-4 pb-3 pt-[calc(12px+env(safe-area-inset-top))] text-white">
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[15px] font-semibold">{COMPANY.name}</p>
          <p className="truncate text-xs text-sage">{COMPANY.town} · Licensed &amp; insured</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close presentation" data-testid="present-close" className="grid size-10 shrink-0 place-items-center rounded-lg text-sage hover:bg-white/10 hover:text-white"><X className="size-5" /></button>
      </div>

      {won ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 pb-10 text-center" data-testid="present-won">
          <span className="grid size-16 place-items-center rounded-full bg-tint text-forest"><Check className="size-8" strokeWidth={3} /></span>
          <h2 className="mt-4 text-2xl font-semibold tracking-tight">Thank you, {customer.first}.</h2>
          <p className="num mt-2 text-[15px] leading-relaxed text-muted">You&apos;re approved for {usd(total)}. Your crew is penciled in for <span className="font-semibold text-ink">{won.when}</span>, and a copy is on its way to your phone.</p>
          <button type="button" onClick={onClose} data-testid="present-done" className="mt-6 h-12 rounded-xl bg-white px-6 text-[15px] font-semibold text-ink ring-1 ring-inset ring-line-strong hover:bg-canvas">Hand back to {SALES.name}</button>
        </div>
      ) : (
        <div className="px-4 pb-8 pt-5">
          <p className={EYEBROW}>Proposal for</p>
          <h2 className="mt-1 text-[22px] font-semibold leading-tight tracking-tight">{customer.name}</h2>
          <p className="num mt-0.5 text-[13px] text-muted">{customer.address}</p>

          {photo && (
            <div className="mt-4" data-testid="present-photo">
              <MarkedPhoto photo={photo} big className="aspect-[4/3] w-full rounded-xl" />
              <MarkLegend photo={photo} className="mt-2.5" />
            </div>
          )}

          <div className={cx(CARD, "mt-4")}>
            <ul className="divide-y divide-line" data-testid="present-lines">
              {rows.map((r) => (
                <li key={r.id} className="flex items-start justify-between gap-3 px-4 py-3"><span className="min-w-0 text-[15px] font-medium leading-snug">{r.desc}</span><span className="num shrink-0 text-[15px] font-semibold">{usd(r.price)}</span></li>
              ))}
            </ul>
          </div>

          <p className="mt-5 text-[13px] font-semibold">Add while we&apos;re here</p>
          <div className={cx(CARD, "mt-2")}>
            <ul className="divide-y divide-line">
              {extras.map((a) => {
                const on = picked[a.key];
                return (
                  <li key={a.key}>
                    <button type="button" role="switch" aria-checked={on} data-present-offer={a.key} onClick={() => setPicked((o) => ({ ...o, [a.key]: !o[a.key] }))} className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left">
                      <span className={cx("grid size-7 shrink-0 place-items-center rounded-md ring-[1.5px]", on ? "bg-forest text-white ring-forest" : "ring-line-strong")}>{on && <Check className="size-4" strokeWidth={3.25} />}</span>
                      <span className="min-w-0 flex-1 leading-tight"><span className="block text-[15px] font-semibold">{OFFER_LABEL[a.key]}</span><span className="mt-0.5 block text-xs text-muted">{a.hint}</span></span>
                      <span className="num shrink-0 text-[15px] font-semibold">+{usd(a.price)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-5 flex items-end justify-between gap-3 px-1">
            <p className="text-[15px] font-semibold">Your total</p>
            <p className="num text-[32px] font-semibold leading-none tracking-tight" data-testid="present-total">{usd(total)}</p>
          </div>

          <div className="mt-5 flex items-baseline justify-between gap-3">
            <p className="text-[13px] font-semibold">Sign with your finger</p>
            {signed && <button type="button" onClick={() => { setStrokes([]); setTapped(false); }} className="text-xs font-semibold text-muted underline underline-offset-4">Clear</button>}
          </div>
          <div className="relative mt-2 h-28 overflow-hidden rounded-xl bg-white ring-1 ring-inset ring-line-strong">
            <svg className="absolute inset-0 size-full touch-none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="img" aria-label="Signature. Tap or draw to sign." data-testid="present-signature">
              {strokes.map((s, i) => <polyline key={i} points={s.map((p) => p.join(",")).join(" ")} fill="none" stroke="#0C2B1E" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />)}
            </svg>
            {tapped && <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 truncate px-4 text-center font-serif text-[28px] italic text-rail" data-testid="present-signed-name">{customer.name}</p>}
            {!signed && <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[13px] text-faint">Tap or sign here</p>}
            <span className="pointer-events-none absolute inset-x-4 bottom-5 border-b border-dashed border-line-strong" />
          </div>

          <button type="button" disabled={!signed} onClick={() => onApprove(picked, customer.name)} data-testid="present-approve" className={cx(PRIMARY, "mt-4 !h-16 !text-[16px]")}>
            <DrawnCheck className="!bg-white/15 !text-white" />Approve · {usd(total)}
          </button>
          <p className="mt-3 text-center text-xs leading-relaxed text-muted">No payment today. We&apos;ll text your copy and confirm the day.</p>
        </div>
      )}
    </motion.div>
  );
}
