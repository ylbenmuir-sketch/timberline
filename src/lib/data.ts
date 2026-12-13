// ─────────────────────────────────────────────────────────────
// ArborFleet demo data — Ridgeway Tree & Land, Maryville, TN
// Everything here is mock data. No backend, no API keys.
// ─────────────────────────────────────────────────────────────

export type EquipId = "bucket" | "spider" | "chipper" | "skid" | "grinder";
export type CrewId = "A" | "B";
export type PhotoKind = "oak" | "ash" | "limb" | "pine" | "generic";
export type Health = "green" | "yellow" | "red";
export type AddonKey = "stump" | "haul" | "mulch";

export interface VoiceScript {
  transcript: string;
  desc: string;
  detail: string;
  price: number;
  hours: number;
  addons?: AddonKey[];
  rename?: { title: string; species: string; note: string; kind: PhotoKind };
}

export interface Pin {
  id: string;
  n: number;
  x: number;
  y: number;
  title: string;
  species: string;
  note: string;
  kind: PhotoKind;
  voice?: VoiceScript;
}

export type PinAction = "remove" | "prune" | "keep";
export type PinWood = "haul" | "leave";

/** A numbered tree pin dropped on the site plan in New Estimate. Travels quote → proposal → work order unchanged. */
export interface YardPin {
  n: number;
  /** Position in the 800 × 520 property canvas. */
  x: number;
  y: number;
  label: string;
  action: PinAction;
  wood: PinWood;
  /** The line item this tree is priced under, as written on the quote. */
  line?: string;
}

/** A yard photo the estimator marked up in the driveway: numbered circles, each with a short label. */
export interface SitePhoto {
  /** A site photo path, or a downscaled data URL from the phone camera. */
  src: string;
  marks: { n: number; x: number; y: number; label: string }[];
}

/** What the crew needs to know, captured once on the yard walk and carried to the job when it is won. */
export interface QuoteWorkOrder {
  alerts: string[];
  equipment: EquipId[];
  hours: number;
}

export const PIN_ACTION: Record<PinAction, { label: string; color: string }> = {
  remove: { label: "Remove", color: "#E07A2E" },
  prune: { label: "Prune", color: "#146C43" },
  keep: { label: "Do Not Touch", color: "#B91C1C" },
};
export const PIN_WOOD: Record<PinWood, string> = { haul: "Haul all", leave: "Leave firewood" };

export interface SiteAlert {
  key: "gate" | "power" | "septic" | "drop";
  label: string;
  value: string;
  detail: string;
  level: "danger" | "warn" | "info";
}

/** A short site-access / hazard tag the office reads out on the phone, e.g. `36" Gate`. */
export interface HazardTag {
  key: SiteAlert["key"] | "pool";
  label: string;
  detail: string;
  level: SiteAlert["level"];
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Property {
  id: string;
  street: string;
  house: Rect;
  garage: Rect;
  driveway: string;
  fence: string[];
  gate: { x: number; y: number; label: string };
  power: { x1: number; y1: number; x2: number; y2: number; label: string };
  septic?: { x: number; y: number; rx: number; ry: number };
  drop: { x: number; y: number };
  canopies: { x: number; y: number; r: number }[];
  alerts: SiteAlert[];
}

export interface Customer {
  name: string;
  first: string;
  address: string;
  city: string;
  phone: string;
}

export interface LineItem {
  id: string;
  pinId: string | null;
  pinN: number | null;
  desc: string;
  detail: string;
  price: number;
  hours: number;
  viaVoice?: boolean;
}

export interface JobTask {
  key: "wood" | "stump" | "brush";
  label: string;
  action: string;
}

export interface Job {
  id: string;
  customer: Customer;
  crew: CrewId;
  week: "last" | "current"; // "current" = the Dec 14 – 18 board
  day: number; // 0 = Mon … 4 = Fri
  title: string;
  propertyId: string;
  pins: Pin[];
  scope: { pinN: number | null; text: string; detail: string }[];
  tasks: JobTask[];
  tasksDone: string[];
  equipment: EquipId[];
  price: number;
  hours: number;
  status: "scheduled" | "enroute" | "onsite" | "complete";
  onsiteBaseMin?: number; // minutes already on site when the demo loads
  onsiteAt?: number; // timestamp when the geofence was crossed in-session
  fromQuote?: boolean;
  completedOn?: string;
  actualHrs?: number;
  /** Hazards typed in by the office when there is no mapped property yet. */
  siteTags?: HazardTag[];
  /** Hired-in cost on the job: crane and operator, traffic control. */
  sub?: { label: string; amount: number };
  /** Tree pins carried over from the quote's yard map. */
  yard?: YardPin[];
  /** Dispatched from the Storm Mode queue. */
  storm?: boolean;
  /** Two or three words for tight cells: `Tulip poplar removal`. Falls back to the title. */
  short?: string;
  /** The estimator's marked-up yard photo, carried over from the quote. */
  sitePhoto?: SitePhoto;
  /** Change orders the customer approved while the crew was on site. Already included in `price` and `hours`. */
  addons?: { id: string; text: string; price: number; hours: number }[];
}

// ── Company ──────────────────────────────────────────────────

export const COMPANY = {
  name: "Ridgeway Tree & Land",
  town: "Maryville, TN",
  owner: "Wade Ramsey",
  /** The office line: what a homeowner sees on a text and what a foreman calls for dispatch. */
  phone: "865-555-0100",
  ownerInitials: "WR",
  annualRevenue: 1_400_000,
};

export const CREWS: Record<
  CrewId,
  { id: CrewId; name: string; focus: string; foreman: string; members: string[]; rate: number }
> = {
  A: {
    id: "A",
    name: "Crew A",
    focus: "Removals",
    foreman: "Marcus Bell",
    members: ["Marcus Bell", "Tyler Dunn", "Jesse Ortega", "Cole Whitfield"],
    rate: 148,
  },
  B: {
    id: "B",
    name: "Crew B",
    focus: "Pruning / Cleanup",
    foreman: "Danny Reyes",
    members: ["Danny Reyes", "Luke Pettit", "Sam Hargrove"],
    rate: 112,
  },
};

/** `rate` is the machine's hourly operating cost: fuel, wear, insurance and its share of the note. */
export const EQUIPMENT: { id: EquipId; name: string; short: string; code: string; rate: number }[] = [
  { id: "bucket", name: "60 ft bucket truck", short: "Bucket truck", code: "BT-01", rate: 85 },
  { id: "spider", name: "Spider lift", short: "Spider lift", code: "SL-01", rate: 95 },
  { id: "chipper", name: "18 in. chipper", short: "Chipper", code: "CH-01", rate: 45 },
  { id: "skid", name: "Mini skid steer", short: "Skid steer", code: "SS-01", rate: 55 },
  { id: "grinder", name: "Stump grinder", short: "Stump grinder", code: "SG-01", rate: 65 },
];

/** A machine on a job runs for about this share of the crew's hours on site. */
export const IRON_DUTY = 0.6;
/** The grinder only runs for the stump work, however long the rest of the job takes. */
const GRINDER_HOURS = 1.5;
/** Engine hours a machine puts in on a job of this many crew hours. */
export const ironHours = (id: EquipId, crewHours: number) => (id === "grinder" ? Math.min(crewHours, GRINDER_HOURS) : crewHours * IRON_DUTY);
/** What one machine costs on a job: its hourly rate × the hours it runs. Quotes, work orders and reports all use this. */
export const ironCost = (id: EquipId, crewHours: number) => EQUIPMENT.find((e) => e.id === id)!.rate * ironHours(id, crewHours);

/** A machine pulled off the board for a day. */
export interface IronBlock {
  equip: EquipId;
  day: number;
  reason: string;
}
export const MAINTENANCE_REASONS = ["Hydraulic hose", "Chipper blades", "Annual inspection"];
/** In the shop when the demo loads: the grinder's inspection, on a day nothing needs it. */
export const INITIAL_BLOCKS: IronBlock[] = [{ equip: "grinder", day: 2, reason: "Annual inspection" }];

export const equipName = (id: EquipId) => EQUIPMENT.find((e) => e.id === id)!.short;

export const DAYS = [
  { short: "Mon", date: "Dec 14" },
  { short: "Tue", date: "Dec 15" },
  { short: "Wed", date: "Dec 16" },
  { short: "Thu", date: "Dec 17" },
  { short: "Fri", date: "Dec 18" },
];

// ── Properties (drawn by the Yard Map, 800 × 520 canvas) ─────

export const PROPERTIES: Record<string, Property> = {
  p1: {
    id: "p1",
    street: "Quail Hollow Rd",
    house: { x: 300, y: 250, w: 220, h: 130 },
    garage: { x: 550, y: 200, w: 110, h: 90 },
    driveway: "560,290 650,290 642,470 578,470",
    fence: ["M90,300 L90,40 L720,40 L720,250 L660,250", "M90,300 L300,300", "M520,270 L550,270"],
    gate: { x: 196, y: 300, label: '36" GATE' },
    power: { x1: 748, y1: 12, x2: 748, y2: 462, label: "PRIMARY POWER" },
    septic: { x: 222, y: 158, rx: 72, ry: 40 },
    drop: { x: 610, y: 432 },
    canopies: [
      { x: 452, y: 96, r: 26 },
      { x: 48, y: 410, r: 30 },
      { x: 716, y: 384, r: 22 },
      { x: 40, y: 150, r: 24 },
    ],
    alerts: [
      { key: "gate", label: "Gate Width", value: '36"', detail: "Mini Skid only", level: "danger" },
      { key: "power", label: "Power Lines", value: "Primary", detail: "Along east fence", level: "danger" },
      { key: "septic", label: "Septic", value: "Back left lawn", detail: "No heavy truck", level: "warn" },
      { key: "drop", label: "Drop Zone", value: "Driveway apron", detail: "Chip truck parks here", level: "info" },
    ],
  },
  p2: {
    id: "p2",
    street: "Sevierville Rd",
    house: { x: 140, y: 240, w: 240, h: 120 },
    garage: { x: 500, y: 130, w: 100, h: 90 },
    driveway: "512,220 590,220 584,470 506,470",
    fence: ["M140,262 L60,262 L60,40 L450,40 L450,262 L380,262"],
    gate: { x: 414, y: 262, label: '48" GATE' },
    power: { x1: 20, y1: 20, x2: 780, y2: 20, label: "SERVICE DROP" },
    drop: { x: 546, y: 420 },
    canopies: [
      { x: 690, y: 110, r: 30 },
      { x: 720, y: 330, r: 24 },
      { x: 70, y: 420, r: 26 },
      { x: 250, y: 90, r: 22 },
    ],
    alerts: [
      { key: "gate", label: "Gate Width", value: '48"', detail: "Mini Skid OK · no lift", level: "warn" },
      { key: "power", label: "Power Lines", value: "Service drop", detail: "Along rear lot line", level: "danger" },
      { key: "septic", label: "Septic", value: "None", detail: "City sewer", level: "info" },
      { key: "drop", label: "Drop Zone", value: "By garage", detail: "Long driveway, back in", level: "info" },
    ],
  },
  p3: {
    id: "p3",
    street: "Montvale Station Rd",
    house: { x: 250, y: 210, w: 300, h: 115 },
    garage: { x: 560, y: 225, w: 92, h: 100 },
    driveway: "566,325 646,325 650,470 562,470",
    fence: ["M250,262 L80,262 L80,50 L730,50 L730,262 L652,262"],
    gate: { x: 160, y: 262, label: '60" DOUBLE GATE' },
    power: { x1: 48, y1: 12, x2: 48, y2: 462, label: "PRIMARY POWER" },
    septic: { x: 572, y: 126, rx: 62, ry: 36 },
    drop: { x: 606, y: 428 },
    canopies: [
      { x: 700, y: 400, r: 28 },
      { x: 130, y: 400, r: 22 },
      { x: 400, y: 100, r: 20 },
    ],
    alerts: [
      { key: "gate", label: "Gate Width", value: '60" double', detail: "Spider Lift fits", level: "info" },
      { key: "power", label: "Power Lines", value: "Primary", detail: "Along west side", level: "danger" },
      { key: "septic", label: "Septic", value: "Back right", detail: "Keep trucks off", level: "warn" },
      { key: "drop", label: "Drop Zone", value: "Driveway apron", detail: "Chip truck parks here", level: "info" },
    ],
  },
};

// ── The hero quote: Hutchins residence ───────────────────────

export const HUTCHINS: Customer = {
  name: "Dale & Connie Hutchins",
  first: "Dale",
  address: "412 Quail Hollow Rd",
  city: "Maryville, TN 37803",
  phone: "865-555-0142",
};

export const HUTCHINS_PINS: Pin[] = [
  {
    id: "pin-1",
    n: 1,
    x: 604,
    y: 126,
    title: "70ft Red Oak",
    species: "Northern Red Oak · 34\" DBH",
    note: "Behind garage. Heavy lean toward the roof — rig it down, no free-falling.",
    kind: "oak",
    voice: {
      transcript:
        "Large red oak behind the garage, remove to grade, grind stump, haul all wood, 36-inch gate so mini skid only, estimate 6 crew hours.",
      desc: "Remove 70ft Red Oak to grade",
      detail: "Behind garage · rig down in sections · mini skid only",
      price: 3200,
      hours: 6,
      addons: ["stump", "haul"],
    },
  },
  {
    id: "pin-2",
    n: 2,
    x: 128,
    y: 84,
    title: "Dead Ash",
    species: "White Ash · 18\" DBH · EAB kill",
    note: "Near the west fence. Brittle top — no climbing, piece it out from the ground side.",
    kind: "ash",
  },
  {
    id: "pin-3",
    n: 3,
    x: 338,
    y: 236,
    title: "Maple Limb Over Roof",
    species: "Silver Maple · 9\" limb",
    note: "Limb resting 2ft over the shingles. Remove back to the union, clean cut.",
    kind: "limb",
  },
];

export const HUTCHINS_LINES: LineItem[] = [
  {
    id: "line-ash",
    pinId: "pin-2",
    pinN: 2,
    desc: "Remove Dead Ash",
    detail: "Near west fence · piece out, chip brush",
    price: 1450,
    hours: 3,
  },
  {
    id: "line-limb",
    pinId: "pin-3",
    pinN: 3,
    desc: "Remove Maple limb over roof",
    detail: "Cut back to union · protect shingles",
    price: 650,
    hours: 1.5,
  },
];

// Scripts used when "Talk to Quote" is pressed on a freshly dropped pin.
export const EXTRA_VOICE: VoiceScript[] = [
  {
    transcript:
      "Forty-five foot tulip poplar leaning toward the shed, remove to grade, chip the brush, leave the stump low, estimate 3 crew hours.",
    desc: "Remove 45ft Tulip Poplar to grade",
    detail: "Leaning toward shed · chip brush · low stump",
    price: 1350,
    hours: 3,
    rename: {
      title: "45ft Tulip Poplar",
      species: "Tulip Poplar · 16\" DBH",
      note: "Leaning toward the shed. Notch and drop toward open lawn.",
      kind: "generic",
    },
  },
  {
    transcript:
      "Bradford pear split at the crotch, take the whole thing down, flush cut, haul the brush, estimate one and a half crew hours.",
    desc: "Remove split Bradford Pear",
    detail: "Flush cut · haul brush",
    price: 600,
    hours: 1.5,
    rename: {
      title: "Split Bradford Pear",
      species: "Bradford Pear · 10\" DBH",
      note: "Split at the main crotch. Take it all, flush cut.",
      kind: "generic",
    },
  },
  {
    transcript:
      "Loblolly pine, about fifty feet, dead top, remove to grade and chip everything, estimate two and a half crew hours.",
    desc: "Remove 50ft Loblolly Pine",
    detail: "Dead top · remove to grade · chip all",
    price: 1100,
    hours: 2.5,
    rename: {
      title: "50ft Loblolly Pine",
      species: "Loblolly Pine · 14\" DBH",
      note: "Dead top. Straight drop is open to the north.",
      kind: "pine",
    },
  },
];

export const ADDONS: { key: AddonKey; label: string; price: number; hours: number; hint: string }[] = [
  { key: "stump", label: "Grind Stump", price: 450, hours: 1, hint: "6\" below grade, backfill with chips" },
  { key: "haul", label: "Haul All Wood", price: 600, hours: 1.5, hint: "Nothing left behind" },
  { key: "mulch", label: "Leave Mulch On-Site", price: 0, hours: 0, hint: "Free chips, piled where you want them" },
];

// ── Jobs: one in progress today + next week's board ──────────

const cust = (name: string, first: string, address: string, phone: string, city = "Maryville, TN"): Customer => ({
  name,
  first,
  address,
  city,
  phone,
});

const std = (wood: string, stump: string, brush: string): JobTask[] => [
  { key: "wood", label: "Wood", action: wood },
  { key: "stump", label: "Stump", action: stump },
  { key: "brush", label: "Brush", action: brush },
];

export const INITIAL_JOBS: Job[] = [
  {
    id: "WO-2284",
    short: "Silver maple removal",
    customer: cust("Renee Whitaker", "Renee", "88 Montvale Station Rd", "865-555-0177"),
    crew: "A",
    week: "last",
    day: 4,
    title: "Remove storm-split Silver Maple",
    propertyId: "p3",
    pins: [
      {
        id: "w1",
        n: 1,
        x: 330,
        y: 130,
        title: "Storm-split Silver Maple",
        species: "Silver Maple · 28\" DBH",
        note: "Split down the main stem. Half is hung in the neighbor-side canopy.",
        kind: "generic",
      },
      {
        id: "w2",
        n: 2,
        x: 470,
        y: 196,
        title: "Hanger over back porch",
        species: "Silver Maple · broken lead",
        note: "Broken lead resting on the porch roof. Lift it off, don't drag.",
        kind: "limb",
      },
    ],
    scope: [
      { pinN: 1, text: "Remove split Silver Maple to grade", detail: "Spider Lift through double gate" },
      { pinN: 2, text: "Lift hanger off porch roof", detail: "Protect gutters and shingles" },
    ],
    tasks: std("Haul", "Grind", "Chip"),
    tasksDone: ["wood", "stump", "brush"],
    equipment: ["spider", "chipper", "grinder"],
    price: 3900,
    hours: 6.5,
    status: "complete",
    completedOn: "Dec 4",
    actualHrs: 7,
  },
  {
    id: "WO-2286",
    short: "Storm-damaged pines",
    customer: cust("Gary Hollis", "Gary", "1507 Old Niles Ferry Rd", "865-555-0119"),
    crew: "A",
    week: "current",
    day: 0,
    title: "Remove 2 storm-damaged Pines",
    propertyId: "p2",
    pins: [
      { id: "h1", n: 1, x: 150, y: 110, title: "Leaning Loblolly", species: "Loblolly Pine · 60ft", note: "Root plate lifting. Drop toward the open back corner.", kind: "pine" },
      { id: "h2", n: 2, x: 330, y: 150, title: "Snapped-top Pine", species: "Loblolly Pine · 55ft", note: "Top is snapped and hung. Bucket from the driveway side.", kind: "pine" },
    ],
    scope: [
      { pinN: 1, text: "Remove leaning Loblolly Pine", detail: "Fell to back corner" },
      { pinN: 2, text: "Remove snapped-top Pine", detail: "Bucket from driveway side" },
    ],
    tasks: std("Haul", "Flush cut", "Chip"),
    tasksDone: [],
    equipment: ["bucket", "chipper", "skid"],
    price: 3800,
    hours: 7,
    status: "onsite",
    onsiteBaseMin: 144,
    sitePhoto: {
      src: "/photos/pines.jpg",
      marks: [
        { n: 1, x: 72, y: 33, label: "Leaning pine" },
        { n: 2, x: 90, y: 42, label: "Snapped top" },
      ],
    },
    yard: [
      { n: 1, x: 150, y: 110, label: "Leaning Loblolly Pine", action: "remove", wood: "haul", line: "Remove leaning Loblolly Pine" },
      { n: 2, x: 330, y: 150, label: "Snapped-top Pine", action: "remove", wood: "leave", line: "Remove snapped-top Pine" },
      { n: 3, x: 398, y: 96, label: "Dogwood by the fence", action: "keep", wood: "leave" },
    ],
  },
  {
    id: "WO-2279",
    short: "Dead oak limb",
    customer: cust("Earl Whitlock", "Earl", "1840 Morganton Rd", "865-555-0107"),
    crew: "A",
    week: "current",
    day: 0,
    title: "Remove dead Oak limb over porch",
    propertyId: "p2",
    pins: [
      { id: "wl1", n: 1, x: 300, y: 170, title: "Dead Oak limb", species: "Water Oak · 14\" limb", note: "Dead lead over the front porch. Rope it down, nothing free-falls onto the roof.", kind: "oak" },
    ],
    scope: [{ pinN: 1, text: "Remove dead Oak limb over porch", detail: "Bucket from the street side · rig it down" }],
    tasks: std("Haul", "None", "Chip"),
    tasksDone: [],
    equipment: ["bucket", "chipper"],
    price: 650,
    hours: 1.5,
    status: "scheduled",
    sitePhoto: {
      src: "/photos/oak.jpg",
      marks: [{ n: 1, x: 66, y: 24, label: "Dead oak limb" }],
    },
  },
  {
    id: "WO-2287",
    short: "Tulip poplar removal",
    customer: cust("Linda Pruitt", "Linda", "230 Sandy Springs Rd", "865-555-0163"),
    crew: "A",
    week: "current",
    day: 1,
    title: "80ft Tulip Poplar over house",
    propertyId: "p3",
    pins: [
      { id: "pr1", n: 1, x: 400, y: 150, title: "80ft Tulip Poplar", species: "Tulip Poplar · 36\" DBH", note: "Canopy is over the house. No bucket access — Spider Lift through the double gate.", kind: "oak" },
    ],
    scope: [{ pinN: 1, text: "Remove 80ft Tulip Poplar to grade", detail: "Spider Lift · rig every piece" }],
    tasks: std("Haul", "Leave", "Chip"),
    tasksDone: [],
    equipment: ["spider", "chipper", "skid"],
    price: 4600,
    hours: 8,
    status: "scheduled",
  },
  {
    id: "WO-2288",
    short: "Hackberry removal",
    customer: cust("Emeka Okafor", "Emeka", "74 Wildwood Springs Ln", "865-555-0128"),
    crew: "A",
    week: "current",
    day: 2,
    title: "Remove 3 leaning Hackberries",
    propertyId: "p2",
    pins: [
      { id: "o1", n: 1, x: 640, y: 150, title: "Hackberry row (3)", species: "Hackberry · 40–50ft", note: "All three lean toward the garage. Bucket from the driveway.", kind: "generic" },
    ],
    scope: [{ pinN: 1, text: "Remove 3 Hackberries along driveway", detail: "Bucket from driveway · flush cut" }],
    tasks: std("Haul", "Leave", "Chip"),
    tasksDone: [],
    equipment: ["bucket", "chipper"],
    price: 3100,
    hours: 6,
    status: "scheduled",
  },
  {
    id: "WO-2290",
    short: "Crane-assisted removal",
    customer: cust("Rob Dunlap", "Rob", "19 Laurel Ridge Ct", "865-555-0155"),
    crew: "A",
    week: "current",
    day: 4,
    title: "Crane-assist White Oak removal",
    propertyId: "p3",
    pins: [
      { id: "d1", n: 1, x: 300, y: 140, title: "90ft White Oak", species: "White Oak · 44\" DBH", note: "Dead on the house side. Crane sets up in the driveway at 7:30.", kind: "oak" },
    ],
    scope: [{ pinN: 1, text: "Crane-assist removal of 90ft White Oak", detail: "Crane on site 7:30 AM · 4 picks planned" }],
    tasks: std("Haul", "Grind", "Chip"),
    tasksDone: [],
    equipment: ["bucket", "chipper", "skid"],
    price: 6200,
    hours: 7,
    status: "scheduled",
    sub: { label: "Crane & operator", amount: 1800 },
  },
  {
    id: "WO-2281",
    short: "Maple crown raising",
    customer: cust("Joan Abernathy", "Joan", "305 Court St", "865-555-0131"),
    crew: "B",
    week: "current",
    day: 0,
    title: "Crown raise 6 street Maples",
    propertyId: "p2",
    pins: [
      { id: "a1", n: 1, x: 300, y: 420, title: "Street Maples (6)", species: "Red Maple · 25–30ft", note: "Raise to 14ft over the street, 8ft over the sidewalk.", kind: "generic" },
    ],
    scope: [{ pinN: 1, text: "Crown raise 6 Red Maples", detail: "14ft street clearance · 8ft sidewalk" }],
    tasks: std("None", "None", "Chip"),
    tasksDone: [],
    equipment: [],
    price: 1400,
    hours: 5,
    status: "onsite",
    onsiteBaseMin: 108,
    yard: [
      ...[96, 176, 256, 336, 416].map((x, i): YardPin => ({ n: i + 1, x, y: 436, label: `Street Maple ${i + 1}`, action: "prune", wood: "haul", line: "Crown raise 6 Red Maples" })),
      { n: 6, x: 668, y: 436, label: "Street Maple 6", action: "prune", wood: "haul", line: "Crown raise 6 Red Maples" },
      { n: 7, x: 250, y: 90, label: "Backyard Magnolia", action: "keep", wood: "leave" },
    ],
  },
  {
    id: "WO-2282",
    short: "Oak deadwood removal",
    customer: cust("Maria Castellanos", "Maria", "612 Big Springs Rd", "865-555-0186"),
    crew: "B",
    week: "current",
    day: 1,
    title: "Deadwood 3 backyard Oaks",
    propertyId: "p3",
    pins: [
      { id: "c1", n: 1, x: 200, y: 120, title: "Oak #1 deadwood", species: "White Oak · 70ft", note: "Deadwood 2\" and up. Big dead lead over the play set.", kind: "oak" },
      { id: "c2", n: 2, x: 440, y: 110, title: "Oak #2 & #3 deadwood", species: "Red Oak · 65ft", note: "Deadwood 2\" and up over the patio.", kind: "oak" },
    ],
    scope: [
      { pinN: 1, text: "Deadwood White Oak", detail: "2\" and up · lead over play set" },
      { pinN: 2, text: "Deadwood 2 Red Oaks", detail: "2\" and up · over patio" },
    ],
    tasks: std("Haul", "None", "Chip"),
    tasksDone: [],
    equipment: ["spider"],
    price: 2200,
    hours: 6,
    status: "scheduled",
  },
  {
    id: "WO-2283",
    short: "Hedge reduction",
    customer: cust("Tom Greer", "Tom", "41 Peppermint Hills Dr", "865-555-0104"),
    crew: "B",
    week: "current",
    day: 2,
    title: "Hedge row reduction + cleanup",
    propertyId: "p2",
    pins: [
      { id: "g1", n: 1, x: 250, y: 60, title: "Leyland hedge row", species: "Leyland Cypress · 80ft run", note: "Reduce to 10ft, face the yard side. Service drop runs right behind it.", kind: "pine" },
    ],
    scope: [{ pinN: 1, text: "Reduce Leyland hedge to 10ft", detail: "80ft run · watch service drop" }],
    tasks: std("None", "None", "Chip"),
    tasksDone: [],
    equipment: [],
    price: 950,
    hours: 4,
    status: "scheduled",
  },
  {
    id: "WO-2285",
    short: "Bradford pear pruning",
    customer: cust("Shirley Tate", "Shirley", "1120 Wilkinson Pike", "865-555-0170"),
    crew: "B",
    week: "current",
    day: 3,
    title: "Prune 2 Bradford Pears",
    propertyId: "p2",
    pins: [
      { id: "t1", n: 1, x: 660, y: 300, title: "Bradford Pears (2)", species: "Bradford Pear · 30ft", note: "Reduce by a third, clear the driveway and the roofline.", kind: "generic" },
    ],
    scope: [{ pinN: 1, text: "Reduce 2 Bradford Pears by a third", detail: "Clear driveway and roofline" }],
    tasks: std("Haul", "None", "Chip"),
    tasksDone: [],
    equipment: ["bucket"],
    price: 1250,
    hours: 4.5,
    status: "scheduled",
  },
  {
    id: "WO-2289",
    short: "Stump grinding",
    customer: cust("Pat McAllister", "Pat", "9 Carpenters Grade Rd", "865-555-0192"),
    crew: "B",
    week: "current",
    day: 4,
    title: "Grind 5 stumps + bed cleanup",
    propertyId: "p3",
    pins: [
      { id: "m1", n: 1, x: 220, y: 150, title: "Stumps (3)", species: "Pine stumps · 14–20\"", note: "Grind 6\" below grade, rake chips into the low spot.", kind: "generic" },
      { id: "m2", n: 2, x: 450, y: 400, title: "Front bed stumps (2)", species: "Holly stumps · 8\"", note: "Tight to the walkway. Shield the windows.", kind: "generic" },
    ],
    scope: [
      { pinN: 1, text: "Grind 3 backyard Pine stumps", detail: "6\" below grade" },
      { pinN: 2, text: "Grind 2 front-bed Holly stumps", detail: "Shield windows · hand rake" },
    ],
    tasks: std("None", "Grind", "Haul"),
    tasksDone: [],
    equipment: ["grinder"],
    price: 1100,
    hours: 4,
    status: "scheduled",
  },
];

// ── Friday scorecard: week of Dec 7 – 11 ─────────────────────

/**
 * Overhead the jobs have to carry before anything is profit: workers' comp, liability
 * insurance, truck and chipper notes, shop rent and office payroll. Share of revenue.
 */
export const OVERHEAD_RATE = 0.2;
export const OVERHEAD_LABEL = "Overhead, WC & Notes";

export interface ScoreRow {
  id: string;
  job: string;
  customer: string;
  tag: string;
  type: string;
  crew: CrewId;
  quotedHrs: number;
  actualHrs: number;
  revenue: number;
  /** Gross profit: revenue less field labor, iron, fuel and dump fees. */
  gross: number;
  /** This job's share of overhead. */
  overhead: number;
  /** Real net: gross profit less overhead. */
  net: number;
}

const scoreRow = (id: string, job: string, customer: string, tag: string, type: string, crew: CrewId, quotedHrs: number, actualHrs: number, revenue: number, gross: number): ScoreRow => ({
  id, job, customer, tag, type, crew, quotedHrs, actualHrs, revenue, gross,
  overhead: revenue * OVERHEAD_RATE,
  net: gross - revenue * OVERHEAD_RATE,
});

export const SCORE_ROWS: ScoreRow[] = [
  scoreRow("s1", "Backyard Red Oak removal", "Whitlock", '36" gate', "Tight-gate removal", "A", 8, 10.5, 2600, 890),
  scoreRow("s2", "Backyard twin Poplar removal", "Sandoval", '42" gate', "Tight-gate removal", "A", 6, 7.5, 2050, 802),
  scoreRow("s3", "Front-yard Pine removal ×3", "Brantley", "Open yard", "Open-yard removal", "A", 5, 4.5, 2400, 1290),
  scoreRow("s4", "Dead Ash removal", "Kessler", "Open yard", "Open-yard removal", "A", 3, 3, 1450, 795),
  scoreRow("s5", "Large White Oak takedown + haul", "Vance", "Wood haul", "Large takedown + haul", "B", 10, 12.5, 2900, 610),
  scoreRow("s6", "Storm cleanup, 2 downed limbs", "Lindqvist", "Storm", "Storm cleanup", "B", 3, 2.5, 1250, 775),
  scoreRow("s7", "Crown clean 4 Maples", "Okonkwo", "Pruning", "Pruning", "B", 9, 9, 1900, 820),
  scoreRow("s8", "Entrance pruning + cleanup", "Fairbanks HOA", "Pruning", "Pruning", "B", 10, 11.5, 2150, 688),
  scoreRow("s9", "Stump grinding ×6 + haul", "Tillery", "Stumps", "Stump grinding", "A", 8, 8.5, 1750, 860),
];

/** Direct job costs for the scorecard week. Revenue less these is gross profit. */
export const COST_SPLIT = [
  { label: "Crew labor", amount: 7160 },
  { label: "Equipment & fuel", amount: 2540 },
  { label: "Dump fees & subs", amount: 1220 },
];

export function rowHealth(r: ScoreRow): Health {
  const over = (r.actualHrs - r.quotedHrs) / r.quotedHrs;
  const margin = r.net / r.revenue;
  if (over >= 0.2 || margin < 0.05) return "red";
  if (over > 0.1 || margin < 0.2) return "yellow";
  return "green";
}

// ── Growth tier ──────────────────────────────────────────────

export interface Lead {
  id: string;
  customer: Customer;
  source: string;
  received: string;
  request: string;
  estValue: number;
  propertyId: string;
  pin: Omit<Pin, "id" | "n">;
  urgency?: LeadUrgencyKey;
  /** When the form was submitted in this browser, for the front-desk wait clock. */
  receivedAt?: number;
  /** A photo the homeowner uploaded, downscaled to a small data URL. */
  photoUrl?: string;
}

export type LeadUrgencyKey = "emergency" | "week" | "flexible";
export const URGENCY_LABEL: Record<LeadUrgencyKey, string> = { emergency: "Emergency", week: "This Week", flexible: "Flexible" };

export const LEADS: Lead[] = [
  {
    id: "lead-1",
    customer: cust("Angela Whitmire", "Angela", "2218 Sevierville Rd", "865-555-0148"),
    source: "Google Business Profile",
    received: "2 hrs ago",
    request: "Big hackberry dropped a limb on the fence last night. Want the whole tree gone before it hits the garage.",
    estValue: 2800,
    urgency: "emergency",
    propertyId: "p2",
    pin: {
      x: 400,
      y: 130,
      title: "Storm-damaged Hackberry",
      species: "Hackberry · est. 55ft",
      note: "Homeowner photo: limb down on the fence, crack running into the main stem.",
      kind: "generic",
      voice: {
        transcript:
          "Fifty-five foot hackberry in the back corner, cracked main stem, remove to grade, haul all wood, 48-inch gate so mini skid works, estimate 5 crew hours.",
        desc: "Remove 55ft Hackberry to grade",
        detail: "Cracked main stem · rig down · mini skid through 48\" gate",
        price: 2400,
        hours: 5,
        addons: ["haul"],
      },
    },
  },
  {
    id: "lead-2",
    customer: cust("Curtis Bledsoe", "Curtis", "140 Montvale Station Rd", "865-555-0111"),
    source: "Missed-call text-back",
    received: "3 hrs ago",
    request: "Sorry I missed y'all. Neighbor said you did great work. Two dead pines in the back I need down before winter.",
    estValue: 3400,
    urgency: "week",
    propertyId: "p3",
    pin: {
      x: 240,
      y: 130,
      title: "2 Dead Pines",
      species: "Virginia Pine · est. 60ft",
      note: "Both dead standing, bark sloughing. Close to the west power line.",
      kind: "pine",
      voice: {
        transcript:
          "Two dead pines back left, sixty footers, primary power on the west side so we drop them east, remove to grade, grind both stumps, estimate 6 crew hours.",
        desc: "Remove 2 dead Virginia Pines",
        detail: "Drop east, away from primary · remove to grade",
        price: 2900,
        hours: 6,
        addons: ["stump"],
      },
    },
  },
  {
    id: "lead-3",
    customer: cust("Priya Raman", "Priya", "67 Sevierville Rd", "865-555-0139"),
    source: "Website quote form",
    received: "Yesterday",
    request: "Oak branches are scraping the roof and blocking the gutters. Would like it trimmed back properly.",
    estValue: 1100,
    urgency: "flexible",
    propertyId: "p2",
    pin: {
      x: 210,
      y: 226,
      title: "Oak over roofline",
      species: "Willow Oak · 3 limbs",
      note: "Three limbs on the shingles. Wants 8ft of roof clearance.",
      kind: "limb",
      voice: {
        transcript:
          "Willow oak over the back roofline, three limbs on the shingles, prune for eight feet of roof clearance, chip the brush, estimate two and a half crew hours.",
        desc: "Roof clearance prune, Willow Oak",
        detail: "3 limbs · 8ft clearance · chip brush",
        price: 950,
        hours: 2.5,
      },
    },
  },
];

export const COMPETITORS = [
  { name: "Cumberland Tree Pros", score: 84, reviews: 318, rating: 4.9 },
  { name: "Foothills Arbor Care", score: 81, reviews: 264, rating: 4.8 },
  { name: "Ridgeway Tree & Land", score: 78, reviews: 212, rating: 4.8, you: true },
  { name: "Tri-County Stump & Tree", score: 66, reviews: 97, rating: 4.5 },
];

export const PRESENCE_FACTORS = [
  { label: "Review volume & freshness", score: 82, note: "14 new this month" },
  { label: "Photos on profile", score: 91, note: "After photos post automatically" },
  { label: "Reply speed to leads", score: 74, note: "Median 38 min" },
  { label: "Service-area coverage", score: 64, note: "Alcoa and Louisville are thin" },
];

export const RECENT_REVIEWS: { name: string; job: string; text: string; kind: PhotoKind; when: string }[] = [
  {
    name: "Karen Brantley",
    job: "Front-yard Pine removal",
    text: "Crew texted when they were on the way, three pines gone by lunch, and the yard was cleaner than they found it.",
    kind: "pine",
    when: "2 days ago",
  },
  {
    name: "Jim Kessler",
    job: "Dead Ash removal",
    text: "The quote showed my actual yard with the tree circled. No surprises on the bill. Hire these guys.",
    kind: "ash",
    when: "4 days ago",
  },
  {
    name: "Ana Lindqvist",
    job: "Storm cleanup",
    text: "Called at 7, they were here by 10. Got the after photo on my phone before I even got home from work.",
    kind: "limb",
    when: "Last week",
  },
];

// ── Today + invoice history ───────────────────────────────────

export const TODAY = { short: "Mon", date: "Dec 14", dayIndex: 0, label: "Mon · Dec 14", long: "Monday, Dec 14, 2026", full: "Monday, December 14" };
export const WEATHER = { temp: 48, sky: "Partly cloudy", wind: 8 };
export const WEEK_LABEL = "December 14 – 18, 2026";
export const SCORE_WEEK = "Dec 7 – 11";

/** A finished job from before this session, shown in Jobs & Invoicing. */
export interface PastInvoice {
  id: string;
  customer: string;
  job: string;
  crew: CrewId;
  quotedHrs: number;
  actualHrs: number;
  total: number;
  /** Gross profit, before overhead. */
  gross: number;
  completedOn: string;
  paid: boolean;
  age: string;
  /** Finished but the invoice has not gone out yet. */
  toInvoice?: boolean;
}

export const PAST_INVOICES: PastInvoice[] = [
  { id: "WO-2268", customer: "Harlan Pickett", job: "Crane-assist Hickory removal", crew: "A", quotedHrs: 6, actualHrs: 6.5, total: 3450, gross: 1415, completedOn: "Dec 3", paid: true, age: "Paid" },
  ...SCORE_ROWS.map((r, i): PastInvoice => ({
    id: `WO-${2270 + i}`,
    customer: r.customer,
    job: r.job,
    crew: r.crew,
    quotedHrs: r.quotedHrs,
    actualHrs: r.actualHrs,
    total: r.revenue,
    gross: r.gross,
    completedOn: SCORE_WEEK,
    // The HOA pays on a board cycle and is past terms. Tillery wrapped late Friday and is not billed yet.
    paid: r.id !== "s8" && r.id !== "s9",
    age: r.id === "s8" ? "Net 7 · 3 days over" : r.id === "s9" ? "Finished Fri · not billed" : "Paid",
    toInvoice: r.id === "s9",
  })),
];

/** Last week's iron: days out, engine hours run, and the revenue of jobs it worked. Cost is hours × the machine's rate; with fuel it totals the P&L's equipment line. */
export const EQUIP_ROI: { id: EquipId; days: number; hours: number; revenue: number }[] = [
  { id: "bucket", days: 3, hours: 10, revenue: 6850 },
  { id: "spider", days: 2, hours: 5, revenue: 4800 },
  { id: "chipper", days: 4, hours: 13, revenue: 14400 },
  { id: "skid", days: 2, hours: 6, revenue: 4650 },
  { id: "grinder", days: 1, hours: 3, revenue: 1750 },
];
export const FUEL_COST = 105;

/** Billed revenue for the four weeks before the scorecard week. */
export const REV_PRIOR_4WK = [16800, 15600, 17300, 16180];

export interface TrendPoint {
  label: string;
  revenue: number;
  net: number;
}

/** Twelve billed weeks, ending with the scorecard week. `net` is real net, after overhead. The last five agree with REV_PRIOR_4WK and SCORE_ROWS. */
export const WEEKLY_TREND: TrendPoint[] = [
  { label: "Sep 21", revenue: 14100, net: 2750 },
  { label: "Sep 28", revenue: 15300, net: 3140 },
  { label: "Oct 5", revenue: 14600, net: 2850 },
  { label: "Oct 12", revenue: 15900, net: 3340 },
  { label: "Oct 19", revenue: 15200, net: 3070 },
  { label: "Oct 26", revenue: 16400, net: 3560 },
  { label: "Nov 2", revenue: 14900, net: 2890 },
  { label: "Nov 9", revenue: REV_PRIOR_4WK[0], net: 3610 },
  { label: "Nov 16", revenue: REV_PRIOR_4WK[1], net: 3090 },
  { label: "Nov 23", revenue: REV_PRIOR_4WK[2], net: 3770 },
  { label: "Nov 30", revenue: REV_PRIOR_4WK[3], net: 3320 },
  { label: "Dec 7", revenue: SCORE_ROWS.reduce((s, r) => s + r.revenue, 0), net: SCORE_ROWS.reduce((s, r) => s + r.net, 0) },
];

/** Billed revenue and real net by month, year to date. December is month-to-date (the last two weeks above). */
export const MONTHLY_TREND: TrendPoint[] = [
  { label: "Jan", revenue: 82000, net: 15600 },
  { label: "Feb", revenue: 88000, net: 17200 },
  { label: "Mar", revenue: 114000, net: 23400 },
  { label: "Apr", revenue: 126000, net: 26700 },
  { label: "May", revenue: 134000, net: 29200 },
  { label: "Jun", revenue: 129000, net: 27600 },
  { label: "Jul", revenue: 122000, net: 25400 },
  { label: "Aug", revenue: 118000, net: 24100 },
  { label: "Sep", revenue: 121000, net: 25000 },
  { label: "Oct", revenue: 124000, net: 26000 },
  { label: "Nov", revenue: 104000, net: 20700 },
  { label: "Dec", revenue: 34630, net: 7160 },
];

/** Payments received in the last 7 days when the demo loads. */
export const COLLECTED_7D = 12400;

/** Work already sold and on the calendar past this week's board. */
export const BACKLOG_BEYOND = { value: 23600, days: { A: 5, B: 1 } as Record<CrewId, number> };
/** What an average Crew A day bills. An open day is this much revenue not booked. */
export const CREW_DAY_VALUE: Record<CrewId, number> = { A: 3200, B: 1400 };

/** Wade's yard walkthroughs this week, shown on the board under the production crews. */
export type StopId = "whitmire" | "bledsoe" | "raman" | "hutchins";
export type AreaId = "sevierville" | "montvale";

export interface EstimateVisit {
  /** A seeded stop, or `lead-<n>` for a visit booked from the front-desk inbox. */
  id: string;
  day: number;
  time: string;
  client: string;
  what: string;
  address: string;
  area?: AreaId;
}

export const SALES = { name: "Wade", role: "Sales" };

export const ESTIMATE_VISITS: EstimateVisit[] = [
  { id: "whitmire", day: 0, time: "9:30a", client: "Angela Whitmire", what: "Storm-damaged Hackberry", address: "2218 Sevierville Rd", area: "sevierville" },
  { id: "bledsoe", day: 0, time: "1:00p", client: "Curtis Bledsoe", what: "2 dead Pines", address: "140 Montvale Station Rd", area: "montvale" },
  { id: "raman", day: 1, time: "10:00a", client: "Priya Raman", what: "Oak over roofline", address: "67 Sevierville Rd", area: "sevierville" },
  { id: "hutchins", day: 2, time: "2:00p", client: "Dale & Connie Hutchins", what: "Red Oak · re-walk", address: "412 Quail Hollow Rd", area: "montvale" },
];

export const AREAS: Record<AreaId, string> = { sevierville: "Sevierville Rd corridor", montvale: "Montvale / Maryville" };

/** Drive minutes between Wade's stops and the shop. Symmetric. */
const DRIVE: Record<string, number> = {
  "shop-whitmire": 7, "shop-bledsoe": 7, "shop-raman": 7, "shop-hutchins": 7,
  "bledsoe-whitmire": 12, "raman-whitmire": 8, "hutchins-whitmire": 15,
  "bledsoe-raman": 11, "bledsoe-hutchins": 14, "hutchins-raman": 12,
};
/** Stops booked from the inbox have no measured leg yet: assume a typical in-town hop. */
export const driveMin = (a: string, b: string) => (a === b ? 0 : (DRIVE[`${a}-${b}`] ?? DRIVE[`${b}-${a}`] ?? 9));

const clock = (t: string) => {
  const m = /(\d+):(\d+)([ap])/.exec(t);
  // Anything without a clock time ("Just now") sorts after everything that has one.
  return m ? (Number(m[1]) % 12) * 60 + Number(m[2]) + (m[3] === "p" ? 720 : 0) : 24 * 60;
};
/** A day's stops in the order Wade drives them. */
export const dayRoute = (visits: EstimateVisit[], day: number) => visits.filter((v) => v.day === day).sort((a, b) => clock(a.time) - clock(b.time));
/** Windshield time for the week: out from the shop, stop to stop, and back, each day. */
export function windshield(visits: EstimateVisit[]) {
  let total = 0;
  for (let d = 0; d < 5; d++) {
    const stops = dayRoute(visits, d);
    stops.forEach((v, i) => (total += driveMin(i ? stops[i - 1].id : "shop", v.id)));
    if (stops.length) total += driveMin(stops[stops.length - 1].id, "shop");
  }
  return total;
}

/** The same four walkthroughs with each corridor run as one trip. */
export const TIGHT_ROUTE: Record<string, { day: number; time: string }> = {
  raman: { day: 0, time: "9:30a" },
  whitmire: { day: 0, time: "10:45a" },
  bledsoe: { day: 1, time: "10:00a" },
  hutchins: { day: 1, time: "11:30a" },
};

// ── Storm Mode: the emergency call queue ─────────────────────

export type StormPriority = 1 | 2 | 3;
export interface StormCall {
  id: string;
  priority: StormPriority;
  title: string;
  address: string;
  caller: string;
  phone: string;
  called: string;
  /** Iron the job most likely needs. The owner can change it at dispatch. */
  iron: EquipId[];
  hours: number;
  price: number;
  etaSent?: boolean;
  dispatched?: { crew: CrewId; jobId: string };
}

export const STORM_PRIORITY: Record<StormPriority, { label: string; short: string; marker: string }> = {
  1: { label: "On House / Structure", short: "on a structure", marker: "bg-conflict" },
  2: { label: "Blocking Drive / Road", short: "blocking driveway", marker: "bg-gold" },
  3: { label: "Near Lines / Leaning", short: "leaning, near lines", marker: "bg-[#A8A294]" },
};

export const STORM_CALLS: StormCall[] = [
  { id: "SC-1", priority: 1, title: "Oak limb through garage roof", address: "412 Montvale Rd", caller: "Denise Farrow", phone: "865-555-0119", called: "6:42a", iron: ["bucket", "chipper"], hours: 4, price: 3400 },
  { id: "SC-2", priority: 2, title: "Uprooted maple blocking driveway", address: "88 Tuckaleechee Pike", caller: "Glenn Sutton", phone: "865-555-0163", called: "6:55a", iron: ["chipper", "skid"], hours: 3, price: 1900 },
  { id: "SC-3", priority: 1, title: "Pine on back porch", address: "205 Cedar St", caller: "Marcus Hale", phone: "865-555-0186", called: "7:10a", iron: ["spider", "chipper"], hours: 3.5, price: 2900 },
  { id: "SC-4", priority: 3, title: "Split poplar leaning over drop", address: "1904 Old Niles Ferry", caller: "Travis Boone", phone: "865-555-0128", called: "7:24a", iron: ["bucket", "chipper"], hours: 3, price: 2100 },
  { id: "SC-5", priority: 2, title: "Hackberry down across shared road", address: "730 Wilkinson Pike", caller: "Ruth Calloway", phone: "865-555-0154", called: "7:31a", iron: ["chipper", "skid"], hours: 2.5, price: 1600 },
  { id: "SC-6", priority: 3, title: "Hanging limb over the fence line", address: "31 Sandy Springs Rd", caller: "Evelyn Marsh", phone: "865-555-0191", called: "7:48a", iron: ["bucket"], hours: 2, price: 950 },
];

/** Hazard first, then first come first served. Their place in this list is the number the caller is told. */
export const stormQueue = (calls: StormCall[]) => calls.filter((c) => !c.dispatched).sort((a, b) => a.priority - b.priority || clock(a.called) - clock(b.called));
export const clockOf = clock;

// ── Client book: contact + site notes ────────────────────────

const gate = (w: number): HazardTag => ({
  key: "gate",
  label: `${w}" Gate`,
  detail: w < 48 ? "Mini Skid only" : w < 60 ? "Mini Skid OK · no lift" : "Double gate · Spider Lift fits",
  level: w < 48 ? "danger" : w < 60 ? "warn" : "info",
});
const power = (kind: "Primary" | "Service", where: string): HazardTag => ({
  key: "power",
  label: kind === "Primary" ? "Primary Power" : "Service Drop",
  detail: where,
  level: "danger",
});
const septic = (where: string): HazardTag => ({ key: "septic", label: "Septic", detail: `${where} · keep trucks off`, level: "warn" });
const pool = (where: string): HazardTag => ({ key: "pool", label: "Pool / Fence", detail: where, level: "warn" });
const drop = (where: string): HazardTag => ({ key: "drop", label: "Drop Zone", detail: where, level: "info" });
/** Nothing in the way: trucks pull straight in. */
const openYard = (where = "Wide driveway"): HazardTag => drop(`${where} · open access`);

export const HAZARD_PRESETS: HazardTag[] = [
  gate(36),
  gate(48),
  power("Primary", "Confirm clearance on site"),
  power("Service", "Confirm clearance on site"),
  septic("Location to confirm"),
  drop("Confirm with homeowner"),
];

/** Keyed by the customer string used on ScoreRow / PastInvoice. */
export const CLIENT_BOOK: Record<string, { name: string; address: string; phone: string; tags: HazardTag[] }> = {
  Whitlock: { name: "Earl Whitlock", address: "1840 Morganton Rd", phone: "865-555-0107", tags: [gate(36), power("Primary", "Along rear lot line"), drop("Street side · cone the lane")] },
  Sandoval: { name: "Luis Sandoval", address: "226 Clydesdale St", phone: "865-555-0134", tags: [gate(42), septic("Back right"), drop("Driveway apron")] },
  Brantley: { name: "Karen Brantley", address: "73 Ridgecrest Dr", phone: "865-555-0181", tags: [openYard()] },
  Kessler: { name: "Jim Kessler", address: "508 Cedar Park Dr", phone: "865-555-0125", tags: [openYard()] },
  Vance: { name: "Walt Vance", address: "3310 Old Knoxville Hwy", phone: "865-555-0196", tags: [gate(60), septic("Behind the shop"), drop("Long carry to the road")] },
  Lindqvist: { name: "Ana Lindqvist", address: "14 Heritage Crossing", phone: "865-555-0112", tags: [openYard("Corner lot")] },
  Okonkwo: { name: "Chidi Okonkwo", address: "902 Amerine Rd", phone: "865-555-0143", tags: [openYard("Curb side")] },
  "Fairbanks HOA": { name: "Fairbanks HOA", address: "1 Fairbanks Commons Dr", phone: "865-555-0102", tags: [power("Service", "Behind the entrance Elm"), drop("Clubhouse lot")] },
  Tillery: { name: "Brenda Tillery", address: "61 Blockhouse Rd", phone: "865-555-0150", tags: [gate(48), drop("Gravel pad by the barn")] },
  "Harlan Pickett": { name: "Harlan Pickett", address: "2705 Louisville Rd", phone: "865-555-0168", tags: [power("Primary", "Along the road frontage"), drop("Crane sets up in the driveway")] },
};

/**
 * What the office has on file for each property, keyed by client name. About half of
 * Blount County yards are a wide driveway and nothing else; the rest each have their own problem.
 */
const SITE_TAGS: Record<string, HazardTag[]> = {
  "Renee Whitaker": [gate(60), septic("Back right"), drop("Driveway apron")],
  "Gary Hollis": [gate(48), power("Service", "Overhead · along the rear lot line"), septic("Left of driveway"), drop("Front lawn")],
  "Linda Pruitt": [gate(60), power("Service", "House corner, east side"), drop("Driveway apron")],
  "Emeka Okafor": [openYard("Long driveway")],
  "Rob Dunlap": [openYard("Crane pad in driveway")],
  "Joan Abernathy": [power("Service", "Overhead · crosses the street trees"), drop("Curb side · cone the lane")],
  "Maria Castellanos": [pool("Pool behind the patio · fence panel lifts out"), drop("Side yard")],
  "Tom Greer": [power("Service", "Runs behind the hedge"), drop("Driveway")],
  "Shirley Tate": [openYard()],
  "Pat McAllister": [septic("Back left"), drop("Front bed · hand carry")],
  "Angela Whitmire": [gate(48), drop("By the garage")],
  "Curtis Bledsoe": [power("Primary", "Along the west side"), drop("Back field · drop east")],
  "Priya Raman": [openYard()],
  "Rosa Delgado": [gate(60), septic("Under the Pecan"), drop("Driveway apron")],
  "Bill Mercer": [gate(36), drop("Street side")],
  "Tammy Yoder": [openYard("Back lawn")],
  "Ray Cobb": [openYard()],
  "Marlene Tipton": [pool("Above-ground pool · 4ft chain link"), gate(42), drop("Driveway apron")],
};

/** Site tags on file for a client, else the tags read off their mapped property. */
export const siteTagsFor = (name: string, propertyId: string): HazardTag[] => SITE_TAGS[name] ?? propertyTags(propertyId);

/** Hazard tags for a mapped property, derived from its site alerts. */
export function propertyTags(propertyId: string): HazardTag[] {
  return (PROPERTIES[propertyId]?.alerts ?? []).flatMap((a): HazardTag[] => {
    if (a.key === "gate") return [{ key: a.key, label: `${a.value.split(" ")[0]} Gate`, detail: a.detail, level: a.level }];
    if (a.key === "power") return [{ key: a.key, label: a.value === "Primary" ? "Primary Power" : "Service Drop", detail: a.detail, level: a.level }];
    if (a.key === "septic") return a.value === "None" ? [] : [{ key: a.key, label: "Septic", detail: `${a.value} · ${a.detail}`, level: a.level }];
    return [{ key: a.key, label: "Drop Zone", detail: `${a.value} · ${a.detail}`, level: a.level }];
  });
}

// ── Site photos ──────────────────────────────────────────────

const CLIENT_PHOTO: Record<string, string> = {
  "Gary Hollis": "pines",
  "Joan Abernathy": "maple",
  "Angela Whitmire": "hackberry",
  "Curtis Bledsoe": "deadpines",
  "Priya Raman": "oak",
};
const KIND_PHOTO: Record<PhotoKind, string> = { pine: "pines", oak: "oak", limb: "hackberry", ash: "deadpines", generic: "removal" };
/** The site photo on file for a client, else a stock shot of that kind of tree. */
export const sitePhoto = (client: string, kind: PhotoKind = "generic") => `/photos/${CLIENT_PHOTO[client] ?? KIND_PHOTO[kind]}.jpg`;
/** What a job card calls its work in a tight cell. */
export const jobShort = (j: { short?: string; title: string }) => j.short ?? j.title;

/** Where things are on the Maryville / Alcoa map. Approximate street positions. */
export const SHOP_LATLNG: [number, number] = [35.7565, -83.9705];
export const SITE_LATLNG: Record<string, [number, number]> = {
  "Gary Hollis": [35.7412, -83.9868],
  "Joan Abernathy": [35.7568, -83.9712],
  "Angela Whitmire": [35.7702, -83.9418],
  "Curtis Bledsoe": [35.7318, -83.9642],
  "Priya Raman": [35.7636, -83.9562],
  "Linda Pruitt": [35.7248, -83.9921],
  "Maria Castellanos": [35.7781, -83.9884],
  "Dale & Connie Hutchins": [35.7455, -83.9498],
};

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const emailFor = (name: string) => {
  const parts = name.toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter(Boolean);
  return `${parts[0]}.${parts[parts.length - 1]}@example.com`;
};

// ── Formatting helpers ───────────────────────────────────────

const usdFmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const usd = (n: number) => usdFmt.format(Math.round(n));
export const hrs = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}h`;
export const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
export const pct0 = (n: number) => `${Math.round(n * 100)}%`;
export const lastName = (name: string) => name.split(" ").pop() ?? name;
export const mkCustomer = cust;
