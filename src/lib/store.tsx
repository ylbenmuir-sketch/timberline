"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { DAYS, ESTIMATE_VISITS, STORM_PRIORITY, TIGHT_ROUTE, TODAY, URGENCY_LABEL, clockOf, dayRoute, equipName, mkCustomer, slug, usd, type CrewId, type EquipId, type EstimateVisit, type HazardTag, type IronBlock, type Job, type Lead, type StormCall } from "./data";
import { customerApproveAddon, declineAddon as declineAddonIn, officeApproveAddon, type AddonSettings, type ChangeOrder } from "./addons";
import { isOverrun, reduceCrew, type CrewAction, type CrewField } from "./crew";
import { leadFromForm, quoteForLead, signQuote, type Feedback, type HubData, type HubOffer, type HubState, type LeadInput } from "./hub";
import { boardJobs, describeFix, findConflicts, suggestFix } from "./insights";
import { officeReplyTo, unreadCount, withMsg, type CrewMsg, type EquipFlag, type HomeMsg } from "./messages";
import { getPersist, getServerPersist, nextCount, resetPersist, setter, subscribePersist, updatePersist, type ClientNote, type LeadContact, type ResolvedFix, type SlotFill } from "./persist";
import { blankQuote, calcQuote, quoteFromLead, type QuoteState } from "./quote";
import { buildClients, buildWork, type WorkFilter } from "./work";

export type { ClientNote, LeadContact, ResolvedFix, SlotFill } from "./persist";

export type { AddonSettings, ChangeOrder } from "./addons";

export type Mode = "owner" | "crew";
export type View = "home" | "clients" | "estimates" | "schedule" | "jobs" | "equipment" | "reports" | "growth" | "settings";
export type ReportKey = "pnl" | "costing" | "crews" | "type" | "iron" | "gate";
export type QueueTab = "needs" | "sent" | "unpaid";

/** A one-shot hint handed to the screen being navigated to. */
export interface Intent {
  conflict?: boolean;
  scoreRow?: string;
  jobsFilter?: WorkFilter;
  report?: ReportKey;
  /** Open the slot picker on this empty crew-day. */
  fillSlot?: { crew: CrewId; day: number };
  /** Open this client in the Clients master-detail. */
  clientId?: string;
  /** Open Growth on this tab. */
  growthTab?: "leads" | "reviews" | "automations";
}

export type DrawerState = { type: "job"; id: string; nudge?: boolean } | { type: "client"; id: string } | null;

export interface EstimateInput {
  client: string;
  address: string;
  phone: string;
  scope: string;
  value: number;
  tags: HazardTag[];
}

export interface EstimateSeed {
  client?: string;
  address?: string;
  phone?: string;
  /** Open the builder on this lead. */
  leadId?: string;
  /** Start from this one line instead of the default scope, e.g. a re-quote of one tree. */
  line?: { desc: string; hours: number; price: number };
}

/** A homeowner gets at most this many follow-ups on one unsigned quote. */
export const NUDGE_CAP = 2;

interface Toast {
  id: number;
  text: string;
  tone: "ok" | "info";
}

interface Store {
  mode: Mode;
  setMode: (m: Mode) => void;
  view: View;
  intent: Intent | null;
  navKey: number;
  go: (v: View, intent?: Intent) => void;

  /** Right-hand slide-over: one at a time, opened from any screen or from ⌘K. */
  drawer: DrawerState;
  openJob: (id: string, opts?: { nudge?: boolean }) => void;
  openClient: (id: string) => void;
  closeDrawer: () => void;
  estimateOpen: boolean;
  setEstimateOpen: (open: boolean) => void;
  /** Client details to prefill the New Estimate form with, when it was opened from a client. */
  estimateSeed: EstimateSeed | null;
  openEstimate: (seed?: EstimateSeed) => void;
  /** Office notes logged against a client, newest first. */
  notes: Record<string, ClientNote[]>;
  addNote: (clientId: string, text: string, kind?: ClientNote["kind"], label?: string) => void;
  /** Follow-up texts sent per unsigned quote, capped at NUDGE_CAP. */
  nudges: Record<string, number>;
  /** Count one nudge against the quote. Returns the new count, or 0 if the cap was already reached. */
  sendNudge: (quoteId: string) => number;
  /** Completed prune jobs whose 3-year reminder was switched off. */
  pruneReminderOff: string[];
  togglePruneReminder: (id: string) => void;
  addEstimate: (input: EstimateInput) => string;
  /** Save a quote built in the Live-Margin Quote Builder and mark it sent to the homeowner. */
  sendQuote: (draft: Omit<QuoteState, "id">) => string;
  signOnSite: (draft: Omit<QuoteState, "id">, signedBy: string, slot?: { crew: CrewId; day: number }) => { id: string; job: Job };
  estimateFromLead: (lead: Lead) => string;
  approveQuote: (id: string) => void;
  scheduleQuote: (id: string) => Job | null;
  /** Put an approved quote on a specific open crew-day. */
  scheduleQuoteAt: (id: string, crew: CrewId, day: number) => Job | null;
  slotFill: SlotFill | null;

  quotes: QuoteState[];
  quote: QuoteState;
  setQuote: (fn: (q: QuoteState) => QuoteState) => void;
  openQuote: (id: string) => void;
  newQuote: () => void;
  startQuoteFromLead: (lead: Lead) => void;
  quotedLeadIds: string[];
  convertQuote: () => Job;

  jobs: Job[];
  toggleTask: (id: string, key: string) => void;
  swapDays: (crew: CrewId, a: number, b: number) => void;
  resolvedFix: ResolvedFix | null;
  setResolvedFix: (f: ResolvedFix | null) => void;
  onMyWay: (id: string) => void;
  finishJob: (id: string) => void;
  crewJobId: string | null;
  openCrewJob: (id: string | null) => void;
  enterCrew: (jobId?: string) => void;

  paidIds: string[];
  remindedIds: string[];
  markPaid: (id: string) => void;
  sendReminder: (id: string) => void;
  invoicedIds: string[];
  sendInvoice: (id: string) => void;

  rules: string[];
  toggleRule: (id: string) => void;

  /** Machines in the shop: a blocked machine-day cannot take a job. */
  blocks: IronBlock[];
  blockIron: (equip: EquipId, day: number, reason: string) => void;
  clearIron: (equip: EquipId, day: number) => void;

  /** Wade's walkthroughs this week. */
  visits: EstimateVisit[];
  routeTightened: boolean;
  /** Regroup the week's walkthroughs by corridor, or put them back. */
  tightenRoute: (on: boolean) => void;

  stormMode: boolean;
  setStormMode: (on: boolean) => void;
  stormCalls: StormCall[];
  logStormCall: (call: Pick<StormCall, "priority" | "title" | "address" | "caller" | "phone">) => void;
  markEtaSent: (id: string) => void;
  /** Put a storm call on today's board for a crew with the iron chosen. */
  dispatchStorm: (id: string, crew: CrewId, iron: EquipId[]) => Job | null;

  /** Open leads: the seeded ones plus anything submitted through the photo lead form, newest first. */
  leads: Lead[];
  addLead: (input: LeadInput) => Lead;
  /** What the front desk has done with each lead from the inbox. */
  leadContact: Record<string, LeadContact>;
  /** Send the prefilled text-back and mark the lead contacted. Returns the text. */
  textBackLead: (lead: Lead) => string;
  /** Put a walkthrough for this lead on Wade's row. Returns the slot, e.g. "Tue 10:30a". */
  bookVisit: (lead: Lead) => string;

  /** Field app: what the crews have logged, the signal toggle and the offline queue. */
  crewField: Record<string, CrewField>;
  crewOnline: boolean;
  crewQueue: CrewAction[];
  /** The board as the crew's phone sees it: office state with any queued offline updates applied on top. */
  crewView: { jobs: Job[]; crewField: Record<string, CrewField>; changeOrders: ChangeOrder[]; crewMsgs: CrewMsg[]; homeMsgs: Record<string, HomeMsg[]>; equipFlags: EquipFlag[] };
  /** Office-thread messages the foreman has not opened yet. */
  crewUnread: number;
  markCrewSeen: () => void;
  /** Send to the office thread. Online, dispatch answers a moment later. */
  crewSay: (text: string, photo?: string) => void;
  /** Flag a piece of iron from the load-out: lands on the owner's Equipment tab and in the office thread. */
  flagEquip: (f: { equip: EquipId; crew: CrewId; issue: string; note?: string; photo?: string }) => void;
  /** Iron the crews have flagged, newest first, as the office has them. */
  equipFlags: EquipFlag[];
  /** The shop has it: clears the flag and tells the crew. */
  clearEquipFlag: (id: string) => void;
  /** Log a field update: straight to the office when online, queued when not. */
  crewAct: (a: CrewAction) => void;
  /** Flip the signal. Going online flushes the queue and returns how many updates synced. */
  setCrewOnline: (on: boolean) => number;

  /** Who may price an on-site add-on and when the office signs off. Shared by Settings, the crew app and Home. */
  addonSettings: AddonSettings;
  setAddonSettings: (patch: Partial<AddonSettings>) => void;
  /** Add-ons raised by crews, newest first, as the office has them. */
  changeOrders: ChangeOrder[];
  /** Office OK: the add-on goes to the customer at this price. */
  approveAddon: (id: string, price: number) => void;
  /** The customer said yes: price and quoted hours land on the work order. */
  confirmAddon: (id: string, via: "link" | "driveway", signedBy?: string) => void;
  declineAddon: (id: string) => void;

  qbo: { lastSync: string; syncedIds: string[] };
  /** Push these paid invoices to QuickBooks and stamp the sync time. */
  syncQbo: (ids: string[]) => void;

  /** What each homeowner has done on their client link, keyed by HubData.key. */
  hub: Record<string, HubState>;
  hubSign: (d: HubData, signature: string, pick: { addons: HubOffer[]; tier?: string; total: number; plan?: HubState["plan"] }) => void;
  hubReply: (d: HubData, text: string) => void;
  hubPay: (d: HubData) => void;
  /** Record a star rating. Under four stars it goes to the owner, never to Google. */
  hubRate: (d: HubData, rating: number) => void;
  /** Add the homeowner's words to a private rating. */
  hubFeedbackNote: (d: HubData, text: string) => void;
  hubPostReview: (d: HubData, text: string) => void;
  /** Ratings left this session. */
  feedback: Feedback[];
  missedCall: { on: boolean; template: string };
  setMissedCall: (patch: Partial<{ on: boolean; template: string }>) => void;

  reviewsQueued: number;
  toasts: Toast[];
  toast: (text: string, tone?: Toast["tone"]) => void;
  resetDemo: () => void;
}

const Ctx = createContext<Store | null>(null);

const clockNow = () => new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/** Remounting the inner provider is the whole reset: every piece of demo state lives in it. */
export function StoreProvider({ children }: { children: ReactNode }) {
  const [epoch, setEpoch] = useState(0);
  const reset = useCallback(() => {
    resetPersist();
    setEpoch((n) => n + 1);
  }, []);
  return (
    <StoreState key={epoch} onReset={reset}>
      {children}
    </StoreState>
  );
}

const setNotes = setter("notes");
const setNudges = setter("nudges");
const setPruneReminderOff = setter("pruneReminderOff");
const setQuotes = setter("quotes");
const setJobs = setter("jobs");
const setResolvedFix = setter("resolvedFix");
const setPaidIds = setter("paidIds");
const setRemindedIds = setter("remindedIds");
const setInvoicedIds = setter("invoicedIds");
const setSlotFill = setter("slotFill");
const setRules = setter("rules");
const setReviewsQueued = setter("reviewsQueued");
const setBlocks = setter("blocks");
const setVisits = setter("visits");
const setRouteTightened = setter("routeTightened");
const setStormMode = setter("stormMode");
const setStormCalls = setter("stormCalls");
const setLeads = setter("leads");
const setLeadContact = setter("leadContact");
const setHub = setter("hub");
const setFeedback = setter("feedback");
const setMissedCallRaw = setter("missedCall");
const setQbo = setter("qbo");

function StoreState({ children, onReset }: { children: ReactNode; onReset: () => void }) {
  const [mode, setMode] = useState<Mode>("owner");
  const [nav, setNav] = useState<{ view: View; intent: Intent | null; key: number }>({ view: "home", intent: null, key: 0 });
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [estimateOpen, setEstimateOpenRaw] = useState(false);
  const [estimateSeed, setEstimateSeed] = useState<EstimateSeed | null>(null);
  const p = useSyncExternalStore(subscribePersist, getPersist, getServerPersist);
  const { notes, nudges, pruneReminderOff, quotes, jobs, resolvedFix, paidIds, remindedIds, invoicedIds, slotFill, rules, reviewsQueued, blocks, visits, routeTightened, stormMode, stormCalls, leads, leadContact, hub, feedback, missedCall, crewField, crewOnline, crewQueue, qbo, addonSettings, changeOrders, equipFlags } = p;
  const [activeQuoteId, setActiveQuoteId] = useState("Q-1047");
  const [crewJobId, setCrewJobId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastSeq = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, []);

  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = ++toastSeq.current;
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    timers.current.push(setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200));
  }, []);

  const go = useCallback((to: View, intent?: Intent) => {
    // Leads and open quotes live on Estimates now; old deep links into Jobs land there.
    const view = to === "jobs" && (intent?.jobsFilter === "leads" || intent?.jobsFilter === "quoted") ? "estimates" : to;
    setMode("owner");
    setDrawer(null);
    setNav((n) => ({ view, intent: intent ?? null, key: n.key + 1 }));
  }, []);

  const quote = quotes.find((q) => q.id === activeQuoteId) ?? quotes[quotes.length - 1];
  const activeId = quote.id;

  const setQuote = useCallback(
    (fn: (q: QuoteState) => QuoteState) => setQuotes((qs) => qs.map((q) => (q.id === activeId ? fn(q) : q))),
    [activeId],
  );

  const openJob = useCallback((id: string, opts?: { nudge?: boolean }) => setDrawer({ type: "job", id, nudge: opts?.nudge }), []);
  const openClient = useCallback((id: string) => setDrawer({ type: "client", id }), []);
  const closeDrawer = useCallback(() => setDrawer(null), []);

  const setEstimateOpen = useCallback((open: boolean) => {
    setEstimateSeed(null);
    setEstimateOpenRaw(open);
  }, []);
  const openEstimate = useCallback((seed?: EstimateSeed) => {
    setDrawer(null);
    setEstimateSeed(seed ?? null);
    setEstimateOpenRaw(true);
  }, []);
  const addNote = useCallback((clientId: string, text: string, kind: ClientNote["kind"] = "note", label?: string) => {
    const id = nextCount("note");
    setNotes((n) => ({ ...n, [clientId]: [{ id, text, kind, label }, ...(n[clientId] ?? [])] }));
  }, []);
  const sendNudge = useCallback((quoteId: string) => {
    const sent = getPersist().nudges[quoteId] ?? 0;
    if (sent >= NUDGE_CAP) return 0;
    setNudges((n) => ({ ...n, [quoteId]: sent + 1 }));
    return sent + 1;
  }, []);
  const togglePruneReminder = useCallback((id: string) => setPruneReminderOff((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])), []);

  // The visual quote builder is parked, so these only select the quote.
  const openQuote = useCallback((id: string) => setActiveQuoteId(id), []);

  const newQuote = useCallback(() => {
    const q = blankQuote(nextCount("quote"));
    setQuotes((qs) => [...qs, q]);
    setActiveQuoteId(q.id);
  }, []);

  const addEstimate = useCallback((input: EstimateInput) => {
    const id = `Q-${1047 + nextCount("quote")}`;
    // No yard walk yet: hours are projected from the usual revenue per crew-hour.
    const hours = Math.max(1, Math.round((input.value / 450) * 2) / 2);
    const q: QuoteState = {
      id,
      customer: mkCustomer(input.client, input.client.split(" ")[0], input.address, input.phone),
      propertyId: "p2",
      pins: [],
      lines: [{ id: "line-1", pinId: null, pinN: null, desc: input.scope, detail: "Logged by the office · walk the yard to confirm", price: input.value, hours }],
      addons: { stump: false, haul: false, mulch: false },
      selectedPinId: null,
      leadSource: "Phone · front desk",
      created: "Today",
      siteTags: input.tags,
    };
    setQuotes((qs) => [...qs, q]);
    return id;
  }, []);

  const sendQuote = useCallback((draft: Omit<QuoteState, "id">) => {
    const id = `Q-${1047 + nextCount("quote")}`;
    setQuotes((qs) => [...qs, { ...draft, id, sent: `Sent ${TODAY.date} · not opened`, created: "Today" }]);
    return id;
  }, []);

  const estimateFromLead = useCallback(
    (lead: Lead) => {
      const existing = quotes.find((q) => q.leadId === lead.id);
      if (existing) return existing.id;
      const q = quoteFromLead(lead, nextCount("quote"));
      const v = lead.pin.voice;
      if (v) {
        q.lines = [{ id: "line-1", pinId: "pin-1", pinN: 1, desc: v.desc, detail: v.detail, price: v.price, hours: v.hours }];
        v.addons?.forEach((a) => (q.addons[a] = true));
      }
      q.created = "Today";
      setQuotes((qs) => [...qs, q]);
      return q.id;
    },
    [quotes],
  );

  const approveQuote = useCallback((id: string) => setQuotes((qs) => qs.map((q) => (q.id === id ? { ...q, approved: true } : q))), []);

  const startQuoteFromLead = useCallback(
    (lead: Lead) => {
      const existing = quotes.find((q) => q.leadId === lead.id);
      if (existing) {
        setActiveQuoteId(existing.id);
      } else {
        const q = quoteFromLead(lead, nextCount("quote"));
        setQuotes((qs) => [...qs, q]);
        setActiveQuoteId(q.id);
      }
    },
    [quotes],
  );

  const quotedLeadIds = useMemo(() => quotes.flatMap((q) => (q.leadId ? [q.leadId] : [])), [quotes]);

  const toggleTask = useCallback((id: string, key: string) => {
    setJobs((js) =>
      js.map((j) =>
        j.id === id
          ? { ...j, tasksDone: j.tasksDone.includes(key) ? j.tasksDone.filter((k) => k !== key) : [...j.tasksDone, key] }
          : j,
      ),
    );
  }, []);

  const swapDays = useCallback((crew: CrewId, a: number, b: number) => {
    setJobs((js) =>
      js.map((j) => {
        if (j.week !== "current" || j.crew !== crew) return j;
        if (j.day === a) return { ...j, day: b };
        if (j.day === b) return { ...j, day: a };
        return j;
      }),
    );
  }, []);

  /** Put a quote on the board: the lightest crew-day from tomorrow on that does not double-book any iron. */
  const makeJob = useCallback(
    (quote: QuoteState, slot?: { crew: CrewId; day: number }): Job => {
      const m = calcQuote(quote);
      const id = `WO-${nextCount("wo")}`;
      const wo = quote.workOrder;
      const equipment: EquipId[] = wo?.equipment.length ? wo.equipment : m.equipment.map((e) => e.id);
      const board = boardJobs(jobs);
      const baseline = findConflicts(board, blocks).length;
      const slots = (["A", "B"] as CrewId[])
        .flatMap((crew) =>
          [1, 2, 3, 4].map((day) => ({ crew, day, load: board.filter((j) => j.crew === crew && j.day === day).reduce((s, j) => s + j.hours, 0) })),
        )
        .sort((x, y) => x.load - y.load || x.day - y.day);
      const clean = slots.find((s) => findConflicts([...board, { crew: s.crew, day: s.day, equipment } as Job], blocks).length <= baseline);
      const { crew, day } = slot ?? clean ?? slots[0];
      const first = [...quote.lines].sort((x, y) => y.price - x.price)[0];
      const title = first ? (quote.lines.length > 1 ? `${first.desc} + ${quote.lines.length - 1} more` : first.desc) : "Tree work";
      const job: Job = {
        id,
        customer: quote.customer,
        crew,
        week: "current",
        day,
        title,
        propertyId: quote.propertyId,
        pins: quote.pins.map((p) => ({ ...p })),
        scope: quote.lines.map((l) => ({ pinN: l.pinN, text: l.desc, detail: l.detail })),
        tasks: [
          { key: "wood", label: "Wood", action: quote.addons.haul ? "Haul" : "Stack on-site" },
          { key: "stump", label: "Stump", action: quote.addons.stump ? "Grind" : "Flush cut" },
          { key: "brush", label: "Brush", action: quote.addons.mulch ? "Chip · leave mulch" : "Chip" },
        ],
        tasksDone: [],
        equipment,
        price: m.total,
        hours: wo?.hours ?? m.hours,
        status: "scheduled",
        fromQuote: true,
        siteTags: quote.siteTags ?? wo?.alerts.map((a): HazardTag => ({ key: /gate/i.test(a) ? "gate" : /power|wire|service drop|line/i.test(a) ? "power" : "drop", label: a, detail: "From the estimator's yard walk", level: "warn" })),
        sitePhoto: quote.photo,
        sub: m.subCost ? { label: "Crane sub", amount: m.subCost } : undefined,
        yard: quote.yard?.map((p) => ({ ...p })),
      };
      setJobs((js) => [...js, job]);
      setQuotes((qs) => qs.map((q) => (q.id === quote.id ? { ...q, convertedJobId: id } : q)));
      return job;
    },
    [jobs, blocks],
  );

  /** Signed in the driveway: the quote is won on the spot and its work order goes straight to the board. */
  const signOnSite = useCallback(
    (draft: Omit<QuoteState, "id">, signedBy: string, slot?: { crew: CrewId; day: number }) => {
      const id = `Q-${1047 + nextCount("quote")}`;
      const q: QuoteState = { ...draft, id, sent: `Signed on site ${TODAY.date}`, created: "Today", approved: true, approvedOn: TODAY.date };
      setQuotes((qs) => [...qs, q]);
      const job = makeJob(q, slot);
      const note = nextCount("note");
      const clientId = slug(q.customer.name);
      setNotes((n) => ({ ...n, [clientId]: [{ id: note, text: `Signed on site by ${signedBy} · ${usd(job.price)} · ${job.id} queued for ${DAYS[job.day].short} ${DAYS[job.day].date}`, kind: "note", label: "Won · Sales" }, ...(n[clientId] ?? [])] }));
      return { id, job };
    },
    [makeJob],
  );

  const convertQuote = useCallback((): Job => makeJob(quote), [makeJob, quote]);
  const scheduleQuote = useCallback(
    (id: string): Job | null => {
      const q = quotes.find((x) => x.id === id);
      return q && !q.convertedJobId ? makeJob(q) : null;
    },
    [quotes, makeJob],
  );

  const scheduleQuoteAt = useCallback(
    (id: string, crew: CrewId, day: number): Job | null => {
      const q = quotes.find((x) => x.id === id);
      if (!q || q.convertedJobId) return null;
      const job = makeJob(q, { crew, day });
      setSlotFill({ crew, day, jobId: job.id, client: q.customer.name });
      return job;
    },
    [quotes, makeJob],
  );

  const onMyWay = useCallback(
    (id: string) => {
      setJobs((js) => js.map((j) => (j.id === id && j.status === "scheduled" ? { ...j, status: "enroute" } : j)));
      // Simulate the truck crossing the job geofence a few seconds later.
      timers.current.push(
        setTimeout(() => {
          const j = getPersist().jobs.find((x) => x.id === id);
          if (j?.status !== "enroute") return;
          setJobs((js) => js.map((x) => (x.id === id ? { ...x, status: "onsite", onsiteAt: Date.now() } : x)));
          toast("Geofence crossed. Clock started automatically.");
        }, 7000),
      );
    },
    [toast],
  );

  const finishJob = useCallback((id: string) => {
    setJobs((js) =>
      js.map((j) => {
        if (j.id !== id) return j;
        const min = j.onsiteAt ? (Date.now() - j.onsiteAt) / 60000 : (j.onsiteBaseMin ?? 0) + (appStart ? (Date.now() - appStart) / 60000 : 0);
        return { ...j, status: "complete", tasksDone: j.tasks.map((t) => t.key), completedOn: "Today", actualHrs: Math.round((min / 60) * 10) / 10 };
      }),
    );
    setReviewsQueued((n) => n + 1);
  }, []);

  const openCrewJob = useCallback((id: string | null) => setCrewJobId(id), []);
  const enterCrew = useCallback((jobId?: string) => {
    setCrewJobId(jobId ?? null);
    setMode("crew");
  }, []);

  const markPaid = useCallback((id: string) => setPaidIds((p) => (p.includes(id) ? p : [...p, id])), []);
  const sendReminder = useCallback((id: string) => setRemindedIds((p) => (p.includes(id) ? p : [...p, id])), []);
  const sendInvoice = useCallback((id: string) => setInvoicedIds((p) => (p.includes(id) ? p : [...p, id])), []);
  const blockIron = useCallback((equip: EquipId, day: number, reason: string) => setBlocks((b) => [...b.filter((x) => x.equip !== equip || x.day !== day), { equip, day, reason }]), []);
  const clearIron = useCallback((equip: EquipId, day: number) => setBlocks((b) => b.filter((x) => x.equip !== equip || x.day !== day)), []);

  const tightenRoute = useCallback((on: boolean) => {
    setRouteTightened(on);
    // Walkthroughs booked from the inbox keep their slot; only the seeded stops regroup.
    setVisits((vs) =>
      vs.map((v) => {
        const booked = ESTIMATE_VISITS.find((x) => x.id === v.id);
        return on ? { ...v, ...TIGHT_ROUTE[v.id] } : booked ? { ...v, day: booked.day, time: booked.time } : v;
      }),
    );
  }, []);

  const logStormCall = useCallback((call: Pick<StormCall, "priority" | "title" | "address" | "caller" | "phone">) => {
    const id = `SC-${nextCount("storm")}`;
    // Sized like the calls already in the queue at that hazard level, until someone sees the tree.
    const size = { 1: { hours: 3.5, price: 3000 }, 2: { hours: 3, price: 1800 }, 3: { hours: 2.5, price: 1500 } }[call.priority];
    setStormCalls((cs) => [...cs, { ...call, ...size, id, called: "Just now", iron: call.priority === 2 ? ["chipper", "skid"] : ["bucket", "chipper"] }]);
  }, []);
  const markEtaSent = useCallback((id: string) => setStormCalls((cs) => cs.map((c) => (c.id === id ? { ...c, etaSent: true } : c))), []);
  const dispatchStorm = useCallback(
    (id: string, crew: CrewId, iron: EquipId[]): Job | null => {
      const call = stormCalls.find((c) => c.id === id);
      if (!call || call.dispatched) return null;
      const jobId = `WO-${nextCount("wo")}`;
      const job: Job = {
        id: jobId,
        customer: mkCustomer(call.caller, call.caller.split(" ")[0], call.address, call.phone),
        crew,
        week: "current",
        day: TODAY.dayIndex,
        title: call.title,
        propertyId: "p2",
        pins: [],
        scope: [{ pinN: null, text: call.title, detail: `Storm call · P${call.priority} ${STORM_PRIORITY[call.priority].label} · logged ${call.called}` }],
        tasks: [
          { key: "wood", label: "Wood", action: "Stack on-site" },
          { key: "stump", label: "Stump", action: "Flush cut" },
          { key: "brush", label: "Brush", action: "Chip" },
        ],
        tasksDone: [],
        equipment: iron,
        price: call.price,
        hours: call.hours,
        status: "scheduled",
        siteTags: [],
        storm: true,
      };
      setJobs((js) => [...js, job]);
      setStormCalls((cs) => cs.map((c) => (c.id === id ? { ...c, dispatched: { crew, jobId } } : c)));
      return job;
    },
    [stormCalls],
  );

  // ── Homeowner client link + growth ──

  const addLead = useCallback((input: LeadInput) => {
    const lead = { ...leadFromForm(input, nextCount("lead")), receivedAt: Date.now() };
    setLeads((ls) => [lead, ...ls]);
    return lead;
  }, []);

  const patchHub = useCallback((key: string, patch: Partial<HubState>) => setHub((h) => ({ ...h, [key]: { ...h[key], ...patch } })), []);

  const hubSign = useCallback(
    (d: HubData, signature: string, pick: { addons: HubOffer[]; tier?: string; total: number; plan?: HubState["plan"] }) => {
      if (!d.jobId) {
        const existing = d.quoteId;
        if (existing) setQuotes((qs) => qs.map((q) => (q.id === existing ? signQuote(q, pick) : q)));
        else if (d.lead) {
          const q = signQuote(quoteForLead(d.lead, nextCount("quote")), pick);
          setQuotes((qs) => [...qs, q]);
          // The lead row is gone now; keep an open drawer on the estimate it became.
          setDrawer((dr) => (dr?.type === "job" && dr.id === d.key ? { type: "job", id: q.id } : dr));
        }
      }
      patchHub(d.key, { signedBy: signature, addons: pick.addons, plan: pick.plan });
      addNote(d.clientId, `Approved and signed by ${signature} · ${usd(pick.total)}${pick.addons.length ? ` · added ${pick.addons.map((a) => a.label).join(", ")}` : ""}${pick.plan === "finance" ? " · chose pay over time, 24 mos" : ""}`, "note", "Proposal signed · client link");
    },
    [patchHub, addNote],
  );

  const hubReply = useCallback(
    (d: HubData, text: string) => {
      patchHub(d.key, { replies: [...(getPersist().hub[d.key]?.replies ?? []), text] });
      addNote(d.clientId, text, "reply");
    },
    [patchHub, addNote],
  );

  const hubPay = useCallback(
    (d: HubData) => {
      if (d.payId) {
        const id = d.payId;
        setPaidIds((p) => (p.includes(id) ? p : [...p, id]));
      }
      patchHub(d.key, { paid: true });
      addNote(d.clientId, `${usd(d.total)} paid by card from the client link`, "note", "Payment received");
    },
    [patchHub, addNote],
  );

  const hubRate = useCallback(
    (d: HubData, rating: number) => {
      const before = getPersist().hub[d.key]?.rating;
      patchHub(d.key, { rating, posted: false });
      setFeedback((f) => [{ key: d.key, clientId: d.clientId, client: d.client, job: d.title, crew: d.crew, rating, text: "", posted: false, photo: d.photo }, ...f.filter((x) => x.key !== d.key)]);
      if (rating < 4 && !(before && before < 4)) addNote(d.clientId, `${rating}-star rating kept private · owner follow-up today`, "note", "Private feedback");
    },
    [patchHub, addNote],
  );

  const hubFeedbackNote = useCallback((d: HubData, text: string) => setFeedback((f) => f.map((x) => (x.key === d.key ? { ...x, text } : x))), []);

  const hubPostReview = useCallback(
    (d: HubData, text: string) => {
      patchHub(d.key, { posted: true });
      setFeedback((f) => f.map((x) => (x.key === d.key ? { ...x, text, posted: true } : x)));
    },
    [patchHub],
  );

  const setMissedCall = useCallback((patch: Partial<{ on: boolean; template: string }>) => setMissedCallRaw((m) => ({ ...m, ...patch })), []);

  // ── Front desk lead inbox ──

  const textBackLead = useCallback(
    (lead: Lead) => {
      const when = lead.urgency === "emergency" ? "today" : lead.urgency === "flexible" ? "in the next few days" : "this week";
      const text = `Hi ${lead.customer.first}, Ridgeway Tree & Land here. We got your request about the ${lead.pin.title.toLowerCase()} at ${lead.customer.address}. Wade can come take a look ${when}. What time works best?`;
      setLeadContact((c) => ({ ...c, [lead.id]: { ...c[lead.id], status: c[lead.id]?.status ?? "contacted", text } }));
      addNote(slug(lead.customer.name), text, "text", `Lead text-back · ${URGENCY_LABEL[lead.urgency ?? "week"]}`);
      return text;
    },
    [addNote],
  );

  const bookVisit = useCallback((lead: Lead) => {
    const now = getPersist();
    const already = now.visits.find((v) => v.id === lead.id || v.client === lead.customer.name);
    let visit = already;
    if (!visit) {
      // Emergencies go on today's route; everything else takes the next day with room.
      const from = lead.urgency === "emergency" ? TODAY.dayIndex : TODAY.dayIndex + 1;
      const day = [0, 1, 2, 3, 4].filter((d) => d >= from).find((d) => now.visits.filter((v) => v.day === d).length < 3) ?? 4;
      const stops = dayRoute(now.visits, day);
      const after = stops.length ? clockOf(stops[stops.length - 1].time) + 90 : 9 * 60;
      const mins = Math.max(after, day === TODAY.dayIndex ? 15 * 60 + 30 : 0);
      const h = Math.floor(mins / 60);
      const time = `${((h + 11) % 12) + 1}:${String(mins % 60).padStart(2, "0")}${h >= 12 ? "p" : "a"}`;
      visit = { id: lead.id, day, time, client: lead.customer.name, what: lead.pin.title, address: lead.customer.address };
      const added = visit;
      setVisits((vs) => [...vs, added]);
    }
    const slot = `${DAYS[visit.day].short} ${visit.time}`;
    setLeadContact((c) => ({ ...c, [lead.id]: { ...c[lead.id], status: "booked", visit: slot } }));
    return slot;
  }, []);

  // ── Crew field app ──

  const crewAct = useCallback((a: CrewAction) => updatePersist((s) => (s.crewOnline ? reduceCrew(s, a) : { ...s, crewQueue: [...s.crewQueue, a] })), []);

  const setCrewOnline = useCallback((on: boolean) => {
    const queued = getPersist().crewQueue.length;
    updatePersist((s) => (on ? { ...s.crewQueue.reduce(reduceCrew, s), crewOnline: true, crewQueue: [] } : { ...s, crewOnline: false }));
    return on ? queued : 0;
  }, []);

  const crewView = useMemo(() => {
    const v = p.crewQueue.reduce(reduceCrew, p);
    return { jobs: v.jobs, crewField: v.crewField, changeOrders: v.changeOrders, crewMsgs: v.crewMsgs, homeMsgs: v.homeMsgs, equipFlags: v.equipFlags };
  }, [p]);

  const crewUnread = unreadCount(p.crewMsgs, p.crewSeen);
  const markCrewSeen = useCallback(() => {
    const top = getPersist().crewMsgs.reduce((m, x) => Math.max(m, x.id), 0);
    if (top > getPersist().crewSeen) updatePersist((s) => ({ ...s, crewSeen: top }));
  }, []);

  /** Dispatch answers a couple of seconds later, if the phone still has signal. */
  const officeReplies = useCallback((text: string) => {
    timers.current.push(setTimeout(() => updatePersist((s) => (s.crewOnline ? withMsg(s, { from: "office", inbound: true, text, at: clockNow() }) : s)), 2600));
  }, []);

  const crewSay = useCallback(
    (text: string, photo?: string) => {
      crewAct({ type: "msg", text, photo, at: clockNow() });
      if (getPersist().crewOnline) officeReplies(officeReplyTo(text, !!photo));
    },
    [crewAct, officeReplies],
  );

  const flagEquip = useCallback(
    (f: { equip: EquipId; crew: CrewId; issue: string; note?: string; photo?: string }) => {
      crewAct({ type: "flag", ...f, at: clockNow() });
      if (getPersist().crewOnline) officeReplies(`Saw the flag on the ${equipName(f.equip).toLowerCase()} (${f.issue.toLowerCase()}). Shop is on it. Park it if it isn't safe to run.`);
    },
    [crewAct, officeReplies],
  );

  const clearEquipFlag = useCallback((id: string) => {
    updatePersist((s) => {
      const f = s.equipFlags.find((x) => x.id === id);
      if (!f || f.cleared) return s;
      return withMsg({ ...s, equipFlags: s.equipFlags.map((x) => (x.id === id ? { ...x, cleared: true } : x)) }, { from: "office", inbound: true, at: clockNow(), text: `Shop cleared the ${equipName(f.equip).toLowerCase()} flag (${f.issue.toLowerCase()}). Good to run.` });
    });
  }, []);

  const setAddonSettings = useCallback((patch: Partial<AddonSettings>) => updatePersist((s) => ({ ...s, addonSettings: { ...s.addonSettings, ...patch } })), []);
  const approveAddon = useCallback((id: string, price: number) => updatePersist((s) => officeApproveAddon(s, id, price)), []);
  const confirmAddon = useCallback((id: string, via: "link" | "driveway", signedBy?: string) => updatePersist((s) => customerApproveAddon(s, id, via, signedBy)), []);
  const declineAddon = useCallback((id: string) => updatePersist((s) => declineAddonIn(s, id)), []);

  const syncQbo = useCallback((ids: string[]) => {
    const at = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    setQbo((q) => ({ lastSync: `today ${at}`, syncedIds: [...new Set([...q.syncedIds, ...ids])] }));
  }, []);

  const toggleRule = useCallback((id: string) => setRules((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id])), []);

  const value = useMemo<Store>(
    () => ({
      mode, setMode, view: nav.view, intent: nav.intent, navKey: nav.key, go,
      drawer, openJob, openClient, closeDrawer, estimateOpen, setEstimateOpen, estimateSeed, openEstimate, notes, addNote, nudges, sendNudge, pruneReminderOff, togglePruneReminder, addEstimate, sendQuote, signOnSite, estimateFromLead, approveQuote, scheduleQuote, scheduleQuoteAt, slotFill,
      quotes, quote, setQuote, openQuote, newQuote, startQuoteFromLead, quotedLeadIds, convertQuote,
      jobs, toggleTask, swapDays, resolvedFix, setResolvedFix, onMyWay, finishJob, crewJobId, openCrewJob, enterCrew,
      paidIds, remindedIds, markPaid, sendReminder, invoicedIds, sendInvoice, rules, toggleRule,
      blocks, blockIron, clearIron, visits, routeTightened, tightenRoute, stormMode, setStormMode, stormCalls, logStormCall, markEtaSent, dispatchStorm,
      leads, addLead, leadContact, textBackLead, bookVisit, crewField, crewOnline, crewQueue, crewView, crewAct, setCrewOnline, qbo, syncQbo, hub, hubSign, hubReply, hubPay, hubRate, hubFeedbackNote, hubPostReview, feedback, missedCall, setMissedCall,
      addonSettings, setAddonSettings, changeOrders, approveAddon, confirmAddon, declineAddon,
      crewUnread, markCrewSeen, crewSay, flagEquip, equipFlags, clearEquipFlag,
      reviewsQueued, toasts, toast, resetDemo: onReset,
    }),
    [mode, nav, go, drawer, openJob, openClient, closeDrawer, estimateOpen, setEstimateOpen, estimateSeed, openEstimate, notes, addNote, nudges, sendNudge, pruneReminderOff, togglePruneReminder, addEstimate, sendQuote, signOnSite, estimateFromLead, approveQuote, scheduleQuote, scheduleQuoteAt, slotFill, quotes, quote, setQuote, openQuote, newQuote, startQuoteFromLead, quotedLeadIds, convertQuote, jobs,
      toggleTask, swapDays, resolvedFix, onMyWay, finishJob, crewJobId, openCrewJob, enterCrew, paidIds, remindedIds,
      markPaid, sendReminder, invoicedIds, sendInvoice, rules, toggleRule, reviewsQueued, toasts, toast, onReset,
      blocks, blockIron, clearIron, visits, routeTightened, tightenRoute, stormMode, stormCalls, logStormCall, markEtaSent, dispatchStorm,
      leads, addLead, leadContact, textBackLead, bookVisit, crewField, crewOnline, crewQueue, crewView, crewAct, setCrewOnline, qbo, syncQbo, hub, hubSign, hubReply, hubPay, hubRate, hubFeedbackNote, hubPostReview, feedback, missedCall, setMissedCall,
      addonSettings, setAddonSettings, changeOrders, approveAddon, confirmAddon, declineAddon,
      crewUnread, markCrewSeen, crewSay, flagEquip, equipFlags, clearEquipFlag],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}

/** The unified work rows and the client directory built from them. */
export function useWork() {
  const { jobs, quotes, paidIds, quotedLeadIds, invoicedIds, leads } = useStore();
  return useMemo(() => {
    const work = buildWork({ jobs, quotes, paidIds, quotedLeadIds, invoicedIds, leads });
    return { work, clients: buildClients(work) };
  }, [jobs, quotes, paidIds, quotedLeadIds, invoicedIds, leads]);
}

/** The first equipment conflict on the board, its suggested day swap, and one-click resolve / undo. */
export function useConflict() {
  const { jobs, blocks, swapDays, resolvedFix, setResolvedFix, toast } = useStore();
  return useMemo(() => {
    const week = boardJobs(jobs);
    const conflicts = findConflicts(week, blocks);
    const conflict = conflicts[0];
    const fix = conflict ? suggestFix(week, conflict, blocks) : null;
    const resolve = () => {
      if (!fix) return;
      const text = describeFix(week, fix);
      swapDays(fix.crew, fix.from, fix.to);
      setResolvedFix({ ...fix, text });
      toast(conflict?.maintenance ? "Conflict cleared · homeowner texted the new day" : "Conflict cleared · both homeowners texted");
    };
    const undo = () => {
      if (!resolvedFix) return;
      swapDays(resolvedFix.crew, resolvedFix.from, resolvedFix.to);
      setResolvedFix(null);
      toast("Swap undone", "info");
    };
    return { week, conflicts, conflict, fix, resolvedFix, resolve, undo };
  }, [jobs, blocks, swapDays, resolvedFix, setResolvedFix, toast]);
}

// ── A hydration-safe ticking clock (seconds). 0 on the server. ──

let appStart = 0;
const subscribe = (cb: () => void) => {
  if (!appStart) appStart = Date.now();
  const t = setInterval(cb, 1000);
  return () => clearInterval(t);
};
const getNow = () => Math.floor(Date.now() / 1000);
const getServerNow = () => 0;

const minutesOn = (job: Job, now: number) => {
  if (job.onsiteAt) return now ? Math.max(0, Math.floor((now * 1000 - job.onsiteAt) / 60000)) : 0;
  const base = job.onsiteBaseMin ?? 0;
  if (!now || !appStart) return base;
  return base + Math.max(0, Math.floor((now * 1000 - appStart) / 60000));
};

/** Seconds since the epoch, ticking once a second. 0 on the server and during hydration. */
export const useNow = () => useSyncExternalStore(subscribe, getNow, getServerNow);

/** Minutes a job has been inside its geofence. */
export function useOnsiteMinutes(job: Job | undefined): number {
  const now = useNow();
  return job ? minutesOn(job, now) : 0;
}

export interface Overrun {
  job: Job;
  hours: number;
  /** Actual over quoted, e.g. 1.26. */
  ratio: number;
}

/** Jobs on this week's board whose geofence hours have passed 120% of the quote. */
export function useOverruns(): Overrun[] {
  const { jobs } = useStore();
  const now = useNow();
  return boardJobs(jobs).flatMap((job) => {
    const hours = job.status === "complete" ? (job.actualHrs ?? 0) : job.status === "onsite" ? minutesOn(job, now) / 60 : 0;
    return isOverrun(hours, job.hours) ? [{ job, hours, ratio: hours / job.hours }] : [];
  });
}

export const fmtDuration = (min: number) => `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, "0")}m`;
