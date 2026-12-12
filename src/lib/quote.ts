import {
  ADDONS,
  CREWS,
  OVERHEAD_RATE,
  EQUIPMENT,
  HUTCHINS,
  HUTCHINS_LINES,
  HUTCHINS_PINS,
  ironCost,
  PROPERTIES,
  type AddonKey,
  type Customer,
  type EquipId,
  type HazardTag,
  type Health,
  type Lead,
  type LineItem,
  type Pin,
  type QuoteWorkOrder,
  type SitePhoto,
  type YardPin,
  mkCustomer,
} from "./data";

export interface QuoteState {
  id: string;
  customer: Customer;
  propertyId: string;
  pins: Pin[];
  lines: LineItem[];
  addons: Record<AddonKey, boolean>;
  selectedPinId: string | null;
  leadSource?: string;
  leadId?: string;
  /** Set once the quote has gone to the homeowner, e.g. "Sent Dec 10 · viewed 3×". */
  sent?: string;
  convertedJobId?: string;
  /** Homeowner said yes; waiting on a schedule slot. */
  approved?: boolean;
  /** When they said yes, if it was before today, e.g. "Dec 11". */
  approvedOn?: string;
  /** Logged from the desktop New Estimate form (no yard walk yet). */
  created?: string;
  siteTags?: HazardTag[];
  /** Set by the Live-Margin Quote Builder: what the site does to hours and cost, and the upsells on the proposal. */
  build?: QuoteBuild;
  /** Tree pins dropped on the site plan. Shown on the proposal and copied to the work order. */
  yard?: YardPin[];
  /** The estimator's yard photo with numbered tree circles. */
  photo?: SitePhoto;
  /** Crew work order drafted on the yard walk, so nothing is entered twice when the quote is won. */
  workOrder?: QuoteWorkOrder;
}

export interface QuoteBuild {
  /** Crew hours after site-access and risk multipliers. */
  hours: number;
  /** Hired-in cost, e.g. a crane and operator. */
  subCost: number;
  /** Dump fees for hauled wood and brush. */
  dumpFee: number;
  /** A stump line puts the grinder on the job. */
  grinder: boolean;
  risks: string[];
  /** Optional add-ons the homeowner can tick on the proposal. Not part of the quote total until they do. */
  offered: { label: string; price: number }[];
  /** Good / Better / Best options on the proposal, and the one the total is built on. */
  tiers?: { name: string; scope: string; price: number; selected: boolean }[];
}

export const defaultQuote = (): QuoteState => ({
  id: "Q-1047",
  customer: HUTCHINS,
  propertyId: "p1",
  pins: HUTCHINS_PINS.map((p) => ({ ...p })),
  lines: HUTCHINS_LINES.map((l) => ({ ...l })),
  addons: { stump: false, haul: false, mulch: true },
  selectedPinId: "pin-1",
});

export const quoteFromLead = (lead: Lead, n: number): QuoteState => ({
  id: `Q-${1047 + n}`,
  customer: lead.customer,
  propertyId: lead.propertyId,
  pins: [{ ...lead.pin, id: "pin-1", n: 1 }],
  lines: [],
  addons: { stump: false, haul: false, mulch: true },
  selectedPinId: "pin-1",
  leadSource: lead.source,
  leadId: lead.id,
});

const NEW_PIN = {
  title: "Tree #1",
  species: "Not scoped yet",
  note: "New pin. Hit Talk to Quote and describe the work out loud.",
  kind: "generic" as const,
};

const WALK_INS = [
  { customer: mkCustomer("Nora Ellison", "Nora", "58 Tuckaleechee Pike", "865-555-0166"), propertyId: "p1", x: 452, y: 150 },
  { customer: mkCustomer("Hank Boyd", "Hank", "221 Six Mile Rd", "865-555-0120"), propertyId: "p3", x: 330, y: 132 },
  { customer: mkCustomer("Dee Larkin", "Dee", "17 Brick Mill Rd", "865-555-0193"), propertyId: "p2", x: 640, y: 300 },
];

/** A fresh walk-in quote: one unscoped pin, ready for Talk to Quote. */
export const blankQuote = (n: number): QuoteState => {
  const w = WALK_INS[(n - 1) % WALK_INS.length];
  return {
    id: `Q-${1047 + n}`,
    customer: w.customer,
    propertyId: w.propertyId,
    pins: [{ ...NEW_PIN, id: "pin-1", n: 1, x: w.x, y: w.y }],
    lines: [],
    addons: { stump: false, haul: false, mulch: true },
    selectedPinId: "pin-1",
    leadSource: "Walk-in",
  };
};

const line = (n: number, desc: string, detail: string, price: number, hours: number): LineItem => ({
  id: `line-${n}`, pinId: `pin-${n}`, pinN: n, desc, detail, price, hours,
});
const pin = (n: number, x: number, y: number, title: string, species: string, note: string, kind: Pin["kind"]): Pin => ({
  id: `pin-${n}`, n, x, y, title, species, note, kind,
});

/** Quotes already out with homeowners when the demo loads, plus the Hutchins draft. */
export const seedQuotes = (): QuoteState[] => [
  {
    id: "Q-1041",
    customer: mkCustomer("Ray Cobb", "Ray", "450 Wildwood Rd", "865-555-0137"),
    propertyId: "p2",
    pins: [pin(1, 560, 300, "60ft Red Oak", "Northern Red Oak · 30\" DBH", "Over the driveway, dead on the road side. Straight drop into the front lawn.", "oak")],
    lines: [line(1, "Remove 60ft Red Oak over driveway", "Drop into front lawn · chip brush", 2750, 6)],
    addons: { stump: true, haul: false, mulch: true },
    selectedPinId: "pin-1",
    sent: "Sent Dec 8 · signed Dec 11",
    approved: true,
    approvedOn: "Dec 11",
  },
  {
    id: "Q-1042",
    customer: mkCustomer("Marlene Tipton", "Marlene", "38 Mint Rd", "865-555-0171"),
    propertyId: "p1",
    pins: [pin(1, 200, 110, "2 dead Ash", "White Ash · 16\" DBH ×2", "Both EAB kills by the pool fence. Piece out, nothing swings over the pool.", "ash")],
    lines: [line(1, "Remove 2 dead Ash by pool fence", "Piece out · mini skid through 42\" gate", 2150, 5)],
    addons: { stump: false, haul: false, mulch: true },
    selectedPinId: "pin-1",
    sent: "Sent Dec 9 · signed Dec 12",
    approved: true,
    approvedOn: "Dec 12",
  },
  {
    id: "Q-1043",
    customer: mkCustomer("Rosa Delgado", "Rosa", "915 Morganton Rd", "865-555-0158"),
    propertyId: "p3",
    pins: [
      pin(1, 312, 128, "Twin Water Oaks", "Water Oak · 26\" DBH ×2", "Both lean over the back fence. Spider Lift fits the double gate.", "oak"),
      pin(2, 600, 150, "Pecan deadwood", "Pecan · 60ft", "Dead leads over the septic field. Lower by rope, no trucks back here.", "limb"),
    ],
    lines: [
      line(1, "Remove 2 Water Oaks to grade", "Lean over back fence · rig down", 3900, 7),
      line(2, "Deadwood Pecan", "2\" and up · rope down over septic", 650, 1.5),
    ],
    addons: { stump: true, haul: false, mulch: true },
    selectedPinId: "pin-1",
    sent: "Sent Dec 10 · viewed 3×",
  },
  {
    id: "Q-1044",
    customer: mkCustomer("Fairbanks HOA", "Lynn", "1 Fairbanks Commons Dr", "865-555-0102"),
    propertyId: "p2",
    pins: [
      pin(1, 250, 96, "Entrance Elm", "American Elm · 30\" DBH", "Dutch elm, 60% dead. Service drop runs behind it.", "ash"),
      pin(2, 690, 300, "Boulevard Maples (9)", "Red Maple · 25ft", "Raise to 14ft over the drive.", "generic"),
    ],
    lines: [
      line(1, "Remove entrance Elm", "Piece out · watch service drop", 2800, 6),
      line(2, "Crown raise 9 Maples", "14ft clearance over drive", 1600, 5),
    ],
    addons: { stump: false, haul: false, mulch: true },
    selectedPinId: "pin-1",
    sent: "Sent Dec 9 · board votes Dec 16",
  },
  {
    id: "Q-1045",
    customer: mkCustomer("Bill Mercer", "Bill", "33 Top Side Rd", "865-555-0174"),
    propertyId: "p1",
    pins: [pin(1, 180, 96, "Leaning Sweetgum", "Sweetgum · 22\" DBH", "Leans at the neighbor's shed. Everything comes out through the 36\" gate.", "generic")],
    lines: [line(1, "Remove leaning Sweetgum", "Rig down · mini skid through 36\" gate", 1800, 5)],
    addons: { stump: false, haul: true, mulch: false },
    selectedPinId: "pin-1",
    sent: "Sent Dec 11 · not opened",
  },
  {
    id: "Q-1046",
    customer: mkCustomer("Tammy Yoder", "Tammy", "704 Calderwood Hwy", "865-555-0115"),
    propertyId: "p3",
    pins: [pin(1, 420, 120, "3 downed Pines", "Loblolly Pine · storm throw", "All three are on the ground across the back lawn. Buck and chip.", "pine")],
    lines: [line(1, "Storm cleanup, 3 downed Pines", "Buck, chip, rake out", 2750, 4)],
    addons: { stump: false, haul: false, mulch: true },
    selectedPinId: "pin-1",
    sent: "Sent Dec 8 · follow-up due",
  },
  defaultQuote(),
];

/** What a lead would look like as a quote, for projected margin before anyone walks the yard. */
export function projectLead(lead: Lead): QuoteMath {
  const q = quoteFromLead(lead, 0);
  const v = lead.pin.voice;
  if (v) {
    q.lines = [{ id: "l", pinId: "pin-1", pinN: 1, desc: v.desc, detail: v.detail, price: v.price, hours: v.hours }];
    v.addons?.forEach((a) => (q.addons[a] = true));
  }
  return calcQuote(q);
}

export { OVERHEAD_RATE };
export const DUMP_FEE = 220;

export interface QuoteMath {
  subtotal: number;
  addonsTotal: number;
  total: number;
  hours: number;
  crewRate: number;
  crewCost: number;
  equipment: { id: EquipId; name: string; cost: number; why?: string }[];
  equipmentCost: number;
  dumpFee: number;
  /** Hired-in subs (crane and operator). */
  subCost: number;
  overhead: number;
  net: number;
  margin: number;
  health: Health;
}

export function calcQuote(q: QuoteState): QuoteMath {
  const subtotal = q.lines.reduce((s, l) => s + l.price, 0);
  const active = ADDONS.filter((a) => q.addons[a.key]);
  const addonsTotal = active.reduce((s, a) => s + a.price, 0);
  const total = subtotal + addonsTotal;
  const hours = q.build?.hours ?? q.lines.reduce((s, l) => s + l.hours, 0) + active.reduce((s, a) => s + a.hours, 0);
  const crewRate = CREWS.A.rate;
  const crewCost = hours * crewRate;

  const gate = PROPERTIES[q.propertyId].alerts.find((a) => a.key === "gate");
  const ids: EquipId[] = q.lines.length ? ["skid", "chipper"] : [];
  if (q.addons.stump || q.build?.grinder) ids.push("grinder");
  const equipment = ids.map((id) => {
    const e = EQUIPMENT.find((x) => x.id === id)!;
    return { id, name: e.short, cost: ironCost(id, hours), why: id === "skid" && gate ? `${gate.value} gate` : undefined };
  });
  const equipmentCost = equipment.reduce((s, e) => s + e.cost, 0);
  const dumpFee = (q.addons.haul ? DUMP_FEE : 0) + (q.build?.dumpFee ?? 0);
  const subCost = q.build?.subCost ?? 0;
  const overhead = total * OVERHEAD_RATE;
  const net = total - crewCost - equipmentCost - dumpFee - subCost - overhead;
  const margin = total > 0 ? net / total : 0;
  const health: Health = margin >= 0.2 ? "green" : margin >= 0.1 ? "yellow" : "red";
  return { subtotal, addonsTotal, total, hours, crewRate, crewCost, equipment, equipmentCost, dumpFee, subCost, overhead, net, margin, health };
}
