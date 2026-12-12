"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ArrowLeft, CalendarCheck, Camera, FileText, MapPin, MessageSquare, Mic, Navigation, Phone, Trees, UserPlus, WifiOff, X } from "lucide-react";
import { shrinkImage } from "@/lib/address";
import { COMPANY, SALES, TODAY, sitePhoto, slug, usd, type EstimateVisit } from "@/lib/data";
import { HUB_HOST, LEAD_NEEDS, hubPath, type LeadNeed } from "@/lib/hub";
import { calcQuote, type QuoteState } from "@/lib/quote";
import { NUDGE_CAP, useStore } from "@/lib/store";
import { followUpDue, isOpenQuote, kUsd, salesStats } from "@/lib/sales";
import { BLANK, CARD, EYEBROW, INPUT, PRIMARY, QUIET, Quoter, type Who } from "./SalesQuote";
import { DrawnCheck, SPRING, cx } from "./ui";

// The estimator's phone. Everything here is about the yard in front of him: who is next, what
// it costs the homeowner, and whether the price is safe to send. Company financials never load
// into this view; pricing protection shows up only as a three-state guardrail.

type Tab = "today" | "quote" | "quotes" | "lead";
type QuoteFilter = "all" | "due";

const TABS: { key: Tab; label: string; icon: typeof MapPin }[] = [
  { key: "today", label: "Today", icon: MapPin },
  { key: "quote", label: "Quote", icon: Mic },
  { key: "quotes", label: "Quotes", icon: FileText },
  { key: "lead", label: "+ Lead", icon: UserPlus },
];

const tel = (phone: string) => phone.replace(/[^\d+]/g, "");
const mapsUrl = (address: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${address}, ${COMPANY.town}`)}`;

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
  const [filter, setFilter] = useState<QuoteFilter>("all");
  const { quotes } = useStore();
  const open = quotes.filter(isOpenQuote).length;
  const showQuotes = (f: QuoteFilter) => { setFilter(f); setTab("quotes"); };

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
            <header className="shrink-0 bg-rail px-4 pb-3 pt-[calc(12px+env(safe-area-inset-top))] text-white" data-testid="sales-header">
              {/* The logo is the way back to the office during a demo; nothing else in the header leaves this view. */}
              <Link href="/" aria-label="ArborFleet Sales · switch to the office view" data-testid="sales-logo" className="flex w-fit max-w-full items-center gap-2.5 rounded-lg">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/10 text-sage"><Trees className="size-4" /></span>
                <span className="min-w-0 leading-tight">
                  <span className="block truncate text-sm font-semibold">ArborFleet Sales</span>
                  <span className="num block truncate text-xs text-sage">{SALES.name} · {TODAY.label}</span>
                </span>
              </Link>
            </header>

            <SalesToasts />

            <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-4">
              {tab === "today" && <Today onStart={startQuote} onQuotes={showQuotes} />}
              {tab === "quote" && <Quoter key={seed} who={who} onSent={() => { setWho(BLANK); setSeed((n) => n + 1); setTab("quotes"); }} />}
              {tab === "quotes" && <Quotes filter={filter} setFilter={setFilter} />}
              {tab === "lead" && <WalkIn onQuote={startQuote} />}
            </div>

            <nav className="grid shrink-0 grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]" aria-label="Sales" data-testid="sales-nav">
              {TABS.map((t) => {
                const on = t.key === tab;
                return (
                  <button key={t.key} type="button" aria-current={on ? "page" : undefined} data-sales-tab={t.key} onClick={() => (t.key === "quotes" ? showQuotes("all") : setTab(t.key))} className={cx("relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors", on ? "text-forest" : "text-muted hover:text-ink")}>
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

function Today({ onStart, onQuotes }: { onStart: (w: Who) => void; onQuotes: (f: QuoteFilter) => void }) {
  const { visits, leads, quotes, nudges } = useStore();
  const st = salesStats(quotes, nudges);
  const STAT = "flex min-w-0 flex-col justify-between px-2.5 py-2.5 text-left";
  const stops = visits.filter((v) => v.day === TODAY.dayIndex);
  const later = visits.filter((v) => v.day > TODAY.dayIndex).length;
  const leadFor = (v: EstimateVisit) => leads.find((l) => l.id === v.id || l.customer.name === v.client);

  return (
    <section aria-label="Today's estimate stops" data-testid="sales-today">
      <div className={cx(CARD, "mb-4 grid grid-cols-3 divide-x divide-line overflow-hidden")} aria-label="My numbers" data-testid="sales-stats">
        <div className={STAT} data-testid="stat-won">
          <span className="truncate text-[10px] font-medium uppercase tracking-[0.06em] text-faint">Won (30d)</span>
          <span className="num mt-1 text-[19px] font-semibold leading-none tracking-tight">{kUsd(st.wonTotal)}</span>
          <span className="num mt-1.5 truncate text-[11px] text-muted">{st.won} won · {Math.round(st.closeRate * 100)}%</span>
        </div>
        <button type="button" onClick={() => onQuotes("all")} className={cx(STAT, "transition-colors hover:bg-canvas")} data-testid="stat-open">
          <span className="truncate text-[10px] font-medium uppercase tracking-[0.06em] text-faint">Open Quotes</span>
          <span className="num mt-1 text-[19px] font-semibold leading-none tracking-tight">{st.open}</span>
          <span className="num mt-1.5 truncate text-[11px] text-muted">{kUsd(st.pipeline)} pipeline</span>
        </button>
        <button type="button" onClick={() => onQuotes("due")} className={cx(STAT, "transition-colors hover:bg-canvas")} data-testid="stat-due">
          <span className="truncate text-[10px] font-medium uppercase tracking-[0.06em] text-faint">Follow-Ups Due</span>
          <span className={cx("num mt-1 text-[19px] font-semibold leading-none tracking-tight", st.due > 0 && "text-amber-ink")}>{st.due}</span>
          <span className="mt-1.5 truncate text-[11px] text-muted">{st.due ? "Tap to nudge" : "All caught up"}</span>
        </button>
      </div>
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
      <p className="mt-6 text-center"><Link href="/" data-testid="sales-office-link" className="inline-flex items-center gap-1 text-xs text-faint underline-offset-4 hover:text-muted hover:underline"><ArrowLeft className="size-3" />Switch to Office view</Link></p>
    </section>
  );
}

// ── Open quotes ──────────────────────────────────────────────

function Quotes({ filter, setFilter }: { filter: QuoteFilter; setFilter: (f: QuoteFilter) => void }) {
  const { quotes, nudges, sendNudge, addNote, scheduleQuote, toast } = useStore();
  const unsigned = quotes.filter(isOpenQuote).reverse();
  const due = unsigned.filter((q) => followUpDue(q, nudges));
  const ready = quotes.filter((q) => q.sent && q.approved && !q.convertedJobId).reverse();
  const open = filter === "due" ? due : [...unsigned, ...ready];
  const booked = quotes.filter((q) => q.convertedJobId && q.created === "Today").reverse();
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
      <h1 className="mt-1 text-xl font-semibold tracking-tight">{unsigned.length} open {unsigned.length === 1 ? "quote" : "quotes"}</h1>
      <div className="mt-3 flex gap-2" role="radiogroup" aria-label="Filter quotes" data-testid="quotes-filter">
        {([["all", `All · ${unsigned.length + ready.length}`], ["due", `Follow-Ups Due · ${due.length}`]] as [QuoteFilter, string][]).map(([k, label]) => (
          <button key={k} type="button" role="radio" aria-checked={filter === k} data-filter={k} onClick={() => setFilter(k)} className={cx("num h-9 whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold ring-1 ring-inset transition-colors", filter === k ? "bg-rail text-white ring-rail" : "bg-white text-ink ring-line-strong hover:bg-canvas")}>{label}</button>
        ))}
      </div>
      <ul className="mt-3 space-y-3">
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
        {open.length === 0 && <li className={cx(CARD, "px-4 py-8 text-center text-sm text-muted")}>{filter === "due" ? "No follow-ups due. Nice." : "No open quotes. Go walk a yard."}</li>}
      </ul>

      {booked.length > 0 && (
        <>
          <h2 className="mt-6 text-[15px] font-semibold tracking-tight">Won · on the schedule</h2>
          <ul className="mt-2 space-y-2">
            {booked.map((q) => (
              <li key={q.id} className={cx(CARD, "flex items-center gap-3 px-4 py-3")} data-testid="sales-booked">
                <DrawnCheck />
                <span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-[14px] font-semibold">{q.customer.name}</span><span className="num block text-xs text-muted">{q.convertedJobId} · {/signed on site/i.test(q.sent ?? "") ? "signed in the driveway" : "on the board"}</span></span>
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
