"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, PhoneMissed, Star } from "lucide-react";
import { COMPANY, COMPETITORS, PRESENCE_FACTORS, RECENT_REVIEWS, usd } from "@/lib/data";
import { MISSED_CALLS, MISSED_CALL_TEMPLATE, PRIVATE_FEEDBACK_SEED, REVIEW_BASE } from "@/lib/hub";
import { useStore } from "@/lib/store";
import { Grow, Ring } from "./charts";
import { LeadFormModal } from "./LeadForm";
import { AnimatedNumber, Avatar, Btn, Card, CardHead, EASE, Eyebrow, Pill, Th, cx } from "./ui";

const SCORE = 78;

const FUNNEL = [
  { label: "Jobs finished", value: 31 },
  { label: "Review texts sent", value: 31 },
  { label: "Links tapped", value: 19 },
  { label: "5-star reviews", value: 14 },
];

const whole = (n: number) => String(Math.round(n));

function Stars({ n = 5 }: { n?: number }) {
  return (
    <span className="flex shrink-0 gap-0.5" role="img" aria-label={`${n} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cx("size-3", i <= n ? "fill-gold text-gold" : "fill-line-strong text-line-strong")} strokeWidth={0} />
      ))}
    </span>
  );
}

/** One figure in a card's headline strip. */
function Figure({ value, label, tone }: { value: React.ReactNode; label: string; tone?: string }) {
  return (
    <div className="min-w-0 px-5 py-3">
      <p className={cx("num whitespace-nowrap text-[22px] font-semibold leading-none tracking-tight", tone)}>{value}</p>
      <p className="mt-1.5 truncate text-xs text-muted">{label}</p>
    </div>
  );
}

const OWNER = COMPANY.owner.split(" ")[0];

export function Growth() {
  const { estimateFromLead, openJob, openClient, quotes, quotedLeadIds, leads, reviewsQueued, toast, feedback, missedCall, setMissedCall } = useStore();
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState(missedCall.template);
  const open = leads.filter((l) => !quotedLeadIds.includes(l.id));
  const leader = COMPETITORS[0];

  const posted = feedback.filter((f) => f.rating >= 4 && f.posted);
  const intercepted = feedback.filter((f) => f.rating < 4);
  const fiveStar = FUNNEL[3].value + posted.length;
  const funnel = FUNNEL.map((f, i) => (i === 3 ? { ...f, value: fiveStar } : f));
  const reviews = [...posted.map((f) => ({ name: f.client, job: f.job, text: f.text, when: "Just now", rating: f.rating })), ...RECENT_REVIEWS.map((r) => ({ ...r, rating: 5 }))].slice(0, 3);
  const recovered = MISSED_CALLS.filter((c) => c.replied);
  const dirty = draft.trim() !== missedCall.template && draft.trim().length > 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 items-stretch gap-4">
        {/* Missed-call text-back */}
        <Card className="flex min-w-0 flex-col overflow-hidden" label="Missed-call text-back">
          <CardHead
            title="Missed-Call Text-Back"
            meta="Auto-SMS when nobody picks up"
            right={
              <span className="flex items-center gap-2.5">
                <span className={cx("num text-xs font-semibold", missedCall.on ? "text-leaf" : "text-faint")} data-testid="missed-call-state">{missedCall.on ? "ON" : "OFF"}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={missedCall.on}
                  aria-label="Missed-call text-back"
                  onClick={() => { setMissedCall({ on: !missedCall.on }); toast(missedCall.on ? "Missed-call text-back off" : "Missed-call text-back on", missedCall.on ? "info" : "ok"); }}
                  className={cx("relative h-5 w-9 shrink-0 rounded-full transition-colors", missedCall.on ? "bg-forest" : "bg-line-strong")}
                >
                  <span className={cx("absolute left-0.5 top-0.5 size-4 rounded-full bg-white transition-transform", missedCall.on && "translate-x-4")} />
                </button>
              </span>
            }
          />
          <div className="grid grid-cols-3 divide-x divide-line/70 border-y border-line/70" data-testid="missed-call-stats">
            <Figure value={MISSED_CALLS.length} label="missed calls this week" />
            <Figure value={recovered.length} label="replied with photos" />
            <Figure value={usd(recovered.reduce((s, c) => s + (c.value ?? 0), 0))} label="pipeline recovered" tone="text-leaf" />
          </div>

          <div className={cx("px-5 pb-4 pt-3.5 transition-opacity", !missedCall.on && "opacity-55")}>
            <div className="flex items-baseline justify-between gap-3">
              <Eyebrow>Auto-text template</Eyebrow>
              <span className="num text-[11px] text-faint">{draft.length} characters · sends from (865) 555-0100</span>
            </div>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={3}
              aria-label="Missed-call auto-text template"
              className="mt-2 w-full resize-none rounded-lg bg-canvas/70 px-3 py-2.5 text-[13px] leading-relaxed text-ink outline-none ring-1 ring-line transition focus:bg-white focus:ring-2 focus:ring-forest/40"
            />
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="text-xs text-muted">{missedCall.on ? "Sent within 10 seconds of a missed call, 7a to 7p." : "Off: missed callers get no text."}</p>
              <span className="flex gap-1.5">
                {draft !== MISSED_CALL_TEMPLATE && <Btn size="xs" variant="ghost" onClick={() => { setDraft(MISSED_CALL_TEMPLATE); setMissedCall({ template: MISSED_CALL_TEMPLATE }); }}>Reset</Btn>}
                <Btn size="xs" variant="dark" disabled={!dirty} onClick={() => { setMissedCall({ template: draft.trim() }); setDraft(draft.trim()); toast("Auto-text template saved"); }}>{dirty ? "Save Template" : "Saved"}</Btn>
              </span>
            </div>
          </div>

          <div className="flex-1 border-t border-line/70">
            <Eyebrow className="px-5 pb-1 pt-3">Recent recoveries</Eyebrow>
            <ul>
              {MISSED_CALLS.map((c) => (
                <li key={c.who} className="flex items-center gap-3 px-5 py-2.5 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line/70">
                  <span className={cx("grid size-7 shrink-0 place-items-center rounded-lg", c.replied ? "bg-leaf/10 text-leaf" : "bg-warm text-muted")}><PhoneMissed className="size-3.5" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="num truncate text-[13px] font-medium leading-tight">{c.who}<span className="font-normal text-faint"> · {c.when}</span></p>
                    <p className="mt-0.5 truncate text-xs leading-tight text-muted">{c.outcome}</p>
                  </div>
                  <span className={cx("num shrink-0 text-[13px] font-medium", !c.value && "font-normal text-faint")}>{c.value ? usd(c.value) : "Waiting"}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>

        {/* After-photo review engine */}
        <Card className="flex min-w-0 flex-col overflow-hidden" label="After-photo review engine">
          <CardHead title="After-Photo Review Engine" meta="December" right={reviewsQueued > 0 ? <span className="num text-xs font-medium text-leaf">{reviewsQueued} more queued · sending 6:00 PM</span> : <span className="text-xs text-muted">Asks go out with the after photo</span>} />
          <div className="grid grid-cols-3 divide-x divide-line/70 border-y border-line/70" data-testid="review-stats">
            <Figure value={<AnimatedNumber value={REVIEW_BASE.count + posted.length} format={whole} />} label="new Google reviews" />
            <Figure value={<>{REVIEW_BASE.avg.toFixed(1)}<Star className="mb-1 ml-1 inline size-4 fill-gold text-gold" strokeWidth={0} /></>} label="average rating" />
            <Figure value={`${Math.round(REVIEW_BASE.photoShare * 100)}%`} label="photo-triggered" />
          </div>

          <Eyebrow className="px-5 pb-1 pt-3">Recent 5-star reviews</Eyebrow>
          <ul className="flex-1" data-testid="recent-reviews">
            <AnimatePresence initial={false}>
              {reviews.map((r) => (
                <motion.li key={r.name + r.job} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: EASE }} className="flex items-start gap-3 px-5 py-2.5 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line/70">
                  <Avatar name={r.name} className="mt-0.5 !size-7 !text-[10px]" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-[13px] leading-tight">
                      <span className="truncate font-semibold">{r.name}</span>
                      <Stars n={r.rating} />
                      <span className="num ml-auto shrink-0 text-[11px] text-faint">{r.when}</span>
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">“{r.text}”</p>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>

          <div className="border-t border-line/70 bg-canvas/50" data-testid="private-feedback">
            <div className="flex items-baseline justify-between gap-3 px-5 pb-1 pt-3">
              <Eyebrow>Private Owner Feedback</Eyebrow>
              <span className="num text-[11px] text-faint">{intercepted.length + 1} under 4★ · kept off Google</span>
            </div>
            <ul>
              {intercepted.map((f) => (
                <li key={f.key} className="flex items-center gap-3 px-5 py-2.5">
                  <span className="num grid h-7 w-9 shrink-0 place-items-center rounded-lg bg-danger-tint text-xs font-semibold text-over">{f.rating}★</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-[13px] font-medium leading-tight"><span className="truncate">{f.client}</span><Pill tone="bad">New · {OWNER} calls today</Pill></p>
                    <p className="mt-0.5 truncate text-xs leading-tight text-muted">{f.text ? `“${f.text}”` : "No comment left"} · {f.job}</p>
                  </div>
                  <Btn size="xs" onClick={() => openClient(f.clientId)}>Open Client</Btn>
                </li>
              ))}
              <li className={cx("flex items-center gap-3 px-5 py-2.5", intercepted.length > 0 && "border-t border-line/70")}>
                <span className="num grid h-7 w-9 shrink-0 place-items-center rounded-lg bg-warm text-xs font-semibold text-muted">{PRIVATE_FEEDBACK_SEED.rating}★</span>
                <div className="min-w-0 flex-1">
                  <p className="num truncate text-[13px] font-medium leading-tight">{PRIVATE_FEEDBACK_SEED.client}<span className="font-normal text-faint"> · {PRIVATE_FEEDBACK_SEED.when}</span></p>
                  <p className="mt-0.5 truncate text-xs leading-tight text-muted">“{PRIVATE_FEEDBACK_SEED.text}”</p>
                </div>
                <span className="num shrink-0 text-xs text-muted">{PRIVATE_FEEDBACK_SEED.status}</span>
              </li>
            </ul>
          </div>
        </Card>
      </div>

      {/* Inbound leads */}
      <Card className="overflow-hidden" label="Inbound leads">
        <CardHead title="Inbound Leads" meta={`${open.length} waiting · ${usd(open.reduce((s, l) => s + l.estValue, 0))}`} right={<Btn size="sm" variant="dark" onClick={() => setFormOpen(true)}><Camera className="size-3.5" />Open Lead Form</Btn>} />
        <table className="w-full text-[13px]">
          <thead>
            <tr>
              <Th className="!pt-1">Lead</Th>
              <Th className="!pt-1">Request</Th>
              <Th className="!pt-1">Source</Th>
              <Th className="!pt-1">Received</Th>
              <Th className="!pt-1" right>Est. Value</Th>
              <Th className="!pt-1" />
            </tr>
          </thead>
          <tbody>
            {leads.map((l) => {
              const quote = quotes.find((q) => q.leadId === l.id);
              const jobId = quote?.convertedJobId ?? quote?.id;
              return (
                <tr key={l.id} className="border-t border-line/70 transition-colors duration-150 hover:bg-canvas/60">
                  <td className="whitespace-nowrap px-5 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={l.customer.name} />
                      <div>
                        <p className="font-semibold leading-tight">{l.customer.name}</p>
                        <p className="num mt-0.5 text-xs leading-tight text-muted">{l.customer.address}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3 font-medium">{l.pin.title}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-muted">{l.source}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-muted">{l.received}</td>
                  <td className="num whitespace-nowrap px-5 py-3 text-right font-medium">{usd(l.estValue)}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-right">
                    {jobId ? (
                      <Btn size="xs" onClick={() => openJob(jobId)}>View Estimate</Btn>
                    ) : (
                      <Btn size="xs" variant="dark" onClick={() => { const id = estimateFromLead(l); toast(`Estimate ${id} created · ${l.customer.name}`); openJob(id); }}>Create Estimate</Btn>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      <div className="grid grid-cols-2 items-start gap-4">
        <Card className="flex min-w-0 flex-col overflow-hidden" label="Local Google presence">
          <CardHead title="Local Google Presence" meta="Maryville, TN" right={<Pill tone="warn">#3 of 4 locally</Pill>} />
          <div className="grid grid-cols-[148px_minmax(0,1fr)] items-center gap-7 px-5 pb-5 pt-1">
            <Ring value={SCORE / 100} size={148} stroke={12} color="url(#presence-ring)" track="rgb(233 229 216 / 0.8)" delay={0.15}>
              <span className="block text-center">
                <AnimatedNumber value={SCORE} format={whole} className="block text-[40px] font-semibold leading-none tracking-tight" />
                <span className="num mt-1 block text-xs text-faint">of 100</span>
              </span>
            </Ring>
            <svg width="0" height="0" className="absolute" aria-hidden>
              <defs>
                <linearGradient id="presence-ring" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#F5A524" />
                  <stop offset="0.55" stopColor="#27603F" />
                  <stop offset="1" stopColor="#1F4D35" />
                </linearGradient>
              </defs>
            </svg>
            <ul className="space-y-3">
              {PRESENCE_FACTORS.map((f, i) => (
                <li key={f.label}>
                  <div className="flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="whitespace-nowrap">{f.label}</span>
                    <span className="num font-semibold">{f.score}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-pill/70" title={f.note}>
                    <Grow frac={f.score / 100} delay={0.15 + i * 0.06} className={cx("rounded-full", f.score >= 75 ? "bg-forest" : "bg-gold")} />
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <table className="w-full flex-1 border-t border-line/70 text-[13px]">
            <thead>
              <tr>
                <Th className="w-8 !px-3 first:!pl-5">#</Th>
                <Th className="!px-3">Company</Th>
                <Th className="!px-3" right>Rating</Th>
                <Th className="!px-3 last:!pr-5" right>Score</Th>
              </tr>
            </thead>
            <tbody>
              {COMPETITORS.map((c, i) => (
                <tr key={c.name} className={cx("border-t border-line/70", c.you && "bg-leaf/[0.05]")}>
                  <td className="num px-3 py-2.5 first:pl-5 last:pr-5 text-faint">{i + 1}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 first:pl-5 last:pr-5">
                    <span className={cx(c.you && "font-semibold")}>{c.name}</span>
                    {c.you && <Pill tone="good" className="ml-2">You</Pill>}
                  </td>
                  <td className="num whitespace-nowrap px-3 py-2.5 first:pl-5 last:pr-5 text-right">
                    <Star className="mr-1 inline size-3 -translate-y-px fill-gold text-gold" strokeWidth={0} />{c.rating.toFixed(1)}
                    <span className="ml-1.5 text-xs text-faint">({c.reviews})</span>
                  </td>
                  <td className="px-3 py-2.5 first:pl-5 last:pr-5">
                    <div className="flex items-center justify-end gap-2.5">
                      <div className="h-1.5 w-14 shrink-0 overflow-hidden rounded-full bg-pill/70">
                        <Grow frac={c.score / 100} delay={0.2 + i * 0.05} className={cx("rounded-full", c.you ? "bg-leaf" : "bg-line-strong")} />
                      </div>
                      <span className="num w-6 text-right font-semibold">{c.score}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="num border-t border-line/70 px-5 py-3 text-xs text-muted">
            <span className="font-medium text-ink">{leader.score - SCORE} points</span> behind #1 · passing Foothills in ~5 weeks
          </p>
        </Card>

          <Card className="min-w-0 overflow-hidden" label="Review funnel">
            <CardHead title="Review Funnel" meta="December · job finished to Google review" right={<Pill tone="good">{Math.round((fiveStar / FUNNEL[0].value) * 100)}% convert</Pill>} />
            <ol className="space-y-2 px-5 pb-5 pt-1">
              {funnel.map((f, i) => {
                const last = i === funnel.length - 1;
                const step = i > 0 ? Math.round((f.value / funnel[i - 1].value) * 100) : null;
                return (
                  <li key={f.label} className="grid grid-cols-[132px_minmax(0,1fr)_44px] items-center gap-3">
                    <span className={cx("whitespace-nowrap text-[13px]", last ? "font-semibold" : "text-muted")}>{f.label}</span>
                    <span className="flex h-7 justify-center">
                      <motion.span
                        className={cx("flex h-full items-center justify-center rounded-lg text-xs font-semibold", last ? "bg-rail text-white" : "bg-forest text-white")}
                        style={{ opacity: last ? 1 : 0.55 + i * 0.15 }}
                        initial={{ width: "0%" }}
                        animate={{ width: `${(f.value / FUNNEL[0].value) * 100}%` }}
                        transition={{ duration: 0.6, ease: EASE, delay: 0.1 + i * 0.08 }}
                      >
                        <AnimatedNumber value={f.value} format={whole} />
                      </motion.span>
                    </span>
                    <span className="num text-right text-xs text-faint">{step === null ? "" : `${step}%`}</span>
                  </li>
                );
              })}
            </ol>
          </Card>

      </div>

      <AnimatePresence>{formOpen && <LeadFormModal key="lead-form" onClose={() => setFormOpen(false)} />}</AnimatePresence>
    </div>
  );
}
