// Voice-to-Quote: turns a spoken yard walkthrough into line items, site risks, an upsell
// offer and a tree pin. The same parser runs on live dictation and on the sample walkthroughs.

import type { PinAction, PinWood, Property } from "./data";

export const VOICE_SAMPLES = [
  {
    key: "pine",
    title: "Leaning pine · tight gate",
    text: "Sixty-foot leaning pine near the back fence, tight 36-inch gate, haul all brush, add stump grinding as an optional upsell.",
  },
  {
    key: "oaks",
    title: "Deadwood 3 oaks · spider lift",
    text: "Deadwood three backyard oaks over the patio, bucket won't reach so we need the spider lift, leave firewood stacked by the shed.",
  },
] as const;

export type VoiceRisk = "gate" | "power" | "rigging" | "crane";
export type VoiceUpsell = "stump" | "haul";

export interface Walkthrough {
  rows: { desc: string; hours: number; price: number; dump?: boolean; grinder?: boolean }[];
  risks: VoiceRisk[];
  offer: VoiceUpsell[];
  pin: { label: string; action: PinAction; wood: PinWood; spot: "back" | "patio" | "front" | "side" };
}

const ONES: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

/** "sixty", "fifty-five", "about 45" → a number; 0 when there is none. */
function toNumber(words: string): number {
  const digits = /\d+/.exec(words);
  if (digits) return Number(digits[0]);
  return words.split(/[\s-]+/).reduce((s, w) => s + (TENS[w] ?? ONES[w] ?? 0), 0);
}

const SPECIES: [stem: string, name: string][] = [
  ["pine", "Pine"], ["oak", "Oak"], ["maple", "Maple"], ["hackberr", "Hackberry"], ["ash", "Ash"], ["poplar", "Poplar"], ["elm", "Elm"],
  ["pear", "Pear"], ["sweetgum", "Sweetgum"], ["pecan", "Pecan"], ["cedar", "Cedar"], ["walnut", "Walnut"], ["hickor", "Hickory"],
  ["sycamore", "Sycamore"], ["locust", "Locust"], ["birch", "Birch"], ["magnolia", "Magnolia"], ["cherr", "Cherry"], ["dogwood", "Dogwood"], ["tree", "Tree"],
];

const OPTIONAL = /\b(optional|upsell|add-?on|option)\b/;

export function parseWalkthrough(raw: string): Walkthrough | null {
  const t = raw.toLowerCase().replace(/[“”"]/g, "").replace(/\s+/g, " ").trim();
  if (!t) return null;
  const clauses = t.split(/[,.;]+/).map((c) => c.trim()).filter(Boolean);

  // The tree: species, how many, how tall, what state it is in.
  let species = "";
  let plural = false;
  for (const [stem, name] of SPECIES) {
    const m = new RegExp(`\\b${stem}(s|es|y|ies)?\\b`).exec(t);
    if (!m) continue;
    species = name;
    plural = m[1] === "s" || m[1] === "es" || m[1] === "ies";
    break;
  }
  const deadwood = /\bdead ?wood/.test(t);
  const prune = deadwood || /\b(prune|pruning|trim|crown (raise|clean|thin)|clearance|thin out)\b/.test(t);
  const removal = /\b(remov\w*|take (it |them )?down|drop (it|them)|leaning|fell|cut down|to grade)\b/.test(t);
  if (!species && !prune && !removal) return null;
  if (!species) species = "Tree";

  const countWord = /\b(two|three|four|five|six|seven|eight|nine|ten|[2-9])\b(?![\s-]?(?:foot|feet|ft|inch|in\b))/.exec(t);
  const count = plural ? (countWord ? toNumber(countWord[1]) : 2) : 1;
  const tall = /((?:[a-z]+[\s-])?(?:[a-z]+|\d+))[\s-]?(?:foot|feet|footer|ft)\b/.exec(t);
  const height = tall ? toNumber(tall[1]) : 0;
  const state = /\bleaning\b/.test(t) ? "leaning " : /\bstorm/.test(t) ? "storm-damaged " : !deadwood && /\bdead\b/.test(t) ? "dead " : "";
  const where = /\bback ?yard\b/.test(t) ? "backyard " : /\bfront ?yard\b/.test(t) ? "front-yard " : "";
  const noun = !plural ? species : species.endsWith("y") ? species.replace(/y$/, "ies") : `${species}${species === "Ash" ? "es" : "s"}`;
  const label = `${count > 1 ? `${count} ` : height ? `${height}ft ` : ""}${state}${count > 1 ? where : ""}${noun}`;

  const rows: Walkthrough["rows"] = [];
  const action: PinAction = prune && !removal ? "prune" : "remove";
  if (action === "prune") {
    rows.push(deadwood ? { desc: `Deadwood ${label}`, hours: 1.5 * count, price: 650 * count } : { desc: `Prune ${label}`, hours: 2.5 * count, price: 950 * count });
  } else {
    const h = height || 50;
    rows.push({ desc: `Remove ${label} to grade`, hours: (Math.round((h / 12) * 2) / 2) * count, price: Math.round((h * 43) / 50) * 50 * count });
  }

  // Wood, brush and stumps: firm scope becomes a line, anything called optional becomes an upsell offer.
  const offer: VoiceUpsell[] = [];
  const leave = /\bleave\b[^,.;]*\b(firewood|wood|logs|rounds)\b/.test(t) || /\bfirewood\b/.test(t);
  const haulClause = clauses.find((c) => /\bhaul/.test(c));
  if (haulClause && !leave) {
    if (OPTIONAL.test(haulClause)) offer.push("haul");
    else rows.push({ desc: "Brush Haul-Off", hours: 1, price: 350, dump: true });
  }
  const stumpClause = clauses.find((c) => /\bstump/.test(c));
  if (stumpClause) {
    if (OPTIONAL.test(stumpClause)) offer.push("stump");
    else rows.push({ desc: "Stump Grinding", hours: 1, price: 450, grinder: true });
  }
  if (/\bspider\b/.test(t)) rows.push({ desc: "Spider Lift setup · bucket won't reach", hours: 1, price: 400 });

  const risks: VoiceRisk[] = [];
  if (/\bgate\b/.test(t)) risks.push("gate");
  if (/\b(power|primary|service drop|utility line|wires?)\b/.test(t)) risks.push("power");
  if (/\bover the (house|roof|patio|garage|deck|porch|shed)\b|\brigging\b|\brig (it|them|down)\b/.test(t)) risks.push("rigging");
  if (/\bcrane\b/.test(t)) risks.push("crane");

  const spot = /\b(patio|deck|porch|roof)\b/.test(t) ? "patio" : /\bfront\b/.test(t) ? "front" : /\b(back\w*|rear|behind)\b/.test(t) ? "back" : "side";
  return { rows, risks, offer, pin: { label, action, wood: leave ? "leave" : "haul", spot } };
}

/** Where on the plan a walkthrough's tree most likely stands, nudged clear of pins already there. */
export function spotOnPlan(property: Property, spot: Walkthrough["pin"]["spot"], taken: { x: number; y: number }[]): { x: number; y: number } {
  const h = property.house;
  const at =
    spot === "back" ? { x: h.x + h.w * 0.5, y: h.y - 165 }
    : spot === "patio" ? { x: h.x + h.w * 0.7, y: h.y - 44 }
    : spot === "front" ? { x: h.x + h.w * 0.5, y: h.y + h.h + 56 }
    : { x: h.x + h.w + 70, y: h.y + h.h * 0.5 };
  let x = Math.round(at.x);
  const y = Math.round(Math.min(446, Math.max(60, at.y)));
  while (taken.some((p) => Math.hypot(p.x - x, p.y - y) < 52) && x < 740) x += 56;
  return { x, y };
}
