"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BellRing, CalendarDays, Camera, ChevronDown, ChevronRight, ExternalLink, FilePenLine, ListFilter, MessageSquareReply, Pencil, PhoneMissed, Star, TreeDeciduous } from "lucide-react";
import { COMPANY, COMPETITORS, PRESENCE_FACTORS, RECENT_REVIEWS, usd, type Lead } from "@/lib/data";
import { MISSED_CALLS, MISSED_CALL_TEMPLATE, PRIVATE_FEEDBACK_SEED, REVIEW_BASE } from "@/lib/hub";
import { NUDGE_CAP, useStore } from "@/lib/store";
import { Grow, Ring } from "./charts";
import { LeadFormModal } from "./LeadForm";
import { AnimatedNumber, Avatar, Btn, Card, CardHead, EASE, IconTile, PageHeader, Photo, Pill, TextAction, Th, Toggle, UTabs, cx } from "./ui";

const SCORE = 78;

const FUNNEL = [
  { label: "Jobs completed", value: 31 },
  { label: "Requests sent", value: 31 },
  { label: "Links opened", value: 19 },
  { label: "Google reviews", value: 14 },
];
const FUNNEL_FILL = ["bg-[#E1F0E7] text-ink", "bg-[#B4D6C1] text-ink", "bg-[#5A9E7A] text-white", "bg-emerald text-white"];
const FACTOR_LABEL = ["Review activity", "Profile photos", "Lead response time", "Service area coverage"];

const whole = (n: number) => String(Math.round(n));
type Tab = "leads" | "reviews" | "automations";

function Stars({ n = 5, className }: { n?: number; className?: string }) {
  return (
    <span className={cx("flex shrink-0 gap-0.5", className)} role="img" aria-label={`${n} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cx("size-3.5", i <= n ? "fill-gold text-gold" : "fill-line-strong text-line-strong")} strokeWidth={0} />
      ))}
    </span>
  );
}

/** One figure in a card's headline strip. */
function Figure({ value, label, tone }: { value: ReactNode; label: string; tone?: string }) {
  return (
    <div className="min-w-0 px-3 first:pl-0 md:px-5">
      <p className={cx("num whitespace-nowrap text-xl font-semibold leading-8 tracking-[-0.02em] md:text-2xl", tone)}>{value}</p>
      <p className="mt-0.5 truncate text-[13px] text-muted">{label}</p>
    </div>
  );
}

const OWNER = COMPANY.owner.split(" ")[0];

export function Growth() {
  const { intent, quotedLeadIds, leads } = useStore();
  const [tab, setTab] = useState<Tab>(intent?.growthTab ?? "leads");
  const [formOpen, setFormOpen] = useState(false);
  /** Local to this visit: the store has no field for it, and the ask already rides on the after photo. */
  const [withPhoto, setWithPhoto] = useState(true);
  const open = leads.filter((l) => !quotedLeadIds.includes(l.id));

  return (
    <div className="space-y-5">
      <PageHeader title="Growth">
        <span className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg border border-line-strong bg-white px-3 text-[13px] font-semibold text-ink max-md:hidden">
          <CalendarDays className="size-4 text-muted" strokeWidth={1.75} />December 2026<ChevronDown className="ml-3 size-4 text-muted" />
        </span>
        <Btn size="md" onClick={() => setFormOpen(true)}><ExternalLink className="size-4" strokeWidth={1.9} />Open lead form</Btn>
      </PageHeader>

      <UTabs<Tab>
        label="Growth sections"
        value={tab}
        onChange={setTab}
        items={[
          { key: "leads", label: "Lead inbox", count: open.length },
          { key: "reviews", label: "Reviews & visibility" },
          { key: "automations", label: "Automations" },
        ]}
      />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} className="space-y-4" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.22, ease: EASE } }} exit={{ opacity: 0, transition: { duration: 0.08 } }}>
          {tab === "leads" && <LeadTab open={open} />}
          {tab === "reviews" && <ReviewsTab withPhoto={withPhoto} setWithPhoto={setWithPhoto} />}
          {tab === "automations" && <AutomationsTab withPhoto={withPhoto} setWithPhoto={setWithPhoto} />}
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>{formOpen && <LeadFormModal key="lead-form" onClose={() => setFormOpen(false)} />}</AnimatePresence>
    </div>
  );
}

// ── Lead inbox ───────────────────────────────────────────────

function LeadTab({ open }: { open: Lead[] }) {
  const { openEstimate, openJob, quotes, leads, toast } = useStore();
  const firstOpen = open[0]?.id;
  return (
    <>
      <Card className="overflow-hidden" label="Inbound leads">
        <CardHead
          title="Inbound leads"
          meta={<Pill tone="good" className="translate-y-[-1px]">{usd(open.reduce((s, l) => s + l.estValue, 0))} potential</Pill>}
          className="!min-h-[60px]"
          right={<Btn size="md" className="max-md:hidden" onClick={() => toast("Showing every lead, newest first", "info")}><ListFilter className="size-4" strokeWidth={1.9} />Filter</Btn>}
        />
        <ul className="divide-y divide-line border-t border-line md:hidden" data-testid="lead-cards">
          {leads.map((l) => {
            const quote = quotes.find((q) => q.leadId === l.id);
            const jobId = quote?.convertedJobId ?? quote?.id;
            return (
              <li key={l.id} className="px-4 py-3.5">
                <div className="flex items-start gap-3">
                  <Photo client={l.customer.name} kind={l.pin.kind} src={l.photoUrl} className="size-14" />
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-sm font-semibold">{l.customer.name}</span>
                      <span className="num shrink-0 text-sm font-semibold">{usd(l.estValue)}</span>
                    </p>
                    <p className="mt-1 truncate text-[13px] font-medium">{l.pin.title}</p>
                    <p className="num mt-1 truncate text-xs text-muted">{l.customer.address} · {l.received}</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-xs text-muted">{l.source}</span>
                  {jobId ? (
                    <Btn size="sm" onClick={() => openJob(jobId)}>View estimate</Btn>
                  ) : (
                    <Btn size="sm" variant={l.id === firstOpen ? "dark" : "outline"} onClick={() => openEstimate({ leadId: l.id })}><FilePenLine className="size-3.5" strokeWidth={1.9} />Build estimate</Btn>
                  )}
                </div>
              </li>
            );
          })}
          {leads.length === 0 && <li className="px-4 py-10 text-center text-[13px] text-muted">No leads yet. Share the lead form to start the inbox.</li>}
        </ul>
        <table className="hidden w-full text-[13px] md:table">
          <thead>
            <tr className="border-y border-line bg-canvas/70">
              <Th>Property &amp; contact</Th>
              <Th>Service request</Th>
              <Th>Lead source</Th>
              <Th>Received</Th>
              <Th right>Est. value</Th>
              <Th className="w-[180px]" />
            </tr>
          </thead>
          <tbody>
            {leads.map((l) => {
              const quote = quotes.find((q) => q.leadId === l.id);
              const jobId = quote?.convertedJobId ?? quote?.id;
              return (
                <tr key={l.id} className="border-b border-line transition-colors duration-150 last:border-b-0 hover:bg-canvas/60">
                  <td className="whitespace-nowrap px-5 py-2.5">
                    <div className="flex items-center gap-3.5">
                      <Photo client={l.customer.name} kind={l.pin.kind} src={l.photoUrl} className="size-12" />
                      <div>
                        <p className="text-sm font-semibold leading-tight">{l.customer.name}</p>
                        <p className="num mt-1 text-xs leading-tight text-muted">{l.customer.address}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-2.5 text-sm font-semibold">{l.pin.title}</td>
                  <td className="whitespace-nowrap px-5 py-2.5 text-muted">{l.source}</td>
                  <td className="num whitespace-nowrap px-5 py-2.5 text-muted">{l.received}</td>
                  <td className="num whitespace-nowrap px-5 py-2.5 text-right text-sm font-semibold">{usd(l.estValue)}</td>
                  <td className="whitespace-nowrap px-5 py-2.5 text-right">
                    {jobId ? (
                      <Btn size="md" onClick={() => openJob(jobId)}>View estimate</Btn>
                    ) : (
                      <Btn size="md" variant={l.id === firstOpen ? "dark" : "outline"} onClick={() => openEstimate({ leadId: l.id })}><FilePenLine className="size-4" strokeWidth={1.9} />Build estimate</Btn>
                    )}
                  </td>
                </tr>
              );
            })}
            {leads.length === 0 && <tr><td colSpan={6} className="px-5 py-10 text-center text-muted">No leads yet. Share the lead form to start the inbox.</td></tr>}
          </tbody>
        </table>
      </Card>

      <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2">
        <MissedCallCard />
        <Card className="flex min-w-0 flex-col" label="Recent missed calls">
          <CardHead title="Recent missed calls" className="!min-h-[60px] border-b border-line" right={<TextAction onClick={() => toast(`${MISSED_CALLS.length} missed calls in the last 7 days`, "info")}>View all</TextAction>} />
          <ul className="flex flex-1 flex-col divide-y divide-line px-4 md:px-5">
            {MISSED_CALLS.map((c) => (
              <li key={c.who} className="flex flex-1 items-center gap-3.5 py-3">
                <IconTile tone={c.replied ? "green" : "amber"}>{c.replied ? <MessageSquareReply strokeWidth={1.75} /> : <PhoneMissed strokeWidth={1.75} />}</IconTile>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold leading-tight">{c.who}</p>
                  <p className="mt-1 truncate text-[13px] leading-tight text-muted">{c.outcome}</p>
                </div>
                <span className="num w-[92px] shrink-0 whitespace-nowrap text-[13px] text-muted max-md:hidden">{c.when}</span>
                <span className="flex shrink-0 justify-end md:w-[76px]">
                  {c.value ? <span className="num text-sm font-semibold text-emerald">{usd(c.value)}</span> : <Pill tone="orange">Waiting</Pill>}
                </span>
                <ChevronRight className="size-4 shrink-0 text-faint max-md:hidden" />
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}

function MissedCallCard() {
  const { missedCall, setMissedCall, toast } = useStore();
  const [draft, setDraft] = useState(missedCall.template);
  const [editing, setEditing] = useState(false);
  const recovered = MISSED_CALLS.filter((c) => c.replied);
  const dirty = draft.trim() !== missedCall.template && draft.trim().length > 0;
  return (
    <Card className="flex min-w-0 flex-col" label="Missed-call text back">
      <CardHead
        title="Missed-call text back"
        className="!min-h-[60px] border-b border-line"
        right={
          <span className="flex items-center gap-2.5">
            <span className={cx("num text-xs font-semibold", missedCall.on ? "text-emerald" : "text-faint")} data-testid="missed-call-state">{missedCall.on ? "ON" : "OFF"}</span>
            <Toggle on={missedCall.on} label="Missed-call text back" onChange={(on) => { setMissedCall({ on }); toast(on ? "Missed-call text back on" : "Missed-call text back off", on ? "ok" : "info"); }} />
          </span>
        }
      />
      <div className="flex flex-1 flex-col px-4 pb-4 pt-4 md:px-5">
        <div className="grid grid-cols-3 divide-x divide-line" data-testid="missed-call-stats">
          <Figure value={MISSED_CALLS.length} label="Missed calls" />
          <Figure value={recovered.length} label="Photo replies" />
          <Figure value={usd(recovered.reduce((s, c) => s + (c.value ?? 0), 0))} label="Recovered leads" tone="text-emerald" />
        </div>

        <div className={cx("mt-4 flex-1 transition-opacity", !missedCall.on && "opacity-55")}>
          {editing ? (
            <div>
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={3}
                autoFocus
                aria-label="Missed-call auto-text template"
                className="w-full resize-none rounded-lg border border-line-strong bg-white px-3.5 py-3 text-sm leading-relaxed text-ink outline-none transition focus:border-emerald focus:ring-2 focus:ring-emerald/20"
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="num text-xs text-muted">{draft.length} characters · sends from 865-555-0100</span>
                <span className="flex gap-1.5">
                  {draft !== MISSED_CALL_TEMPLATE && <Btn size="xs" variant="ghost" onClick={() => { setDraft(MISSED_CALL_TEMPLATE); setMissedCall({ template: MISSED_CALL_TEMPLATE }); }}>Reset</Btn>}
                  <Btn size="xs" variant="ghost" onClick={() => { setDraft(missedCall.template); setEditing(false); }}>Cancel</Btn>
                  <Btn size="xs" variant="dark" disabled={!dirty} onClick={() => { setMissedCall({ template: draft.trim() }); setDraft(draft.trim()); setEditing(false); toast("Auto-text template saved"); }}>{dirty ? "Save template" : "Saved"}</Btn>
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-canvas px-4 py-3.5">
              <p className="text-sm leading-relaxed text-ink" data-testid="missed-call-template">{missedCall.template}</p>
              <p className="num mt-2.5 flex items-center gap-1.5 text-xs text-muted"><BellRing className="size-3.5" strokeWidth={1.75} />{missedCall.on ? "Sent after 10 seconds · 7 AM to 7 PM" : "Off: missed callers get no text"}</p>
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between">
          <span className="text-[13px] text-muted">Last 7 days</span>
          {!editing && (
            <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-emerald hover:underline hover:underline-offset-4">
              Edit message<Pencil className="size-3.5" strokeWidth={1.9} />
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}

// ── Reviews & visibility ─────────────────────────────────────

interface PhotoAsk {
  withPhoto: boolean;
  setWithPhoto: (on: boolean) => void;
}

function ReviewsTab({ withPhoto, setWithPhoto }: PhotoAsk) {
  const { openClient, reviewsQueued, toast, feedback } = useStore();
  const posted = feedback.filter((f) => f.rating >= 4 && f.posted);
  const intercepted = feedback.filter((f) => f.rating < 4);
  const funnel = FUNNEL.map((f, i) => (i === 3 ? { ...f, value: f.value + posted.length } : f));
  const reviews = [...posted.map((f) => ({ name: f.client, job: f.job, text: f.text, when: "Just now", rating: f.rating })), ...RECENT_REVIEWS.map((r) => ({ ...r, rating: 5 }))].slice(0, 3);
  const rank = COMPETITORS.findIndex((c) => c.you) + 1;

  return (
    <>
      <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2">
        <Card className="min-w-0" label="Local search visibility">
          <CardHead title="Local search visibility" className="!min-h-[60px]" right={<Pill tone="orange">#{rank} in {COMPANY.town.split(",")[0]}</Pill>} />
          <div className="grid grid-cols-1 items-center justify-items-center gap-6 px-4 pb-6 pt-2 md:grid-cols-[172px_minmax(0,1fr)] md:justify-items-stretch md:gap-9 md:px-5">
            <Ring value={SCORE / 100} size={172} stroke={13} color="#146C43" track="#E7F0EB" delay={0.15}>
              <span className="block text-center">
                <AnimatedNumber value={SCORE} format={whole} className="block text-[44px] font-semibold leading-none tracking-[-0.02em]" />
                <span className="num mt-1.5 block text-[13px] text-muted">out of 100</span>
              </span>
            </Ring>
            <ul className="w-full space-y-4">
              {PRESENCE_FACTORS.map((f, i) => (
                <li key={f.label} title={f.note}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="whitespace-nowrap">{FACTOR_LABEL[i] ?? f.label}</span>
                    <span className="num font-semibold">{f.score}</span>
                  </div>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-pill">
                    <Grow frac={f.score / 100} delay={0.15 + i * 0.06} className={cx("rounded-full", f.score >= 75 ? "bg-emerald" : "bg-[#DE8F4B]")} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Card>

        <Card className="flex min-w-0 flex-col" label="Review requests">
          <CardHead title="Review requests" className="!min-h-[60px]" right={<Pill tone="good">{Math.round((funnel[3].value / funnel[0].value) * 100)}% conversion</Pill>} />
          <ol className="flex-1 space-y-3 px-4 pb-4 pt-2 md:px-5" data-testid="review-stats">
            {funnel.map((f, i) => (
              <li key={f.label} className="grid grid-cols-[112px_minmax(0,1fr)_40px] items-center gap-3 md:grid-cols-[124px_minmax(0,1fr)_44px] md:gap-4">
                <span className={cx("whitespace-nowrap text-sm", i === funnel.length - 1 && "font-semibold")}>{f.label}</span>
                <span className="block h-7">
                  <motion.span className={cx("flex h-full items-center rounded-md px-3 text-[13px] font-semibold", FUNNEL_FILL[i])} initial={{ width: "0%" }} animate={{ width: `${Math.min(1, f.value / funnel[0].value) * 100}%` }} transition={{ duration: 0.6, ease: EASE, delay: 0.1 + i * 0.08 }}>
                    <AnimatedNumber value={f.value} format={whole} />
                  </motion.span>
                </span>
                <span className="num text-right text-[13px] text-muted">{Math.round((f.value / funnel[0].value) * 100)}%</span>
              </li>
            ))}
          </ol>
          <div className="mx-4 flex items-center gap-2.5 border-t border-line py-3.5 md:mx-5">
            <Camera className="size-4 shrink-0 text-emerald" strokeWidth={1.75} />
            <span className="min-w-0 flex-1 text-sm font-medium md:truncate">Send requests with the final job photo</span>
            {reviewsQueued > 0 && <span className="num shrink-0 text-xs font-medium text-emerald max-md:hidden">{reviewsQueued} queued · 6:00 PM</span>}
            <Toggle on={withPhoto} label="Send requests with the final job photo" onChange={(on) => { setWithPhoto(on); toast(on ? "Review requests go out with the final job photo" : "Review requests go out without a photo", on ? "ok" : "info"); }} />
          </div>
        </Card>

        <Card className="min-w-0 overflow-hidden" label="Local competitors">
          <CardHead title="Local competitors" className="!min-h-[60px]" right={<span className="text-[13px] text-muted">Maryville, Tennessee</span>} />
          <table className="w-full text-sm max-md:[&_td:first-child]:pl-4 max-md:[&_td:last-child]:pr-4 max-md:[&_td:nth-child(4)]:hidden max-md:[&_th:first-child]:w-10 max-md:[&_th:first-child]:pl-4 max-md:[&_th:last-child]:pr-4 max-md:[&_th:nth-child(4)]:hidden">
            <thead>
              <tr className="border-y border-line bg-canvas/70">
                <Th className="w-16">Rank</Th>
                <Th className="!px-3">Company</Th>
                <Th className="!px-3" right>Rating</Th>
                <Th className="!px-3" right>Reviews</Th>
                <Th right>Score</Th>
              </tr>
            </thead>
            <tbody>
              {COMPETITORS.map((c, i) => (
                <tr key={c.name} className={cx("border-b border-line last:border-b-0", c.you && "bg-tint/60")}>
                  <td className="num px-5 py-3.5 text-muted">{i + 1}</td>
                  <td className="px-3 py-3.5 md:whitespace-nowrap">
                    <span className={cx(c.you && "font-semibold text-emerald")}>{c.name}</span>
                    {c.you && <Pill tone="good" className="ml-2 md:ml-3">You</Pill>}
                  </td>
                  <td className="num whitespace-nowrap px-3 py-3.5 text-right font-medium"><Star className="mr-1.5 inline size-3.5 -translate-y-px fill-gold text-gold" strokeWidth={0} />{c.rating.toFixed(1)}</td>
                  <td className="num px-3 py-3.5 text-right text-muted">{c.reviews}</td>
                  <td className={cx("num px-5 py-3.5 text-right font-semibold", c.you && "text-emerald")}>{c.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card className="flex min-w-0 flex-col" label="Recent reviews">
          <CardHead
            title="Recent reviews"
            className="!min-h-[60px] border-b border-line"
            right={<span className="num flex items-center gap-2 text-[13px] md:gap-3"><Stars /><span className="whitespace-nowrap"><span className="font-semibold">{REVIEW_BASE.avg.toFixed(1)}</span><span className="text-muted"> · {REVIEW_BASE.count + posted.length} new</span><span className="text-muted max-md:hidden"> reviews</span></span></span>}
          />
          <ul className="flex flex-1 flex-col divide-y divide-line px-4 md:px-5" data-testid="recent-reviews">
            <AnimatePresence initial={false}>
              {reviews.map((r) => (
                <motion.li key={r.name + r.job} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: EASE }} className="flex flex-1 items-start gap-3.5 py-3.5">
                  <Avatar name={r.name} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2.5 text-sm leading-tight">
                      <span className="truncate font-semibold">{r.name}</span>
                      <Stars n={r.rating} />
                      <span className="num ml-auto shrink-0 text-xs text-muted">{r.when}</span>
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-muted">{r.text}</p>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </Card>
      </div>

      <Card label="Private owner feedback" className="overflow-hidden" >
        <div data-testid="private-feedback">
          <CardHead title="Private owner feedback" meta={<span className="text-[13px] text-muted">{intercepted.length + 1} under 4★ · kept off Google</span>} className="border-b border-line" />
          <ul className="divide-y divide-line">
            {intercepted.map((f) => (
              <li key={f.key} className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-3 md:flex-nowrap md:px-5">
                <span className="num grid h-8 w-10 shrink-0 place-items-center rounded-lg bg-danger-tint text-xs font-semibold text-over">{f.rating}★</span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold leading-tight"><span className="truncate">{f.client}</span><Pill tone="bad">New · {OWNER} calls today</Pill></p>
                  <p className="mt-1 truncate text-[13px] leading-tight text-muted">{f.text ? `“${f.text}”` : "No comment left"} · {f.job}</p>
                </div>
                <Btn size="sm" onClick={() => openClient(f.clientId)}>Open client</Btn>
              </li>
            ))}
            <li className="flex flex-wrap items-center gap-x-3.5 gap-y-1 px-4 py-3 md:flex-nowrap md:px-5">
              <span className="num grid h-8 w-10 shrink-0 place-items-center rounded-lg bg-warm text-xs font-semibold text-muted">{PRIVATE_FEEDBACK_SEED.rating}★</span>
              <div className="min-w-0 flex-1">
                <p className="num truncate text-sm font-semibold leading-tight">{PRIVATE_FEEDBACK_SEED.client}<span className="font-normal text-muted"> · {PRIVATE_FEEDBACK_SEED.when}</span></p>
                <p className="mt-1 truncate text-[13px] leading-tight text-muted">“{PRIVATE_FEEDBACK_SEED.text}”</p>
              </div>
              <span className="num shrink-0 text-[13px] text-muted max-md:pl-[54px] max-md:text-xs">{PRIVATE_FEEDBACK_SEED.status}</span>
            </li>
          </ul>
        </div>
      </Card>
    </>
  );
}

// ── Automations ──────────────────────────────────────────────

function AutomationsTab({ withPhoto, setWithPhoto }: PhotoAsk) {
  const { missedCall, setMissedCall, toast, pruneReminderOff, nudges } = useStore();
  const sent = Object.values(nudges).reduce((s, n) => s + n, 0);
  const rows: { key: string; icon: ReactNode; tone: "green" | "blue" | "amber" | "violet"; title: string; body: string; stat: string; control: ReactNode }[] = [
    {
      key: "missed",
      icon: <PhoneMissed strokeWidth={1.75} />,
      tone: "amber",
      title: "Missed-call text back",
      body: "Texts a missed caller within 10 seconds asking for a photo and address, 7 AM to 7 PM.",
      stat: `${MISSED_CALLS.filter((c) => c.replied).length} of ${MISSED_CALLS.length} replied this week`,
      control: <Toggle on={missedCall.on} label="Missed-call text back automation" onChange={(on) => { setMissedCall({ on }); toast(on ? "Missed-call text back on" : "Missed-call text back off", on ? "ok" : "info"); }} />,
    },
    {
      key: "review",
      icon: <Camera strokeWidth={1.75} />,
      tone: "green",
      title: "Review request with the final job photo",
      body: "When a crew attaches the after photo, the homeowner gets it with a review link at 6:00 PM. Under four stars stays private.",
      stat: `${Math.round(REVIEW_BASE.photoShare * 100)}% of reviews follow a photo`,
      control: <Toggle on={withPhoto} label="Review request with the final job photo" onChange={(on) => { setWithPhoto(on); toast(on ? "Review requests go out with the final job photo" : "Review requests go out without a photo", on ? "ok" : "info"); }} />,
    },
    {
      key: "prune",
      icon: <TreeDeciduous strokeWidth={1.75} />,
      tone: "blue",
      title: "3-year re-prune reminders",
      body: "Every completed pruning job schedules a reminder text three years out. Switch one off from its job drawer.",
      stat: pruneReminderOff.length ? `${pruneReminderOff.length} switched off by the office` : "On for every pruned tree",
      control: <Pill tone="good">Always on</Pill>,
    },
    {
      key: "nudge",
      icon: <BellRing strokeWidth={1.75} />,
      tone: "violet",
      title: "Quote nudges",
      body: `One-click follow-up on an unsigned estimate, with the homeowner's link. Capped at ${NUDGE_CAP} per quote so nobody gets pestered.`,
      stat: `${sent} sent so far · max ${NUDGE_CAP} per quote`,
      control: <Pill>1-click · manual</Pill>,
    },
  ];
  return (
    <Card label="Automations">
      <CardHead title="Automations" meta={<span className="text-[13px] text-muted">What ArborFleet sends for you</span>} className="border-b border-line" />
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.key} className="flex items-start gap-3.5 px-4 py-4 md:items-center md:gap-4 md:px-5">
            <IconTile tone={r.tone}>{r.icon}</IconTile>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-tight">{r.title}</p>
              <p className="mt-1 text-[13px] leading-snug text-muted">{r.body}</p>
              <p className="num mt-1.5 text-xs font-medium text-ink md:hidden">{r.stat}</p>
            </div>
            <span className="num w-[220px] shrink-0 text-right text-[13px] text-muted max-md:hidden">{r.stat}</span>
            <span className="flex shrink-0 justify-end md:w-[104px]">{r.control}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
