"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, EyeOff, Mic, Plus, Smartphone, Trash2, Trees, X } from "lucide-react";
import { COMPANY, HAZARD_PRESETS, OVERHEAD_RATE, PIN_ACTION, PIN_WOOD, PROPERTIES, TODAY, hrs, mkCustomer, pct, pct0, usd, type HazardTag, type Lead, type LineItem, type PinAction, type PinWood, type YardPin } from "@/lib/data";
import { DUMP_FEE, calcQuote, type QuoteState } from "@/lib/quote";
import { useStore } from "@/lib/store";
import { parseWalkthrough, spotOnPlan } from "@/lib/voice";
import { historyFor } from "@/lib/insights";
import { AddressAutocomplete, PhoneInput } from "./inputs";
import { VoiceBar } from "./VoiceBar";
import { PinBadge, PinInstruction, YardPlan } from "./YardPlan";
import { Btn, EASE, Eyebrow, SPRING_SOFT, Scrim, Tabs, cx } from "./ui";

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

const QUICK_ADD: Preset[] = [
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
  green: { bar: "bg-rail", label: "Healthy" },
  amber: { bar: "bg-[#9A6400]", label: "Thin" },
  red: { bar: "bg-over", label: "Underpriced" },
} as const;

const FIELD = "h-9 w-full rounded-md bg-white px-2.5 text-[13px] text-ink outline-none ring-1 ring-line-strong transition placeholder:text-faint focus:ring-2 focus:ring-forest/45";
const CHOICE = (on: boolean) => (on ? "bg-rail text-white ring-rail" : "bg-white text-ink ring-line-strong hover:bg-canvas");

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex items-baseline gap-2.5">
        <Eyebrow>{title}</Eyebrow>
        {hint && <span className="text-xs text-faint">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

// ── Builder ──────────────────────────────────────────────────

export function NewEstimate({ onClose }: { onClose: () => void }) {
  const { sendQuote, toast, estimateSeed, quotedLeadIds, rules, leads } = useStore();

  // Opened from the lead inbox it starts on that lead; from a client it starts on that client; otherwise on the newest open lead.
  const firstLead = estimateSeed?.leadId ? leads.find((l) => l.id === estimateSeed.leadId) : estimateSeed ? undefined : leads.find((l) => !quotedLeadIds.includes(l.id));
  const [pick, setPick] = useState<string>(firstLead?.id ?? "new");
  const [client, setClient] = useState({ name: estimateSeed?.client ?? "", address: estimateSeed?.address ?? "", phone: estimateSeed?.phone ?? "" });
  const [rows, setRows] = useState<Row[]>(() => toRows(firstLead ? leadPreset(firstLead) : estimateSeed?.line ? [estimateSeed.line] : [QUICK_ADD[0]]));
  const [mode, setModeRaw] = useState<Mode>("standard");
  const [tiers, setTiers] = useState<Tier[]>(() => tiersFrom(rows));
  /** The option the homeowner has tapped on the proposal. The margin bar follows it. */
  const [tierPick, setTierPick] = useState<TierKey>("better");
  const [tab, setTab] = useState<"scope" | "yard">("scope");
  const [pins, setPins] = useState<DraftPin[]>(() => leadPins(firstLead, rows[0] ? `r${rows[0].id}` : null));
  const [selPin, setSelPin] = useState<number | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [risks, setRisks] = useState<RiskKey[]>([]);
  const [offered, setOffered] = useState<UpsellKey[]>(["stump", "beds"]);
  const [ticked, setTicked] = useState<UpsellKey[]>([]);
  const [preview, setPreview] = useState(true);
  const [tried, setTried] = useState(false);
  /** Dollars already added from pricing nudges, so the margin being held stays the one the job started with. */
  const [bumped, setBumped] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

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
    setTab("scope");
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5" role="dialog" aria-modal="true" aria-label="New estimate · live-margin quote builder">
      <Scrim onClose={onClose} label="Close" />
      <motion.div
        className="relative flex h-[min(760px,100%)] max-h-[90vh] w-full max-w-[1180px] flex-col overflow-hidden rounded-[10px] bg-white shadow-pop ring-1 ring-rail/10"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8, transition: { duration: 0.14 } }}
        transition={SPRING_SOFT}
      >
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line px-6">
          <div className="flex items-baseline gap-3">
            <h2 className="text-base font-semibold tracking-tight">New Estimate</h2>
            <span className="text-[13px] text-muted">Live-Margin Quote Builder</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-expanded={voiceOpen}
              onClick={() => setVoiceOpen((v) => !v)}
              className={cx("inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium ring-1 transition-colors", CHOICE(voiceOpen))}
            >
              <Mic className="size-3.5" />Voice-to-Quote
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={preview}
              onClick={() => setPreview((v) => !v)}
              className={cx("inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium ring-1 transition-colors", CHOICE(preview))}
            >
              <Smartphone className="size-3.5" />Homeowner Preview
            </button>
            <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 grid size-8 place-items-center rounded-md text-muted transition hover:bg-warm hover:text-ink"><X className="size-4" /></button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          {/* Left: the builder */}
          <div className="flex min-w-0 flex-1 flex-col">
            <AnimatePresence initial={false}>
              {voiceOpen && (
                <motion.div key="voice" className="shrink-0 overflow-hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE }}>
                  <VoiceBar onApply={applyVoice} onClose={() => setVoiceOpen(false)} />
                </motion.div>
              )}
            </AnimatePresence>
            <div className="flex shrink-0 items-center justify-between gap-3 px-6 pt-4">
              <Tabs<"scope" | "yard"> label="Estimate sections" value={tab} onChange={setTab} items={[{ key: "scope", label: "Scope & Pricing" }, { key: "yard", label: `Yard Pins (${pins.length})` }]} />
              <Tabs<Mode> label="Pricing mode" value={mode} onChange={setMode} items={[{ key: "standard", label: "Standard" }, { key: "tiers", label: "Good / Better / Best" }]} />
            </div>
            {tab === "yard" ? (
              <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-6 pb-6 pt-4">
                <div className="grid grid-cols-[minmax(0,1fr)_268px] items-start gap-4">
                  <div>
                    <div className="overflow-hidden rounded-[10px] border border-line">
                      <YardPlan property={property} pins={planPins} selected={selPin} onSelect={(k) => setSelPin(k as number)} onDrop={dropPin} label={`Site plan, ${address || "new property"}. Click to drop a tree pin.`} />
                    </div>
                    <p className="num mt-2 truncate text-xs text-muted">
                      <span className="font-medium text-ink">Click the plan to drop a tree pin.</span> Pins carry to the proposal and the crew work order.
                    </p>
                  </div>
                  <div className="min-w-0">
                    <Eyebrow>Tree Pins</Eyebrow>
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
                                    on && a === "prune" && "bg-forest text-white ring-forest",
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
              </div>
            ) : (
            <div className="thin-scroll min-h-0 flex-1 space-y-5 overflow-y-auto px-6 pb-6 pt-4">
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
                        className={cx("h-8 whitespace-nowrap rounded-md px-3 text-[13px] font-medium ring-1 transition-colors disabled:opacity-40", CHOICE(pick === l.id))}
                      >
                        {l.customer.name}
                      </button>
                    );
                  })}
                  <button type="button" aria-pressed={pick === "new"} onClick={() => choose("new")} className={cx("inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-md px-3 text-[13px] font-medium ring-1 transition-colors", CHOICE(pick === "new"))}>
                    <Plus className="size-3.5" strokeWidth={2.5} />New client
                  </button>
                </div>
                {lead ? (
                  <p className="num mt-2.5 truncate text-[13px] text-muted">
                    <span className="text-ink">{lead.customer.address}</span> · {lead.customer.phone} · {lead.source} · {lead.received}
                  </p>
                ) : (
                  <div className="mt-2.5 grid grid-cols-[minmax(0,1fr)_140px_minmax(0,1.25fr)] gap-2">
                    <input aria-label="Client name" value={client.name} onChange={(e) => setClient((c) => ({ ...c, name: e.target.value }))} placeholder="Homeowner or business name" className={cx(FIELD, tried && !name && "!ring-2 !ring-conflict/60")} />
                    <PhoneInput aria-label="Client phone" value={client.phone} onChange={(v) => setClient((c) => ({ ...c, phone: v }))} className={FIELD} />
                    <AddressAutocomplete aria-label="Property address" value={client.address} onChange={(v) => setClient((c) => ({ ...c, address: v }))} placeholder="Street address, Maryville" className={cx(FIELD, tried && !address && "!ring-2 !ring-conflict/60")} />
                  </div>
                )}
              </Section>

              {tiered ? (
                <Section title="Good / Better / Best" hint="Three options on one proposal · the margin bar follows the one selected">
                  <div className="grid grid-cols-3 gap-2">
                    {tiers.map((t) => {
                      const on = t.key === tier.key;
                      const tm = calc.tierMath.find((x) => x.key === t.key)!.m;
                      return (
                        <div key={t.key} data-tier={t.key} className={cx("min-w-0 rounded-[10px] border bg-white p-2.5 transition-colors", on ? "border-forest" : "border-line")}>
                          <div className="flex h-6 items-center justify-between gap-2">
                            <button type="button" aria-pressed={on} aria-label={`Show ${t.grade} on the margin bar and proposal`} onClick={() => setTierPick(t.key)} className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink">
                              <span className={cx("grid size-3.5 place-items-center rounded-full ring-1", on ? "bg-forest ring-forest" : "ring-line-strong")}>{on && <span className="size-1.5 rounded-full bg-white" />}</span>
                              {t.grade}
                            </button>
                            {t.key === "better" && <span className="rounded-[3px] bg-orange px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.05em] text-white">Recommended</span>}
                          </div>
                          <input aria-label={`${t.grade} option name`} value={t.name} onChange={(e) => editTier(t.key, { name: e.target.value })} className={cx(FIELD, "mt-2 font-semibold")} />
                          <textarea aria-label={`${t.grade} scope`} value={t.scope} onChange={(e) => editTier(t.key, { scope: e.target.value })} rows={3} className="mt-1.5 block w-full resize-none rounded-md bg-white px-2.5 py-1.5 text-xs leading-snug text-ink outline-none ring-1 ring-line-strong transition focus:ring-2 focus:ring-forest/45" />
                          <div className="mt-1.5 grid grid-cols-[72px_minmax(0,1fr)] gap-1.5">
                            <label className={cx(FIELD, "flex items-center gap-1 focus-within:ring-2 focus-within:ring-forest/45")}>
                              <input aria-label={`Crew hours, ${t.grade}`} value={t.hours} onChange={(e) => editTier(t.key, { hours: e.target.value })} inputMode="decimal" className="num h-full w-full min-w-0 bg-transparent text-right outline-none" />
                              <span className="text-faint">h</span>
                            </label>
                            <label className={cx(FIELD, "flex items-center gap-1 focus-within:ring-2 focus-within:ring-forest/45")}>
                              <span className="text-faint">$</span>
                              <input aria-label={`Price, ${t.grade}`} value={t.price} onChange={(e) => editTier(t.key, { price: e.target.value })} inputMode="decimal" className="num h-full w-full min-w-0 bg-transparent text-right font-medium outline-none" />
                            </label>
                          </div>
                          <p className="num mt-2 flex items-baseline justify-between gap-2 whitespace-nowrap text-xs">
                            <span className="text-faint">Owner only</span>
                            <span className={cx("font-semibold", tm.margin >= HEALTHY ? "text-leaf" : tm.margin >= THIN ? "text-amber-ink" : "text-over")}>{usd(tm.net)} · {pct(tm.margin)} net</span>
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </Section>
              ) : (
              <Section title="Line Items" hint="Hours and price are editable">
                <div className="space-y-1.5">
                  {rows.map((r) => (
                    <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_84px_108px_28px] items-center gap-2">
                      <input aria-label="Scope" value={r.desc} onChange={(e) => edit(r.id, { desc: e.target.value })} placeholder="Scope of work" className={FIELD} />
                      <label className={cx(FIELD, "flex items-center gap-1 focus-within:ring-2 focus-within:ring-forest/45")}>
                        <input aria-label={`Crew hours, ${r.desc}`} value={r.hours} onChange={(e) => edit(r.id, { hours: e.target.value })} inputMode="decimal" className="num h-full w-full min-w-0 bg-transparent text-right outline-none" />
                        <span className="text-faint">h</span>
                      </label>
                      <label className={cx(FIELD, "flex items-center gap-1 focus-within:ring-2 focus-within:ring-forest/45")}>
                        <span className="text-faint">$</span>
                        <input aria-label={`Price, ${r.desc}`} value={r.price} onChange={(e) => edit(r.id, { price: e.target.value })} inputMode="decimal" className="num h-full w-full min-w-0 bg-transparent text-right font-medium outline-none" />
                      </label>
                      <button type="button" aria-label={`Remove ${r.desc}`} onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))} className="grid size-7 place-items-center rounded-md text-faint transition hover:bg-warm hover:text-ink"><X className="size-3.5" /></button>
                    </div>
                  ))}
                  {rows.length === 0 && <p className="py-1.5 text-[13px] text-muted">No scope yet. Add a line below.</p>}
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {QUICK_ADD.map((q) => (
                    <button
                      key={q.desc}
                      type="button"
                      onClick={() => setRows((rs) => [...rs, ...toRows([q])])}
                      className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs font-medium text-muted ring-1 ring-line transition-colors hover:bg-canvas hover:text-ink"
                    >
                      <Plus className="size-3" strokeWidth={2.5} />{q.desc}
                    </button>
                  ))}
                </div>
              </Section>
              )}

              <Section title="Site Access & Risk" hint="One click reprices hours and cost">
                <div className="grid grid-cols-4 gap-2">
                  {RISKS.map((r) => {
                    const on = risks.includes(r.key);
                    return (
                      <button key={r.key} type="button" aria-pressed={on} aria-label={`${r.label} (${r.effect})`} onClick={() => toggle(setRisks, r.key)} className={cx("rounded-md px-3 py-2 text-left ring-1 transition-colors", CHOICE(on))}>
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-[13px] font-semibold leading-tight">{r.label}</span>
                          {r.key === "gate" && rules.includes("gate") && <span className={cx("shrink-0 text-[10.5px] font-medium uppercase tracking-[0.05em]", on ? "text-sage" : "text-faint")}>Rule 1</span>}
                        </span>
                        <span className={cx("num mt-1 block whitespace-nowrap text-xs leading-tight", on ? "text-sage" : "text-muted")}>{r.effect}</span>
                      </button>
                    );
                  })}
                </div>
              </Section>

              <Section title="Optional Homeowner Add-Ons" hint="Offered as upsells on the proposal">
                <div className="flex flex-wrap gap-2">
                  {UPSELLS.map((u) => {
                    const on = offered.includes(u.key);
                    return (
                      <button
                        key={u.key}
                        type="button"
                        aria-pressed={on}
                        aria-label={`${u.label} (+${usd(u.price)})`}
                        onClick={() => toggle(setOffered, u.key)}
                        className={cx("num inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-md px-3 text-[13px] ring-1 transition-colors", on ? "bg-forest/[0.07] text-ink ring-forest/40" : "bg-white text-muted ring-line-strong hover:bg-canvas")}
                      >
                        <span className={cx("grid size-3.5 place-items-center rounded-[3px] ring-1", on ? "bg-forest text-white ring-forest" : "ring-line-strong")}>{on && <Check className="size-2.5" strokeWidth={3.5} />}</span>
                        <span className="font-medium">{u.label}</span>
                        <span className={on ? "text-muted" : "text-faint"}>+{usd(u.price)}</span>
                      </button>
                    );
                  })}
                </div>
              </Section>
            </div>
            )}

            {/* Private live margin bar: two rows, always pinned */}
            <div
              className={cx("shrink-0 px-6 py-2 text-white transition-colors duration-200", TONES[tone].bar)}
              role="status"
              aria-label="Live margin, owner only"
              data-health={tone}
              title={`Crew labor ${usd(m.crewCost)} · Iron${m.dumpFee ? " & dump" : ""} ${usd(m.equipmentCost + m.dumpFee)} (${m.equipment.map((e) => e.name).join(", ") || "hand tools"}, hourly rates) · Subs ${usd(m.subCost)} · ${pct0(OVERHEAD_RATE)} overhead ${usd(m.overhead)}`}
            >
              <div className="num flex h-6 items-center gap-3 whitespace-nowrap">
                <span className="inline-flex shrink-0 items-center gap-1 rounded-[3px] bg-white/15 px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.05em]"><EyeOff className="size-3" />Owner Only{tiered ? ` · ${tier.grade}` : ""}</span>
                <p className="flex min-w-0 flex-1 items-baseline gap-2 truncate text-[13px]">
                  <span className="text-[17px] font-semibold leading-none tracking-tight">{usd(m.total)}</span>
                  <span className="text-white/65">Total</span>
                  <span className="text-white/40">·</span>
                  <span className="font-medium">{hrs(Math.round(m.hours * 10) / 10)}</span>
                  {calc.extraHrs > 0 && <span className="text-white/65">+{calc.extraHrs.toFixed(1)}h risk</span>}
                  <span className="text-white/40">·</span>
                  <span className="font-semibold">{usd(m.net)} · {pct(m.margin)} net</span>
                  <span className="text-white/40">·</span>
                  <span className="font-medium">{m.hours > 0 ? usd(m.net / m.hours) : "$0"}/hr</span>
                </p>
                <span className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.07em]">{m.total > 0 ? TONES[tone].label : "No scope"}</span>
              </div>
              <div className="num mt-1.5 flex h-[25px] items-center justify-between gap-4 whitespace-nowrap border-t border-white/15 pt-1.5 text-[13px]">
                {lift ? (
                  <p className="shrink-0" data-testid="upsell-lift" title={`With add-ons: ${usd(lift.total)} · ${pct(lift.margin)} net`}>
                    <span className="font-semibold">With add-ons: {lift.profit >= 0 ? "+" : "−"}{usd(Math.abs(lift.profit))} net</span>
                    {!(calc.cited && need > 0) && <span className="text-white/65"> · {usd(lift.total)} at {pct(lift.margin)}{calc.cited ? "" : lift.selected ? ` · ${lift.count} ticked` : ` · if all ${lift.count} taken`}</span>}
                  </p>
                ) : (
                  <p className="shrink-0 text-white/65">No add-ons offered</p>
                )}
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className={cx("min-w-0 truncate", need > 0 ? "font-medium" : "text-white/65")} aria-live="polite" title={calc.nudge} data-testid="margin-nudge">{calc.nudge}</span>
                  {need > 0 && (
                    <button type="button" onClick={applyNudge} className="h-[22px] shrink-0 rounded-md bg-white px-2 text-xs font-semibold text-ink transition hover:bg-canvas active:scale-[0.97]">
                      Apply +{usd(need)}
                    </button>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Right: what the homeowner receives */}
          {preview && (
            <aside className="flex w-[380px] shrink-0 flex-col items-center border-l border-line bg-canvas px-6 py-5" aria-label="Homeowner proposal preview">
              <Eyebrow>Homeowner Proposal Preview</Eyebrow>
              <div className="mt-3 flex min-h-0 w-[296px] flex-1 flex-col overflow-hidden rounded-[26px] border-[5px] border-ink bg-white">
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
                            <button key={t.key} type="button" role="radio" aria-checked={on} data-testid={`pick-${t.key}`} onClick={() => setTierPick(t.key)} className={cx("block w-full rounded-md px-2.5 py-2 text-left ring-1 transition-colors", on ? "bg-forest/[0.06] ring-forest" : "ring-line hover:bg-canvas")}>
                              <span className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">
                                  <span className={cx("grid size-3.5 shrink-0 place-items-center rounded-full ring-1", on ? "bg-forest ring-forest" : "ring-line-strong")}>{on && <span className="size-1.5 rounded-full bg-white" />}</span>
                                  {t.grade}
                                </span>
                                {t.key === "better" && <span className="rounded-[3px] bg-orange px-1.5 py-px text-[10px] font-semibold uppercase tracking-[0.05em] text-white">Recommended</span>}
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
                              <label className={cx("flex cursor-pointer items-start gap-2.5 rounded-md px-2.5 py-2 ring-1 transition-colors", on ? "bg-forest/[0.06] ring-forest/40" : "ring-line hover:bg-canvas")}>
                                <input type="checkbox" checked={on} onChange={() => toggle(setTicked, u.key)} className="mt-0.5 size-3.5 shrink-0 accent-[#1f4d35]" aria-label={`Add ${u.label} for ${usd(u.price)}`} />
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
                  <div className="mt-2.5 grid h-10 place-items-center rounded-lg bg-forest text-[13px] font-semibold text-white" role="img" aria-label="Approve and Sign button, as the homeowner sees it">Approve &amp; Sign</div>
                </div>
              </div>
              <p className="mt-3 text-center text-xs text-faint">No hours, costs or margin leave the office.</p>
            </aside>
          )}
        </div>

        <footer className="flex h-[60px] shrink-0 items-center justify-between gap-3 border-t border-line px-6">
          <p className="text-xs font-medium text-over" role="alert">{tried ? missing : ""}</p>
          <div className="flex gap-2">
            <Btn type="button" size="md" onClick={onClose}>Cancel</Btn>
            <Btn type="button" variant="primary" size="md" onClick={save}>Save &amp; Send Quote</Btn>
          </div>
        </footer>
      </motion.div>
    </div>
  );
}
