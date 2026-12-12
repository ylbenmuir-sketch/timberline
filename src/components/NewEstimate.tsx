"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, Camera, Check, CloudCheck, Eye, GripVertical, ImagePlus, Lock, Maximize2, MapPin, Mic, MousePointer2, Pencil, Plus, Send, Trash2, Trees, Type, Undo2, X } from "lucide-react";
import { COMPANY, HAZARD_PRESETS, OVERHEAD_RATE, PIN_ACTION, PIN_WOOD, PROPERTIES, TODAY, hrs, mkCustomer, pct, pct0, sitePhoto, usd, type HazardTag, type Lead, type LineItem, type PinAction, type PinWood, type YardPin } from "@/lib/data";
import { DUMP_FEE, calcQuote, type QuoteState } from "@/lib/quote";
import { FINANCE_MIN, FINANCE_MONTHS, monthlyPayment } from "@/lib/hub";
import { useStore } from "@/lib/store";
import { parseWalkthrough, spotOnPlan } from "@/lib/voice";
import { historyFor } from "@/lib/insights";
import { AddressAutocomplete, PhoneInput } from "./inputs";
import { VoiceBar } from "./VoiceBar";
import { PinBadge, PinInstruction, YardPlan } from "./YardPlan";
import { Btn, CARD, Callout, EASE, Pill, SPRING_SOFT, Scrim, Tabs, cx } from "./ui";

// ── Catalog ──────────────────────────────────────────────────

interface Row {
  id: number;
  desc: string;
  /** Kept as typed so a half-entered "2." survives a keystroke. */
  hours: string;
  price: string;
  /** Hauled material pays a dump fee. */
  dump?: boolean;
  /** Stump work puts the grinder on the job. */
  grinder?: boolean;
}
type Preset = Omit<Row, "id" | "hours" | "price"> & { hours: number; price: number };

export const QUICK_ADD: Preset[] = [
  { desc: "Large Tree Removal", hours: 5, price: 2400 },
  { desc: "Crown Raise / Prune", hours: 2.5, price: 950 },
  { desc: "Deadwood", hours: 1.5, price: 650 },
  { desc: "Crane Assist", hours: 2, price: 1200 },
  { desc: "Brush Haul-Off", hours: 1, price: 350, dump: true },
];

type RiskKey = "gate" | "power" | "rigging" | "crane";
/** Site access and risk: each one moves projected crew hours or adds a hired-in cost. */
const RISKS: { key: RiskKey; label: string; effect: string; short: string; hoursPct?: number; subCost?: number }[] = [
  { key: "gate", label: "Tight Gate", effect: "+25% crew hrs", short: "Tight gate", hoursPct: 0.25 },
  { key: "power", label: "Power Lines", effect: "+15% crew hrs", short: "Power lines", hoursPct: 0.15 },
  { key: "rigging", label: "Over House / Rigging", effect: "+15% crew hrs", short: "Rigging over the house", hoursPct: 0.15 },
  { key: "crane", label: "Crane Sub", effect: "+$1,800 sub cost", short: "Crane sub", subCost: 1800 },
];

/** Each add-on carries its own crew time and direct cost, so the margin lift shown to the owner is real. */
const UPSELLS = [
  { key: "stump", label: "Stump Grinding", price: 450, hint: "8\" below grade, backfilled with chips", hours: 0.5, dump: 0, grinder: true },
  { key: "haul", label: "Wood Hauling", price: 350, hint: "Every log off the property", hours: 0.5, dump: 90, grinder: false },
  { key: "beds", label: "Bed Cleanup", price: 180, hint: "Rake and blow out the beds", hours: 0.25, dump: 0, grinder: false },
] as const;
type Upsell = (typeof UPSELLS)[number];
type UpsellKey = Upsell["key"];

// ── Good / Better / Best ─────────────────────────────────────

type Mode = "standard" | "tiers";
type TierKey = "good" | "better" | "best";
interface Tier {
  key: TierKey;
  grade: string;
  name: string;
  scope: string;
  hours: string;
  price: string;
  dump?: boolean;
  grinder?: boolean;
  /** Add-ons this option already covers, so the proposal does not offer them twice. */
  includes: UpsellKey[];
}

const half = (n: number) => Math.round(n * 2) / 2;
const to50 = (n: number) => Math.round(n / 50) * 50;

/** Three options scaled from the job as it is priced now: a prune, the full removal, and the works. */
function tiersFrom(rows: Row[]): Tier[] {
  const top = [...rows].sort((a, b) => num(b.price) - num(a.price))[0];
  const p = top ? num(top.price) || 2400 : 2400;
  const h = top ? num(top.hours) || 5 : 5;
  return [
    { key: "good", grade: "Good", name: "Prune & Clear", scope: "Crown raise + remove deadwood over roof", hours: String(Math.max(1.5, half(h * 0.5))), price: String(to50(p * 0.5)), includes: [] },
    { key: "better", grade: "Better", name: "Full Removal", scope: "Full tree removal to grade, brush chipped", hours: String(h), price: String(p), includes: [] },
    { key: "best", grade: "Best", name: "Remove, Grind & Haul", scope: "Full removal + stump grinding 8\" below grade + full wood/brush haul-off", hours: String(h + 1.5), price: String(p + 1050), dump: true, grinder: true, includes: ["stump", "haul"] },
  ];
}

// ── Yard pins ────────────────────────────────────────────────

interface DraftPin {
  id: number;
  x: number;
  y: number;
  label: string;
  action: PinAction;
  wood: PinWood;
  /** `r<row id>` for a line item, `t-<tier>` for one option, `t-all` for every option, or not linked. */
  link: string | null;
}

let pinSeq = 0;
const ALL_TIERS = "t-all";

/** The trees a lead already told us about. Angela Whitmire's yard opens with the Hackberry and a tree to protect. */
function leadPins(lead: Lead | undefined, link: string | null): DraftPin[] {
  if (!lead) return [];
  const v = lead.pin.voice;
  const height = /(\d+)\s?ft/.exec(lead.pin.species)?.[1];
  const tree = lead.pin.species.split(" · ")[0];
  const first: DraftPin = {
    id: ++pinSeq,
    x: lead.pin.x,
    y: lead.pin.y,
    label: height ? `${height}ft ${tree}` : lead.pin.title,
    action: /prune|deadwood|clearance/i.test(v?.desc ?? "") ? "prune" : "remove",
    wood: v?.addons?.includes("haul") ? "haul" : "leave",
    link,
  };
  if (lead.id !== "lead-1") return [first];
  return [first, { id: ++pinSeq, x: 214, y: 128, label: "Backyard Maple", action: "keep", wood: "leave", link: null }];
}

/** The scope a lead already described, priced at what the office estimated for it. */
function leadPreset(lead: Lead): Preset[] {
  const v = lead.pin.voice;
  if (!v) return [{ desc: lead.pin.title, hours: 4, price: lead.estValue }];
  const rest = lead.estValue - v.price;
  if (v.addons?.includes("haul")) return [{ desc: v.desc, hours: v.hours, price: v.price }, { desc: "Haul all wood", hours: 1.5, price: rest, dump: true }];
  if (v.addons?.includes("stump")) return [{ desc: v.desc, hours: v.hours, price: v.price }, { desc: "Grind stumps", hours: 1, price: rest, grinder: true }];
  return [{ desc: v.desc, hours: v.hours, price: lead.estValue }];
}

let rowSeq = 0;
/** Presets become editable rows with a stable key. */
const toRows = (ps: Preset[]): Row[] => ps.map((p) => ({ ...p, id: ++rowSeq, hours: String(p.hours), price: String(p.price) }));

const num = (s: string) => {
  const n = Number(s.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

const HEALTHY = 0.2;
const THIN = 0.12;
const TONES = {
  green: { text: "text-mint", label: "Healthy" },
  amber: { text: "text-gold", label: "Thin" },
  red: { text: "text-[#FF9C8F]", label: "Underpriced" },
} as const;

// ── Photo annotations ────────────────────────────────────────

type Tool = "select" | "pin" | "draw" | "text";
/** Positions are percentages of the photo, so marks hold their place at any size. */
type Mark =
  | { id: number; kind: "pin"; x: number; y: number; label: string }
  | { id: number; kind: "text"; x: number; y: number; label: string }
  | { id: number; kind: "stroke"; pts: [number, number][] };

let markSeq = 0;
/** A lead's photo opens with its tree already called out. */
const leadMarks = (lead: Lead | undefined): Mark[] => (lead ? [{ id: ++markSeq, kind: "pin", x: 37, y: 41, label: /limb|storm|split|damag/i.test(`${lead.pin.title} ${lead.pin.note}`) ? "Damaged limb" : lead.pin.title }] : []);

const TOOLS: { key: Tool; label: string; icon: typeof Mic }[] = [
  { key: "select", label: "Select and move", icon: MousePointer2 },
  { key: "pin", label: "Drop a numbered pin", icon: MapPin },
  { key: "draw", label: "Draw on the photo", icon: Pencil },
  { key: "text", label: "Add a text note", icon: Type },
];

const FIELD = "h-9 w-full rounded-lg bg-white px-2.5 text-[13px] text-ink outline-none ring-1 ring-line-strong transition placeholder:text-faint focus:ring-2 focus:ring-emerald/40";
const CHOICE = (on: boolean) => (on ? "bg-tint text-emerald ring-emerald/40" : "bg-white text-ink ring-line-strong hover:bg-canvas");

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex items-baseline gap-2.5">
        <p className="whitespace-nowrap text-xs font-semibold text-ink">{title}</p>
        {hint && <span className="truncate text-xs text-faint">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

// ── Builder ──────────────────────────────────────────────────

export function NewEstimate({ onClose }: { onClose: () => void }) {
  const { sendQuote, toast, estimateSeed, quotedLeadIds, rules, leads, quotes } = useStore();

  // Opened from the lead inbox it starts on that lead; from a client it starts on that client; otherwise on the newest open lead.
  const firstLead = estimateSeed?.leadId ? leads.find((l) => l.id === estimateSeed.leadId) : estimateSeed ? undefined : leads.find((l) => !quotedLeadIds.includes(l.id));
  const [pick, setPick] = useState<string>(firstLead?.id ?? "new");
  const [client, setClient] = useState({ name: estimateSeed?.client ?? "", address: estimateSeed?.address ?? "", phone: estimateSeed?.phone ?? "" });
  const [rows, setRows] = useState<Row[]>(() => toRows(firstLead ? leadPreset(firstLead) : estimateSeed?.line ? [estimateSeed.line] : [QUICK_ADD[0]]));
  const [mode, setModeRaw] = useState<Mode>("standard");
  const [tiers, setTiers] = useState<Tier[]>(() => tiersFrom(rows));
  /** The option the homeowner has tapped on the proposal. The margin bar follows it. */
  const [tierPick, setTierPick] = useState<TierKey>("better");
  const [tab, setTab] = useState<"photo" | "yard">("photo");
  const [pins, setPins] = useState<DraftPin[]>(() => leadPins(firstLead, rows[0] ? `r${rows[0].id}` : null));
  const [selPin, setSelPin] = useState<number | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [risks, setRisks] = useState<RiskKey[]>([]);
  const [offered, setOffered] = useState<UpsellKey[]>(["stump", "beds"]);
  const [ticked, setTicked] = useState<UpsellKey[]>([]);
  const [preview, setPreview] = useState(false);
  const [marks, setMarks] = useState<Mark[]>(() => leadMarks(firstLead));
  const [tool, setTool] = useState<Tool>("select");
  const [editMark, setEditMark] = useState<number | null>(null);
  const [upload, setUpload] = useState<string | null>(null);
  const [notes, setNotes] = useState(firstLead?.request ?? "");
  const [editNotes, setEditNotes] = useState(false);
  const [book, setBook] = useState(false);
  const [zoom, setZoom] = useState(false);
  const photoRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const drag = useRef<{ id: number; moved: boolean } | null>(null);
  const drawing = useRef<number | null>(null);
  const [tried, setTried] = useState(false);
  /** Dollars already added from pricing nudges, so the margin being held stays the one the job started with. */
  const [bumped, setBumped] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (zoom) setZoom(false);
      else if (preview) setPreview(false);
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, preview, zoom]);

  const lead = leads.find((l) => l.id === pick);
  const name = lead ? lead.customer.name : client.name.trim();
  const address = lead ? lead.customer.address : client.address.trim();
  const phone = client.phone.trim() || "No phone on file";
  const first = name.split(/\s+/)[0] || "there";

  const property = PROPERTIES[lead?.propertyId ?? "p2"];
  const tiered = mode === "tiers";
  const tier = tiers.find((t) => t.key === tierPick) ?? tiers[1];

  const choose = (id: string) => {
    setPick(id);
    const l = leads.find((x) => x.id === id);
    const next = toRows(l ? leadPreset(l) : [QUICK_ADD[0]]);
    setRows(next);
    setTiers(tiersFrom(next));
    setTierPick("better");
    setPins(leadPins(l, tiered ? ALL_TIERS : `r${next[0].id}`));
    setSelPin(null);
    setRisks([]);
    setBumped(0);
    setMarks(leadMarks(l));
    setEditMark(null);
    setUpload(null);
    setNotes(l?.request ?? "");
  };
  const edit = (id: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const editTier = (key: TierKey, patch: Partial<Tier>) => setTiers((ts) => ts.map((t) => (t.key === key ? { ...t, ...patch } : t)));
  const toggle = <T,>(set: React.Dispatch<React.SetStateAction<T[]>>, k: T) => set((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));

  /** Switching pricing mode keeps every pin attached to something that is still on the quote. */
  const setMode = (next: Mode) => {
    if (next === mode) return;
    setModeRaw(next);
    setBumped(0);
    setPins((ps) => ps.map((p) => (p.link === null ? p : { ...p, link: next === "tiers" ? ALL_TIERS : rows[0] ? `r${rows[0].id}` : null })));
  };

  const editPin = (id: number, patch: Partial<DraftPin>) => setPins((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const dropPin = (x: number, y: number) => {
    const id = ++pinSeq;
    setPins((ps) => [...ps, { id, x, y, label: `Tree ${ps.length + 1}`, action: "remove", wood: "haul", link: null }]);
    setSelPin(id);
  };
  /** What a pin is priced under, in the words on the quote. */
  const linkOptions = tiered
    ? [{ value: ALL_TIERS, text: "Every option" }, ...tiers.map((t) => ({ value: `t-${t.key}`, text: `${t.grade}: ${t.name}` }))]
    : rows.map((r) => ({ value: `r${r.id}`, text: r.desc.trim() || "Tree work" }));
  const linkText = (p: DraftPin) => (p.link === ALL_TIERS && tiered ? `${tier.grade}: ${tier.name}` : linkOptions.find((o) => o.value === p.link)?.text);
  const yard: YardPin[] = pins.map((p, i) => ({ n: i + 1, x: p.x, y: p.y, label: p.label.trim() || `Tree ${i + 1}`, action: p.action, wood: p.wood, line: linkText(p) }));
  const planPins = pins.map((p, i) => ({ key: p.id, n: i + 1, x: p.x, y: p.y, label: p.label, action: p.action }));
  const openPin = pins.find((p) => p.id === selPin);

  // One cost model for the whole app: the draft runs through the same calcQuote as every other quote.
  const calc = useMemo(() => {
    interface Priced { desc: string; detail: string; hours: number; price: number; dump?: boolean; grinder?: boolean }
    const picked = tiers.find((t) => t.key === tierPick) ?? tiers[1];
    const asItem = (t: Tier): Priced => ({ desc: t.name.trim() || t.grade, detail: `${t.grade} option · ${t.scope.trim()}`, hours: num(t.hours), price: num(t.price), dump: t.dump, grinder: t.grinder });
    const items: Priced[] = mode === "tiers" ? [asItem(picked)] : rows.map((r) => ({ desc: r.desc.trim() || "Tree work", detail: "", hours: num(r.hours), price: num(r.price), dump: r.dump, grinder: r.grinder }));
    const on = RISKS.filter((r) => risks.includes(r.key));
    const mult = 1 + on.reduce((s, r) => s + (r.hoursPct ?? 0), 0);
    const subCost = on.reduce((s, r) => s + (r.subCost ?? 0), 0);
    const tags: HazardTag[] = [risks.includes("gate") ? HAZARD_PRESETS[0] : null, risks.includes("power") ? HAZARD_PRESETS[2] : null].filter((t): t is HazardTag => !!t);
    const offer = UPSELLS.filter((u) => offered.includes(u.key));
    /** The quote for a set of line items, with or without the site risks, plus any add-ons taken. */
    const draft = (its: Priced[], risky: boolean, extras: readonly Upsell[] = []): Omit<QuoteState, "id"> => {
      const lines: LineItem[] = [
        ...its.map((r, i) => ({ id: `line-${i + 1}`, pinId: null, pinN: null, desc: r.desc, detail: r.detail, price: r.price, hours: r.hours })),
        ...extras.map((u) => ({ id: `addon-${u.key}`, pinId: null, pinN: null, desc: u.label, detail: u.hint, price: u.price, hours: u.hours })),
      ];
      const h = its.reduce((s, r) => s + r.hours, 0) + extras.reduce((s, u) => s + u.hours, 0);
      return {
        customer: lead ? lead.customer : mkCustomer(name, first, address, phone),
        propertyId: lead?.propertyId ?? "p2",
        pins: lead ? [{ ...lead.pin, id: "pin-1", n: 1 }] : [],
        lines,
        addons: { stump: false, haul: false, mulch: false },
        selectedPinId: null,
        leadSource: lead?.source ?? "Phone · front desk",
        leadId: lead?.id,
        siteTags: lead && tags.length === 0 ? undefined : tags,
        build: {
          hours: h * (risky ? mult : 1),
          subCost: risky ? subCost : 0,
          dumpFee: (its.some((r) => r.dump) ? DUMP_FEE : 0) + extras.reduce((s, u) => s + u.dump, 0),
          grinder: its.some((r) => r.grinder) || extras.some((u) => u.grinder),
          risks: on.map((r) => r.label),
          offered: offer.map((u) => ({ label: u.label, price: u.price })),
          tiers: mode === "tiers" ? tiers.map((t) => ({ name: `${t.grade}: ${t.name.trim() || t.grade}`, scope: t.scope.trim(), price: num(t.price), selected: t.key === picked.key })) : undefined,
        },
      };
    };
    const baseHours = items.reduce((s, r) => s + r.hours, 0);
    const hours = baseHours * mult;
    const quote = draft(items, true);
    const m = calcQuote({ ...quote, id: "draft" });
    const clean = calcQuote({ ...draft(items, false), id: "draft" });
    const cost = m.crewCost + m.equipmentCost + m.dumpFee + m.subCost;
    // The job as first priced: no site risks, and without any nudge dollars added since.
    const cleanTotal = clean.total - bumped;
    const cleanMargin = cleanTotal > 0 ? 1 - OVERHEAD_RATE - (clean.crewCost + clean.equipmentCost + clean.dumpFee) / cleanTotal : 0;
    const extraHrs = hours - baseHours;

    // Hold the margin the job had before the site got in the way; never aim below a healthy 20%.
    const hold = on.length > 0 && cleanMargin >= HEALTHY;
    // With no site risk in play, a job priced under what this kind of work has been netting is nudged up to match it.
    const kind = [...items].sort((a, b) => b.price - a.price)[0];
    const hist = m.total > 0 && kind ? historyFor(`${kind.desc} ${kind.detail}`) : null;
    const matchHist = !hold && !!hist && hist.margin > HEALTHY;
    const target = hold ? Math.floor(cleanMargin * 100) / 100 : matchHist ? Math.floor(hist.margin * 1000) / 1000 : HEALTHY;
    const need = m.total > 0 && m.margin < target - 1e-9 ? Math.ceil((cost / (1 - OVERHEAD_RATE - target) - m.total) / 10) * 10 : 0;
    const hourRisks = on.filter((r) => r.hoursPct);
    const cause = [
      extraHrs > 0 ? `${hourRisks.length === 1 ? hourRisks[0].short : "Site risks"} +${extraHrs.toFixed(1)}h` : "",
      subCost ? (extraHrs > 0 ? `${usd(subCost)} crane` : `Crane sub +${usd(subCost)}`) : "",
    ].filter(Boolean).join(" and ");
    const tone: keyof typeof TONES = m.margin >= HEALTHY ? "green" : m.margin >= THIN ? "amber" : "red";
    // The company's own finished jobs of this kind: what they really netted, after overhead.
    const past = !hist ? "" : hist.jobs === 1 ? `Your last ${hist.noun} netted ${pct(hist.margin)} (${usd(hist.perHr)}/hr)` : `Your last ${hist.jobs} ${hist.noun} averaged ${pct(hist.margin)} net (${usd(hist.perHr)}/hr)`;
    /** The coaching line is quoting job history, so it needs the room. */
    const cited = !!hist && m.total > 0 && !(need > 0 && hold) && !(need === 0 && on.length > 0);
    const nudge =
      m.total <= 0 ? "Add a priced line item to see the margin."
      : need > 0 && hold ? `${cause} · add ${usd(need)} to hold ${pct0(target)}`
      : need > 0 && hist && matchHist ? `${past} — add ${usd(need)} to match`
      : need > 0 && hist ? `${past} — add ${usd(need)} to reach ${pct0(HEALTHY)}`
      : need > 0 ? `${TONES[tone].label} at ${pct(m.margin)} · add ${usd(need)} to reach ${pct0(HEALTHY)}`
      : on.length > 0 ? `Site risks priced in · holding ${pct(m.margin)}`
      : hist ? `${past} · this one holds ${pct(m.margin)}`
      : `Holding ${pct(m.margin)} real net after overhead`;

    // Upsell lift: what the add-ons do to the total and the real net, on top of the base quote.
    const shown = offer.filter((u) => mode !== "tiers" || !picked.includes.includes(u.key));
    const taken = shown.filter((u) => ticked.includes(u.key));
    const set = taken.length ? taken : shown;
    const up = set.length && m.total > 0 ? calcQuote({ ...draft(items, true, set), id: "draft" }) : null;
    const lift = up ? { total: up.total, margin: up.margin, profit: up.net - m.net, count: set.length, selected: taken.length > 0 } : null;

    const tierMath = tiers.map((t) => ({ key: t.key, m: calcQuote({ ...draft([asItem(t)], true), id: "draft" }) }));
    return { quote, m, tone, need, nudge, cited, extraHrs, shown, taken, lift, tierMath };
  }, [rows, tiers, tierPick, mode, risks, offered, ticked, lead, name, first, address, phone, bumped]);

  const { m, tone, need, lift } = calc;
  const shownUpsells = calc.shown;
  const homeownerTotal = m.total + calc.taken.reduce((s, u) => s + u.price, 0);

  const applyNudge = () => {
    if (tiered) editTier(tier.key, { price: String(num(tier.price) + need) });
    else {
      const top = [...rows].sort((a, b) => num(b.price) - num(a.price))[0];
      if (!top) return;
      edit(top.id, { price: String(num(top.price) + need) });
    }
    setBumped((b) => b + need);
  };

  /** Build the draft from a yard walkthrough: line items, risk toggles, an upsell offer and a pin. Returns what it did. */
  const applyVoice = (text: string): string | null => {
    const w = parseWalkthrough(text);
    if (!w) return null;
    const added = toRows(w.rows);
    setRows((rs) => [...rs, ...added]);
    if (tiered) setMode("standard");
    setRisks((r) => [...new Set([...r, ...w.risks])]);
    setOffered((o) => [...new Set([...o, ...w.offer])]);
    const at = spotOnPlan(property, w.pin.spot, pins);
    const id = ++pinSeq;
    setPins((ps) => [...ps.map((p) => (tiered && p.link !== null ? { ...p, link: rows[0] ? `r${rows[0].id}` : `r${added[0].id}` } : p)), { id, ...at, label: w.pin.label, action: w.pin.action, wood: w.pin.wood, link: `r${added[0].id}` }]);
    setSelPin(id);
    return [
      `${added.length} ${added.length === 1 ? "line" : "lines"} added`,
      ...w.risks.map((k) => `${RISKS.find((r) => r.key === k)!.label} on`),
      ...w.offer.map((k) => `${UPSELLS.find((u) => u.key === k)!.label} offered`),
      `pin ${pins.length + 1}`,
    ].join(" · ");
  };

  const missing = !name || !address ? "Add the client and property address." : m.total <= 0 ? "Add at least one priced line item." : "";
  const save = () => {
    setTried(true);
    if (missing) return;
    const id = sendQuote({ ...calc.quote, yard: yard.length ? yard : undefined });
    toast(`Quote ${id} sent to ${first} · ${usd(m.total)}`);
    onClose();
  };

  // ── Photo annotation ──

  const at = (e: React.PointerEvent): [number, number] => {
    const box = photoRef.current!.getBoundingClientRect();
    const clamp = (n: number) => Math.round(Math.min(97, Math.max(3, n)) * 10) / 10;
    return [clamp(((e.clientX - box.left) / box.width) * 100), clamp(((e.clientY - box.top) / box.height) * 100)];
  };
  const photoDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.canvas) return;
    const [x, y] = at(e);
    if (tool === "pin" || tool === "text") {
      const id = ++markSeq;
      setMarks((ms) => [...ms, { id, kind: tool, x, y, label: tool === "pin" ? "New callout" : "Note" }]);
      setEditMark(id);
      setTool("select");
    } else if (tool === "draw") {
      const id = ++markSeq;
      drawing.current = id;
      e.currentTarget.setPointerCapture(e.pointerId);
      setMarks((ms) => [...ms, { id, kind: "stroke", pts: [[x, y]] }]);
    } else setEditMark(null);
  };
  const photoMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const id = drawing.current;
    if (id === null) return;
    const pt = at(e);
    setMarks((ms) => ms.map((m) => (m.id === id && m.kind === "stroke" ? { ...m, pts: [...m.pts, pt] } : m)));
  };
  const markDown = (id: number) => (e: React.PointerEvent<HTMLElement>) => {
    e.stopPropagation();
    drag.current = { id, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const markMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.abs(e.movementX) + Math.abs(e.movementY) < 2) return;
    d.moved = true;
    const [x, y] = at(e);
    setMarks((ms) => ms.map((m) => (m.id === d.id && m.kind !== "stroke" ? { ...m, x, y } : m)));
  };
  const markUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d && !d.moved) setEditMark(d.id);
  };
  const relabel = (id: number, label: string) => setMarks((ms) => ms.map((m) => (m.id === id && m.kind !== "stroke" ? { ...m, label } : m)));
  const callouts = marks.filter((m): m is Extract<Mark, { kind: "pin" }> => m.kind === "pin");
  const photo = upload ?? lead?.photoUrl ?? sitePhoto(name, lead?.pin.kind);
  const estNo = Math.max(1047, ...quotes.map((q) => Number(q.id.replace(/\D/g, "")) || 0)) + 1;
  const jobCosts = m.crewCost + m.equipmentCost + m.dumpFee + m.subCost;

  return (
    <div className="fixed inset-0 z-50 flex md:p-4" role="dialog" aria-modal="true" aria-label="New estimate · visual estimate builder">
      <Scrim onClose={onClose} label="Close" />
      <motion.div
        className="relative flex h-full w-full flex-col overflow-hidden bg-canvas shadow-pop ring-1 ring-rail/10 md:rounded-xl"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8, transition: { duration: 0.14 } }}
        transition={SPRING_SOFT}
      >
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line bg-white px-3.5 md:gap-6 md:px-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h2 className="truncate text-[17px] font-semibold tracking-tight text-ink">{name || "New estimate"}</h2>
              <Pill tone="neutral">Draft</Pill>
            </div>
            <p className="num mt-0.5 truncate text-[13px] text-muted">{address || "Add the property address"} · Estimate #{estNo}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <p className="mr-1 text-xs font-medium text-over max-md:absolute max-md:inset-x-0 max-md:top-16 max-md:z-20 max-md:bg-danger-tint max-md:px-4 max-md:py-1.5 max-md:empty:hidden" role="alert">{tried ? missing : ""}</p>
            <span className="mr-2 hidden items-center gap-1.5 whitespace-nowrap text-[13px] text-muted md:inline-flex"><CloudCheck className="size-4 text-emerald" />Draft saved</span>
            <Btn type="button" size="md" aria-label="Preview" aria-expanded={preview} className="max-md:!px-2.5" onClick={() => setPreview((v) => !v)}><Eye className="size-4" /><span className="max-md:hidden">Preview</span></Btn>
            <Btn type="button" variant="primary" size="md" onClick={save}><Send className="size-4" />Send<span className="max-md:hidden"> estimate</span></Btn>
            <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 ml-1 grid size-9 place-items-center rounded-lg text-muted transition hover:bg-pill hover:text-ink"><X className="size-[18px]" /></button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1 gap-3 p-3 max-md:flex-col max-md:overflow-y-auto md:gap-4 md:p-4">
          {/* Left: the site, photographed and marked up */}
          <div className="thin-scroll flex shrink-0 flex-col gap-3 md:min-h-0 md:w-[58%] md:gap-4 md:overflow-y-auto md:pr-0.5">
            <section className={cx(CARD, "shrink-0")} aria-label="Site photos">
              <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 max-md:py-2.5">
                <div className="flex min-w-0 items-baseline gap-2.5">
                  <h3 className="whitespace-nowrap text-[15px] font-semibold tracking-tight">Site photos</h3>
                  <span className="num whitespace-nowrap text-xs text-muted">1 of 1</span>
                </div>
                <div className="flex max-w-full flex-wrap items-center gap-2 md:shrink-0">
                  <Tabs<"photo" | "yard"> label="Site view" value={tab} onChange={setTab} items={[{ key: "photo", label: "Photo" }, { key: "yard", label: `Yard map (${pins.length} ${pins.length === 1 ? "pin" : "pins"})` }]} />
                  <button type="button" aria-expanded={voiceOpen} onClick={() => setVoiceOpen((v) => !v)} className={cx("inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-[13px] font-medium ring-1 transition-colors", CHOICE(voiceOpen))}>
                    <Mic className="size-3.5" />Voice-to-Quote
                  </button>
                  <Btn type="button" onClick={() => fileRef.current?.click()}><ImagePlus className="size-3.5" />Add photo</Btn>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    aria-label="Add a site photo"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setUpload(URL.createObjectURL(f));
                      setTab("photo");
                      e.target.value = "";
                    }}
                  />
                </div>
              </div>
              <AnimatePresence initial={false}>
                {voiceOpen && (
                  <motion.div key="voice" className="overflow-hidden border-t border-line" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE }}>
                    <VoiceBar onApply={applyVoice} onClose={() => setVoiceOpen(false)} />
                  </motion.div>
                )}
              </AnimatePresence>
              <div className={cx("px-4 pb-4", voiceOpen && "pt-4")}>
                {tab === "yard" ? (
                <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,1fr)_268px]">
                  <div>
                    <div className="overflow-hidden rounded-lg border border-line">
                      <YardPlan property={property} pins={planPins} selected={selPin} onSelect={(k) => setSelPin(k as number)} onDrop={dropPin} label={`Site plan, ${address || "new property"}. Click to drop a tree pin.`} />
                    </div>
                    <p className="num mt-2 truncate text-xs text-muted">
                      <span className="font-medium text-ink">Click the plan to drop a tree pin.</span> Pins carry to the proposal and the crew work order.
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink">Tree pins</p>
                    {pins.length === 0 && <p className="mt-2 text-[13px] leading-snug text-muted">No pins yet. Click the plan to mark the first tree.</p>}
                    <ul className="mt-2 space-y-1">
                      {pins.map((p, i) => (
                        <li key={p.id}>
                          <button type="button" aria-pressed={p.id === selPin} onClick={() => setSelPin(p.id === selPin ? null : p.id)} className={cx("flex h-9 w-full items-center gap-2 rounded-md px-2 text-left ring-1 transition-colors", p.id === selPin ? "bg-canvas ring-line-strong" : "ring-transparent hover:bg-canvas")}>
                            <PinBadge n={i + 1} action={p.action} />
                            <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{p.label.trim() || `Tree ${i + 1}`}</span>
                            <span className="shrink-0 text-xs text-muted">{PIN_ACTION[p.action].label}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    {openPin && (
                      <div className="mt-3 space-y-3 border-t border-line pt-3">
                        <label className="block">
                          <span className="mb-1 block text-xs font-medium text-muted">Label / tree</span>
                          <input key={openPin.id} aria-label="Pin label" value={openPin.label} onChange={(e) => editPin(openPin.id, { label: e.target.value })} placeholder="55ft Hackberry" className={FIELD} />
                        </label>
                        <div>
                          <span className="mb-1 block text-xs font-medium text-muted">Action</span>
                          <div className="grid grid-cols-[1fr_1fr_1.35fr] gap-1" role="radiogroup" aria-label="Pin action">
                            {(["remove", "prune", "keep"] as PinAction[]).map((a) => {
                              const on = openPin.action === a;
                              return (
                                <button
                                  key={a}
                                  type="button"
                                  role="radio"
                                  aria-checked={on}
                                  onClick={() => editPin(openPin.id, { action: a, link: a === "keep" ? null : openPin.link })}
                                  className={cx(
                                    "h-8 whitespace-nowrap rounded-md text-xs font-semibold ring-1 transition-colors",
                                    !on && "bg-white text-ink ring-line-strong hover:bg-canvas",
                                    on && a === "remove" && "bg-orange text-white ring-orange",
                                    on && a === "prune" && "bg-emerald text-white ring-emerald",
                                    on && a === "keep" && "bg-danger-tint text-over ring-over",
                                  )}
                                >
                                  {PIN_ACTION[a].label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <div>
                          <span className="mb-1 block text-xs font-medium text-muted">Wood</span>
                          <div className="grid grid-cols-2 gap-1" role="radiogroup" aria-label="Wood handling">
                            {(["haul", "leave"] as PinWood[]).map((wd) => (
                              <button key={wd} type="button" role="radio" aria-checked={openPin.action !== "keep" && openPin.wood === wd} disabled={openPin.action === "keep"} onClick={() => editPin(openPin.id, { wood: wd })} className={cx("h-8 whitespace-nowrap rounded-md text-xs font-semibold ring-1 transition-colors disabled:opacity-40", CHOICE(openPin.action !== "keep" && openPin.wood === wd))}>
                                {PIN_WOOD[wd]}
                              </button>
                            ))}
                          </div>
                        </div>
                        <label className="block">
                          <span className="mb-1 block text-xs font-medium text-muted">Link to line item</span>
                          <select aria-label="Link to line item" value={openPin.link ?? ""} disabled={openPin.action === "keep"} onChange={(e) => editPin(openPin.id, { link: e.target.value || null })} className={cx(FIELD, "truncate pr-7 disabled:opacity-40")}>
                            <option value="">Not linked</option>
                            {linkOptions.map((o) => <option key={o.value} value={o.value}>{o.text}</option>)}
                          </select>
                        </label>
                        <button type="button" onClick={() => { setPins((ps) => ps.filter((p) => p.id !== openPin.id)); setSelPin(null); }} className="inline-flex h-7 items-center gap-1.5 rounded-md px-1.5 text-xs font-medium text-muted transition hover:bg-warm hover:text-over">
                          <Trash2 className="size-3.5" />Remove pin
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                ) : (
                  <div
                    ref={photoRef}
                    data-testid="site-photo"
                    role="img"
                    aria-label={`Site photo${name ? `, ${name}` : ""}. ${callouts.length} ${callouts.length === 1 ? "callout" : "callouts"}.`}
                    onPointerDown={photoDown}
                    onPointerMove={photoMove}
                    onPointerUp={() => { drawing.current = null; }}
                    className={cx("relative aspect-[5/3] w-full touch-none select-none overflow-hidden rounded-lg bg-pill bg-cover bg-center", tool === "select" ? "cursor-default" : "cursor-crosshair")}
                    style={{ backgroundImage: `url(${photo})` }}
                  >
                    <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full">
                      {marks.map((k) => k.kind === "stroke" && <polyline key={k.id} points={k.pts.map((pt) => pt.join(",")).join(" ")} fill="none" stroke="#E07A2E" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
                    </svg>
                    <span className="pointer-events-none absolute left-3 top-3 inline-flex h-6 items-center gap-1.5 rounded-full bg-rail/75 px-2.5 text-xs font-medium text-white backdrop-blur-sm"><Camera className="size-3" />{upload ? "Uploaded photo" : "Client photo"}</span>
                    <button type="button" aria-label="Expand photo" onClick={() => setZoom(true)} className="absolute right-3 top-3 grid size-8 place-items-center rounded-lg bg-white/95 text-ink shadow-card transition hover:bg-white"><Maximize2 className="size-4" /></button>

                    {marks.map((k) => {
                      if (k.kind === "stroke") return null;
                      const n = callouts.findIndex((c) => c.id === k.id) + 1;
                      const editing = editMark === k.id;
                      const flip = k.x > 62;
                      return (
                        <div
                          key={k.id}
                          data-testid={k.kind === "pin" ? "callout" : "photo-note"}
                          onPointerDown={markDown(k.id)}
                          onPointerMove={markMove}
                          onPointerUp={markUp}
                          className={cx("absolute flex -translate-y-1/2 cursor-grab items-center active:cursor-grabbing", flip ? "-translate-x-full flex-row-reverse" : "", k.kind === "pin" && (flip ? "ml-3.5" : "-ml-3.5"))}
                          style={{ left: `${k.x}%`, top: `${k.y}%` }}
                        >
                          {k.kind === "pin" && <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-[#E07A2E] text-[13px] font-bold text-white shadow-lift ring-2 ring-white">{n}</span>}
                          {k.kind === "pin" && <span aria-hidden className="h-0.5 w-5 shrink-0 bg-white shadow-card" />}
                          <span className={cx("num flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md bg-white px-2 text-[13px] font-semibold text-ink shadow-lift", editing && "ring-2 ring-[#E07A2E]")}>
                            {editing ? (
                              <>
                                <input
                                  autoFocus
                                  aria-label={k.kind === "pin" ? `Callout ${n} label` : "Note text"}
                                  value={k.label}
                                  size={Math.max(8, k.label.length)}
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onChange={(e) => relabel(k.id, e.target.value)}
                                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") { e.stopPropagation(); setEditMark(null); } }}
                                  className="h-full min-w-0 bg-transparent font-semibold outline-none"
                                />
                                <button type="button" aria-label="Remove from photo" onPointerDown={(e) => e.stopPropagation()} onClick={() => { setMarks((ms) => ms.filter((x) => x.id !== k.id)); setEditMark(null); }} className="-mr-1 grid size-5 place-items-center rounded text-faint hover:bg-pill hover:text-over"><Trash2 className="size-3" /></button>
                              </>
                            ) : (
                              <span>{k.label.trim() || (k.kind === "pin" ? "Callout" : "Note")}</span>
                            )}
                          </span>
                        </div>
                      );
                    })}

                    <div role="toolbar" aria-label="Annotation tools" onPointerDown={(e) => e.stopPropagation()} className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-xl bg-white p-1 shadow-pop ring-1 ring-rail/10">
                      {TOOLS.map((t) => (
                        <button key={t.key} type="button" aria-label={t.label} title={t.label} aria-pressed={tool === t.key} onClick={() => { setTool(t.key); setEditMark(null); }} className={cx("grid size-8 place-items-center rounded-lg transition-colors", tool === t.key ? "bg-tint text-emerald" : "text-muted hover:bg-pill hover:text-ink")}>
                          <t.icon className="size-4" />
                        </button>
                      ))}
                      <span aria-hidden className="mx-1 h-5 w-px bg-line" />
                      <button type="button" aria-label="Undo last mark" title="Undo" disabled={marks.length === 0} onClick={() => { setMarks((ms) => ms.slice(0, -1)); setEditMark(null); }} className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-pill hover:text-ink disabled:opacity-35"><Undo2 className="size-4" /></button>
                    </div>
                  </div>
                )}
                {tab === "photo" && (
                  <p className="mt-2 truncate text-xs text-muted">
                    {tool === "pin" ? "Click the photo to drop a numbered callout." : tool === "draw" ? "Drag on the photo to draw." : tool === "text" ? "Click the photo to place a note." : "Drag a callout to move it. Click it to rename."}
                  </p>
                )}
              </div>
            </section>

            <section className={cx(CARD, "shrink-0 p-4")} aria-label="Site notes">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-[15px] font-semibold tracking-tight">Site notes</h3>
                <button type="button" aria-expanded={editNotes} onClick={() => setEditNotes((v) => !v)} className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-emerald transition hover:bg-tint"><Pencil className="size-3.5" />{editNotes ? "Done" : "Edit notes"}</button>
              </div>
              {editNotes ? (
                <textarea autoFocus aria-label="Site notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="What you saw on the walk: access, targets, what the homeowner asked for." className="mt-2 block w-full resize-none rounded-lg bg-white px-3 py-2 text-[13px] leading-relaxed text-ink outline-none ring-1 ring-line-strong transition placeholder:text-faint focus:ring-2 focus:ring-emerald/40" />
              ) : (
                <p className={cx("mt-1.5 text-[13px] leading-relaxed", notes.trim() ? "text-ink" : "text-faint")}>{notes.trim() || "No notes yet. Add what you saw on the walk."}</p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Site access and risk">
                {RISKS.map((r) => {
                  const on = risks.includes(r.key);
                  return (
                    <button key={r.key} type="button" aria-pressed={on} aria-label={`${r.label} (${r.effect})`} onClick={() => toggle(setRisks, r.key)} className={cx("num inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-full px-3 text-[13px] ring-1 transition-colors", CHOICE(on))}>
                      {on && <Check className="size-3.5" strokeWidth={3} />}
                      <span className="font-medium">{r.short}</span>
                      <span className={on ? "text-emerald/75" : "text-muted"}>{r.effect}</span>
                      {r.key === "gate" && rules.includes("gate") && <span className="rounded-full bg-pill px-1.5 text-[11px] font-medium text-muted">Rule 1</span>}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-faint">Each tag reprices crew hours or cost in the internal costs card.</p>
            </section>
          </div>

          {/* Right: what it costs and what it earns */}
          <section className={cx(CARD, "thin-scroll min-w-0 max-md:shrink-0 md:min-h-0 md:flex-1 md:overflow-y-auto")} aria-label="Scope and pricing">
            <div className="relative flex h-[52px] items-center justify-between gap-3 px-4">
              <h3 className="text-[15px] font-semibold tracking-tight">Scope &amp; pricing</h3>
              <Btn type="button" aria-expanded={book} onClick={() => setBook((v) => !v)}><BookOpen className="size-3.5" />Price book</Btn>
              {book && (
                <div className="absolute right-4 top-[46px] z-20 w-[300px] overflow-hidden rounded-xl bg-white p-1 shadow-pop ring-1 ring-rail/10" role="menu" aria-label="Price book">
                  {QUICK_ADD.map((q) => (
                    <button
                      key={q.desc}
                      type="button"
                      role="menuitem"
                      onClick={() => { if (tiered) setMode("standard"); setRows((rs) => [...rs, ...toRows([q])]); setBook(false); }}
                      className="num flex h-9 w-full items-center justify-between gap-3 rounded-lg px-2.5 text-left text-[13px] transition-colors hover:bg-canvas"
                    >
                      <span className="flex min-w-0 items-center gap-2"><Plus className="size-3.5 shrink-0 text-emerald" strokeWidth={2.5} /><span className="truncate font-medium">{q.desc}</span></span>
                      <span className="shrink-0 text-muted">{hrs(q.hours)} · {usd(q.price)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="space-y-5 px-4 pb-4">
              <Section title="Client" hint="Pick an open lead or start a new client">
                <div className="flex flex-wrap gap-1.5">
                  {leads.map((l) => {
                    const quoted = quotedLeadIds.includes(l.id);
                    return (
                      <button
                        key={l.id}
                        type="button"
                        disabled={quoted}
                        aria-pressed={pick === l.id}
                        onClick={() => choose(l.id)}
                        title={quoted ? "Already quoted" : l.pin.title}
                        className={cx("h-8 whitespace-nowrap rounded-full px-3 text-[13px] font-medium ring-1 transition-colors disabled:opacity-40", CHOICE(pick === l.id))}
                      >
                        {l.customer.name}
                      </button>
                    );
                  })}
                  <button type="button" aria-pressed={pick === "new"} onClick={() => choose("new")} className={cx("inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full px-3 text-[13px] font-medium ring-1 transition-colors", CHOICE(pick === "new"))}>
                    <Plus className="size-3.5" strokeWidth={2.5} />New client
                  </button>
                </div>
                {lead ? (
                  <p className="num mt-2.5 truncate text-[13px] text-muted">
                    <span className="text-ink">{lead.customer.address}</span> · {lead.customer.phone} · {lead.source} · {lead.received}
                  </p>
                ) : (
                  <div className="mt-2.5 grid grid-cols-[minmax(0,1fr)_132px] gap-2">
                    <input aria-label="Client name" value={client.name} onChange={(e) => setClient((c) => ({ ...c, name: e.target.value }))} placeholder="Homeowner or business name" className={cx(FIELD, tried && !name && "!ring-2 !ring-conflict/60")} />
                    <PhoneInput aria-label="Client phone" value={client.phone} onChange={(v) => setClient((c) => ({ ...c, phone: v }))} className={FIELD} />
                    <div className="col-span-2"><AddressAutocomplete aria-label="Property address" value={client.address} onChange={(v) => setClient((c) => ({ ...c, address: v }))} placeholder="Street address, Maryville" className={cx(FIELD, tried && !address && "!ring-2 !ring-conflict/60")} /></div>
                  </div>
                )}
              </Section>

              <section>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-ink">{tiered ? "Options" : "Line items"}</p>
                  <Tabs<Mode> label="Pricing mode" value={mode} onChange={setMode} items={[{ key: "standard", label: "Standard" }, { key: "tiers", label: "Good / Better / Best" }]} />
                </div>
                {tiered ? (
                  <div className="grid grid-cols-3 gap-2">
                    {tiers.map((t) => {
                      const on = t.key === tier.key;
                      const tm = calc.tierMath.find((x) => x.key === t.key)!.m;
                      return (
                        <div key={t.key} data-tier={t.key} className={cx("min-w-0 rounded-lg border bg-white p-2 transition-colors", on ? "border-emerald" : "border-line")}>
                          <div className="flex h-6 items-center justify-between gap-2">
                            <button type="button" aria-pressed={on} aria-label={`Show ${t.grade} on the margin bar and proposal`} onClick={() => setTierPick(t.key)} className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                              <span className={cx("grid size-3.5 place-items-center rounded-full ring-1", on ? "bg-emerald ring-emerald" : "ring-line-strong")}>{on && <span className="size-1.5 rounded-full bg-white" />}</span>
                              {t.grade}
                            </button>
                            {t.key === "better" && <span className="rounded-full bg-tint px-1.5 py-0.5 text-[10.5px] font-semibold text-emerald">Popular</span>}
                          </div>
                          <input aria-label={`${t.grade} option name`} value={t.name} onChange={(e) => editTier(t.key, { name: e.target.value })} className={cx(FIELD, "mt-2 font-semibold")} />
                          <textarea aria-label={`${t.grade} scope`} value={t.scope} onChange={(e) => editTier(t.key, { scope: e.target.value })} rows={3} className="mt-1.5 block w-full resize-none rounded-md bg-white px-2.5 py-1.5 text-xs leading-snug text-ink outline-none ring-1 ring-line-strong transition focus:ring-2 focus:ring-emerald/40" />
                          <div className="mt-1.5 grid grid-cols-[58px_minmax(0,1fr)] gap-1.5">
                            <label className={cx(FIELD, "flex items-center gap-1 focus-within:ring-2 focus-within:ring-emerald/40")}>
                              <input aria-label={`Crew hours, ${t.grade}`} value={t.hours} onChange={(e) => editTier(t.key, { hours: e.target.value })} inputMode="decimal" className="num h-full w-full min-w-0 bg-transparent text-right outline-none" />
                              <span className="text-faint">h</span>
                            </label>
                            <label className={cx(FIELD, "flex items-center gap-1 focus-within:ring-2 focus-within:ring-emerald/40")}>
                              <span className="text-faint">$</span>
                              <input aria-label={`Price, ${t.grade}`} value={t.price} onChange={(e) => editTier(t.key, { price: e.target.value })} inputMode="decimal" className="num h-full w-full min-w-0 bg-transparent text-right font-medium outline-none" />
                            </label>
                          </div>
                          <p className="num mt-2 flex items-baseline justify-between gap-2 whitespace-nowrap text-xs">
                            <Lock className="size-3 shrink-0 self-center text-faint" aria-label="Owner only" />
                            <span className={cx("font-semibold", tm.margin >= HEALTHY ? "text-leaf" : tm.margin >= THIN ? "text-amber-ink" : "text-over")}>{usd(tm.net)} · {pct0(tm.margin)}</span>
                          </p>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      {rows.map((r) => (
                        <div key={r.id} className="grid grid-cols-[14px_minmax(0,1fr)_68px_92px_24px] items-center gap-1.5">
                          <GripVertical aria-hidden className="size-3.5 text-faint" />
                          <input aria-label="Scope" value={r.desc} onChange={(e) => edit(r.id, { desc: e.target.value })} placeholder="Scope of work" className={FIELD} />
                          <label className={cx(FIELD, "flex items-center gap-1 focus-within:ring-2 focus-within:ring-emerald/40")}>
                            <input aria-label={`Crew hours, ${r.desc}`} value={r.hours} onChange={(e) => edit(r.id, { hours: e.target.value })} inputMode="decimal" className="num h-full w-full min-w-0 bg-transparent text-right outline-none" />
                            <span className="text-faint">h</span>
                          </label>
                          <label className={cx(FIELD, "flex items-center gap-1 focus-within:ring-2 focus-within:ring-emerald/40")}>
                            <span className="text-faint">$</span>
                            <input aria-label={`Price, ${r.desc}`} value={r.price} onChange={(e) => edit(r.id, { price: e.target.value })} inputMode="decimal" className="num h-full w-full min-w-0 bg-transparent text-right font-medium outline-none" />
                          </label>
                          <button type="button" aria-label={`Remove ${r.desc}`} onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))} className="grid size-6 place-items-center rounded-md text-faint transition hover:bg-pill hover:text-ink"><X className="size-3.5" /></button>
                        </div>
                      ))}
                      {rows.length === 0 && <p className="py-1.5 text-[13px] text-muted">No scope yet. Add a line below.</p>}
                    </div>
                    <button type="button" onClick={() => setRows((rs) => [...rs, ...toRows([{ desc: "", hours: 0, price: 0 }]).map((r) => ({ ...r, hours: "", price: "" }))])} className="mt-2 inline-flex h-7 items-center gap-1.5 rounded-md px-1.5 text-[13px] font-medium text-emerald transition hover:bg-tint">
                      <Plus className="size-3.5" strokeWidth={2.5} />Add line item
                    </button>
                  </>
                )}
              </section>

              <Section title="Optional add-ons" hint="Offered on the proposal">
                <div className="flex flex-wrap gap-1.5">
                  {UPSELLS.map((u) => {
                    const on = offered.includes(u.key);
                    return (
                      <button key={u.key} type="button" aria-pressed={on} aria-label={`${u.label} (+${usd(u.price)})`} onClick={() => toggle(setOffered, u.key)} className={cx("num inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-full px-3 text-[13px] ring-1 transition-colors", on ? "bg-tint text-ink ring-emerald/40" : "bg-white text-muted ring-line-strong hover:bg-canvas")}>
                        <span className={cx("grid size-3.5 place-items-center rounded-[4px] ring-1", on ? "bg-emerald text-white ring-emerald" : "ring-line-strong")}>{on && <Check className="size-2.5" strokeWidth={3.5} />}</span>
                        <span className="font-medium">{u.label}</span>
                        <span className={on ? "text-muted" : "text-faint"}>+{usd(u.price)}</span>
                      </button>
                    );
                  })}
                </div>
              </Section>

              <div className="flex items-end justify-between gap-4 border-t border-line pt-4">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-ink">Estimate total{tiered ? ` · ${tier.grade}` : ""}</p>
                  <p className="num mt-0.5 truncate text-xs text-muted">{hrs(Math.round(m.hours * 10) / 10)} crew time{calc.extraHrs > 0 ? ` · +${calc.extraHrs.toFixed(1)}h site risk` : ""}</p>
                </div>
                <p className="num text-[28px] font-semibold leading-none tracking-tight text-ink">{usd(m.total)}</p>
              </div>

              <Callout label="Internal costs, owner only" className="p-4">
                <div role="status" aria-label="Live margin, owner only" data-health={tone}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-sage"><Lock className="size-3.5" />Internal costs</span>
                    <span className="text-[11px] text-white/55">Owner only · never on the proposal</span>
                  </div>
                  <p className="num mt-2.5 flex items-baseline gap-2.5 whitespace-nowrap">
                    <span className="text-[30px] font-semibold leading-none tracking-tight">{usd(m.net)}</span>
                    <span className={cx("text-[15px] font-semibold", m.total > 0 ? TONES[tone].text : "text-white/55")}>{m.total > 0 ? `${pct0(m.margin)} net margin` : "No scope"}</span>
                    <span className="ml-auto text-xs text-white/60">{m.hours > 0 ? usd(m.net / m.hours) : "$0"}/hr net</span>
                  </p>
                  <div aria-hidden className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full">
                    <span className="rounded-full bg-white/35" style={{ flexGrow: Math.max(jobCosts, 1) }} />
                    <span className="rounded-full bg-white/15" style={{ flexGrow: Math.max(m.overhead, 1) }} />
                    <span className="rounded-full bg-mint" style={{ flexGrow: Math.max(m.net, 1) }} />
                  </div>
                  <dl className="num mt-3 grid grid-cols-3 gap-3 text-[13px]" title={`Crew labor ${usd(m.crewCost)} · Iron${m.dumpFee ? " & dump" : ""} ${usd(m.equipmentCost + m.dumpFee)} (${m.equipment.map((e) => e.name).join(", ") || "hand tools"}, hourly rates) · Subs ${usd(m.subCost)} · ${pct0(OVERHEAD_RATE)} overhead ${usd(m.overhead)}`}>
                    <div><dt className="flex items-center gap-1.5 text-xs text-white/60"><span className="size-1.5 rounded-full bg-white/45" />Job costs</dt><dd className="mt-0.5 font-semibold">{usd(jobCosts)}</dd></div>
                    <div><dt className="flex items-center gap-1.5 text-xs text-white/60"><span className="size-1.5 rounded-full bg-white/25" />Overhead</dt><dd className="mt-0.5 font-semibold">{usd(m.overhead)}</dd></div>
                    <div><dt className="flex items-center gap-1.5 text-xs text-white/60"><span className="size-1.5 rounded-full bg-mint" />Net profit</dt><dd className="mt-0.5 font-semibold">{usd(m.net)}</dd></div>
                  </dl>
                  <div className="num mt-3 border-t border-white/12 pt-3 text-[13px]">
                    {lift ? (
                      <p className="truncate" data-testid="upsell-lift" title={`With add-ons: ${usd(lift.total)} · ${pct(lift.margin)} net`}>
                        <span className="font-semibold">With add-ons: {lift.profit >= 0 ? "+" : "−"}{usd(Math.abs(lift.profit))} net</span>
                        <span className="text-white/60"> · {usd(lift.total)} at {pct(lift.margin)}{lift.selected ? ` · ${lift.count} ticked` : ` · if all ${lift.count} taken`}</span>
                      </p>
                    ) : (
                      <p className="text-white/60">No add-ons offered</p>
                    )}
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <p className={cx("min-w-0 leading-snug", need > 0 ? "font-medium text-white" : "text-white/70")} aria-live="polite" data-testid="margin-nudge">{calc.nudge}</p>
                      {need > 0 && <Btn type="button" variant="lime" size="xs" className="shrink-0" onClick={applyNudge}>Apply +{usd(need)}</Btn>}
                    </div>
                  </div>
                </div>
              </Callout>
            </div>
          </section>
        </div>

        {/* What the homeowner receives */}
        <AnimatePresence>
          {preview && (
            <>
              <motion.button key="veil" type="button" aria-label="Close preview" onClick={() => setPreview(false)} className="absolute inset-0 z-30 cursor-default bg-rail/30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
              <motion.aside key="sheet" aria-label="Homeowner proposal preview" className="absolute inset-y-0 right-0 z-40 flex w-full flex-col items-center border-l border-line bg-canvas px-6 pb-5 shadow-pop md:w-[420px]" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0, transition: { duration: 0.14 } }} transition={SPRING_SOFT}>
                <div className="flex h-16 w-full shrink-0 items-center justify-between">
                  <div>
                    <p className="text-[15px] font-semibold tracking-tight">Homeowner proposal preview</p>
                    <p className="text-xs text-muted">Exactly what {first} sees on their phone</p>
                  </div>
                  <button type="button" onClick={() => setPreview(false)} aria-label="Close preview" className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-pill hover:text-ink"><X className="size-4" /></button>
                </div>
                <div className="flex min-h-0 w-[312px] flex-1 flex-col overflow-hidden rounded-[28px] border-[5px] border-ink bg-white">
                  <div className="flex shrink-0 items-center gap-2 bg-rail px-4 py-3 text-white">
                    <span className="grid size-7 shrink-0 place-items-center rounded-md bg-white/10 text-sage"><Trees className="size-3.5" /></span>
                    <div className="min-w-0 leading-tight">
                      <p className="truncate text-[13px] font-semibold">{COMPANY.name}</p>
                      <p className="text-[11px] text-sage">{COMPANY.town}</p>
                    </div>
                  </div>
                  <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 py-3.5">
                    <p className="num text-[11px] font-medium uppercase tracking-[0.07em] text-faint">Proposal · {TODAY.date}</p>
                    <p className="mt-1.5 text-[15px] font-semibold leading-snug tracking-tight">Hi {first}, here&apos;s your tree work proposal.</p>
                    <p className="num mt-1 text-xs text-muted">{address || "Property address"}</p>

                  {yard.length > 0 && (
                    <div data-testid="proposal-pins">
                      <p className="mt-4 text-[11px] font-medium uppercase tracking-[0.07em] text-faint">Your yard</p>
                      <div className="mt-1.5 overflow-hidden rounded-md border border-line">
                        <YardPlan property={property} pins={planPins} compact label="Your property with each tree marked" />
                      </div>
                      <ul className="mt-1.5 space-y-1">
                        {yard.map((p) => (
                          <li key={p.n} className="flex items-start gap-2 text-xs leading-snug">
                            <PinBadge n={p.n} action={p.action} className="mt-px" />
                            <span className="min-w-0">
                              <span className="block font-medium text-ink">{p.label}</span>
                              <PinInstruction action={p.action} wood={p.wood} className="text-[11px]" />
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {tiered ? (
                    <>
                      <p className="mt-4 text-[11px] font-medium uppercase tracking-[0.07em] text-faint">Choose your option</p>
                      <div className="mt-1.5 space-y-1.5" role="radiogroup" aria-label="Choose your option">
                        {tiers.map((t) => {
                          const on = t.key === tier.key;
                          return (
                            <button key={t.key} type="button" role="radio" aria-checked={on} data-testid={`pick-${t.key}`} onClick={() => setTierPick(t.key)} className={cx("block w-full rounded-md px-2.5 py-2 text-left ring-1 transition-colors", on ? "bg-tint ring-emerald" : "ring-line hover:bg-canvas")}>
                              <span className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">
                                  <span className={cx("grid size-3.5 shrink-0 place-items-center rounded-full ring-1", on ? "bg-emerald ring-emerald" : "ring-line-strong")}>{on && <span className="size-1.5 rounded-full bg-white" />}</span>
                                  {t.grade}
                                </span>
                                {t.key === "better" && <span className="rounded-full bg-orange px-1.5 py-px text-[10px] font-semibold text-white">Recommended</span>}
                              </span>
                              <span className="mt-1.5 flex items-baseline justify-between gap-3">
                                <span className="min-w-0 text-[13px] font-semibold leading-snug">{t.name.trim() || t.grade}</span>
                                <span className="num shrink-0 text-[13px] font-semibold">{usd(num(t.price))}</span>
                              </span>
                              <span className="mt-0.5 block text-[11px] leading-snug text-muted">{t.scope}</span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="mt-4 text-[11px] font-medium uppercase tracking-[0.07em] text-faint">Scope of work</p>
                      <ul className="mt-1 divide-y divide-line">
                        {rows.map((r) => (
                          <li key={r.id} className="flex items-baseline justify-between gap-3 py-2 text-[13px]">
                            <span className="min-w-0 leading-snug">{r.desc.trim() || "Tree work"}</span>
                            <span className="num shrink-0 font-medium">{usd(num(r.price))}</span>
                          </li>
                        ))}
                        {rows.length === 0 && <li className="py-2 text-[13px] text-muted">Scope to come.</li>}
                      </ul>
                    </>
                  )}

                  {shownUpsells.length > 0 && (
                    <>
                      <p className="mt-4 text-[11px] font-medium uppercase tracking-[0.07em] text-faint">Optional add-ons</p>
                      <ul className="mt-1.5 space-y-1.5">
                        {shownUpsells.map((u) => {
                          const on = ticked.includes(u.key);
                          return (
                            <li key={u.key}>
                              <label className={cx("flex cursor-pointer items-start gap-2.5 rounded-md px-2.5 py-2 ring-1 transition-colors", on ? "bg-tint ring-emerald/40" : "ring-line hover:bg-canvas")}>
                                <input type="checkbox" checked={on} onChange={() => toggle(setTicked, u.key)} className="mt-0.5 size-3.5 shrink-0 accent-[#146C43]" aria-label={`Add ${u.label} for ${usd(u.price)}`} />
                                <span className="min-w-0 flex-1 leading-tight">
                                  <span className="block text-[13px] font-medium">{u.label}</span>
                                  <span className="mt-0.5 block text-[11px] text-muted">{u.hint}</span>
                                </span>
                                <span className="num shrink-0 text-[13px] font-medium">+{usd(u.price)}</span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </>
                  )}
                  </div>
                  <div className="shrink-0 border-t border-line px-4 pb-4 pt-3">
                    <p className="flex items-baseline justify-between">
                      <span className="text-[13px] text-muted">Your total</span>
                      <span className="num text-xl font-semibold tracking-tight" data-testid="homeowner-total">{usd(homeownerTotal)}</span>
                    </p>
                    {homeownerTotal > FINANCE_MIN && (
                      <p className="num mt-1.5 flex items-center justify-between gap-2 rounded-lg bg-tint px-2.5 py-1.5 text-xs" data-testid="pay-over-time">
                        <span className="font-semibold text-emerald">Pay over time</span>
                        <span className="text-ink">from <span className="font-semibold">{usd(monthlyPayment(homeownerTotal))}/mo</span> · {FINANCE_MONTHS} mos</span>
                      </p>
                    )}
                    <div className="mt-2.5 grid h-10 place-items-center rounded-lg bg-emerald text-[13px] font-semibold text-white" role="img" aria-label="Approve and Sign button, as the homeowner sees it">Approve &amp; sign</div>
                  </div>
                </div>
                <p className="mt-3 text-center text-xs text-faint">No hours, costs or margin leave the office.</p>
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        {zoom && (
          <button type="button" aria-label="Close expanded photo" onClick={() => setZoom(false)} className="absolute inset-0 z-50 grid cursor-zoom-out place-items-center bg-rail/90 p-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt={`Site photo${name ? `, ${name}` : ""}`} className="max-h-full max-w-full rounded-lg object-contain" />
          </button>
        )}
      </motion.div>
    </div>
  );
}
