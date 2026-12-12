"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { COLLECTED_7D, DAYS, EQUIPMENT, MONTHLY_TREND, SCORE_ROWS, TODAY, WEEKLY_TREND, equipName, hrs, lastName, pct, pct0, usd, type EquipId, type Job, type TrendPoint } from "@/lib/data";
import { WEEK, boardJobs, openLeads } from "@/lib/insights";
import { useConflict, useOnsiteMinutes, useOverruns, useStore, useWork } from "@/lib/store";
import { backlogOf, kUsd, openDays, readyToSchedule, total, unpaidWork, unsignedQuotes } from "@/lib/work";
import { Grow, TREND_COLORS, TrendBars } from "./charts";
import { AnimatedNumber, Btn, CARD, CREW_BG, DrawnCheck, EASE, LiveDot, Rise, Stagger, Tabs, TextAction, cx } from "./ui";

// ── Financial hero ───────────────────────────────────────────

type Period = "7d" | "30d" | "ytd";

const PERIODS: { key: Period; label: string }[] = [
  { key: "7d", label: "7D" },
  { key: "30d", label: "30D" },
  { key: "ytd", label: "YTD" },
];

const sumOf = (rows: TrendPoint[], k: "revenue" | "net") => rows.reduce((s, r) => s + r[k], 0);
const last4 = WEEKLY_TREND.slice(-4);
const prior4 = WEEKLY_TREND.slice(-8, -4);
const beforeThisWeek = WEEKLY_TREND.slice(-5, -1);

/** `active` is how many of the trailing bars the headline figures cover; earlier bars are context and sit back. */
const STATS: Record<Period, { series: TrendPoint[]; unit: "week" | "month"; active: number; revenue: number; net: number; delta: number; versus: string; perHr: number }> = {
  "7d": {
    series: WEEKLY_TREND.slice(-8),
    unit: "week",
    active: 1,
    revenue: WEEK.revenue,
    net: WEEK.net,
    delta: WEEK.revenue / (sumOf(beforeThisWeek, "revenue") / beforeThisWeek.length) - 1,
    versus: "vs 4-wk avg",
    perHr: WEEK.net / WEEK.actual,
  },
  "30d": {
    series: WEEKLY_TREND,
    unit: "week",
    active: 4,
    revenue: sumOf(last4, "revenue"),
    net: sumOf(last4, "net"),
    delta: sumOf(last4, "revenue") / sumOf(prior4, "revenue") - 1,
    versus: "vs prior 30 days",
    perHr: 52,
  },
  ytd: {
    series: MONTHLY_TREND,
    unit: "month",
    active: MONTHLY_TREND.length,
    revenue: sumOf(MONTHLY_TREND, "revenue"),
    net: sumOf(MONTHLY_TREND, "net"),
    delta: 0.09,
    versus: "vs last year",
    perHr: 50,
  },
};

const headline = (n: number) => (n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(2)}M` : usd(n));

function FinancialHero() {
  const { go } = useStore();
  const [period, setPeriod] = useState<Period>("7d");
  const s = STATS[period];

  return (
    <Rise label="Revenue and net profit" className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[10px] bg-rail p-5 text-white">
      <div className="flex items-center justify-between gap-3">
        <h2 className="whitespace-nowrap text-[13px] font-medium text-sage">Revenue &amp; Real Net Profit <span className="text-sage/60">· after overhead</span></h2>
        <div className="flex items-center gap-2">
          <Tabs<Period> dark label="Timeframe" value={period} onChange={setPeriod} items={PERIODS} />
          <button
            onClick={() => go("reports", { report: "pnl" })}
            aria-label="Open Weekly P&L"
            title="Open Weekly P&L"
            className="grid size-[34px] place-items-center rounded-lg bg-white/[0.07] text-sage transition-colors hover:bg-white/[0.14] hover:text-white"
          >
            <ArrowUpRight className="size-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-end gap-12">
        <div>
          <p className="flex items-center gap-2 whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.07em] text-mist/80">
            <span className="size-2 rounded-[2px]" style={{ background: TREND_COLORS.revenue }} />Revenue
          </p>
          <p className="mt-2 flex items-baseline gap-2.5 whitespace-nowrap">
            <AnimatedNumber value={s.revenue} format={headline} className="text-[34px] font-semibold leading-none tracking-tight" />
            <span className="num text-[13px] font-medium text-sage">+{Math.round(s.delta * 100)}% <span className="font-normal text-sage/60">{s.versus}</span></span>
          </p>
        </div>
        <div>
          <p className="flex items-center gap-2 whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.07em] text-mist/80">
            <span className="size-2 rounded-[2px]" style={{ background: TREND_COLORS.net }} />Real Net Profit
          </p>
          <p className="mt-2 flex items-baseline gap-2.5 whitespace-nowrap">
            <AnimatedNumber value={s.net} format={headline} className="text-[34px] font-semibold leading-none tracking-tight" />
            <span className="num text-[13px] font-medium text-sage">{pct(s.net / s.revenue)} <span className="font-normal text-sage/60">net · {usd(s.perHr)}/crew-hr</span></span>
          </p>
        </div>
      </div>

      <div className="mt-4 min-h-0 flex-1">
        <TrendBars key={period} data={s.series} unit={s.unit} active={s.active} />
      </div>
    </Rise>
  );
}

// ── Today & tomorrow, with live crew progress inline ─────────

const IRON_SHORT: Record<EquipId, string> = { bucket: "Bucket", spider: "Spider Lift", chipper: "Chipper", skid: "Skid", grinder: "Grinder" };

/** `Bucket · Chipper · Skid`: quiet text, red only on a double-booked machine. */
function IronText({ ids, hot }: { ids: EquipId[]; hot: (e: EquipId) => boolean }) {
  if (ids.length === 0) return <>Hand tools</>;
  return (
    <>
      {ids.map((e, i) => (
        <span key={e}>
          {i > 0 && " · "}
          <span title={equipName(e)} className={hot(e) ? "font-semibold text-over" : undefined}>{IRON_SHORT[e]}</span>
        </span>
      ))}
    </>
  );
}

function ScheduleRow({ job, live, hot, onOpen }: { job: Job; live?: boolean; hot: (e: EquipId) => boolean; onOpen: (id: string) => void }) {
  const onsite = job.status === "onsite";
  const min = useOnsiteMinutes(onsite ? job : undefined);
  const on = min / 60;
  const done = job.status === "complete";
  const over = onsite && on > job.hours;
  const frac = done ? 1 : onsite ? Math.min(1, on / job.hours) : 0;

  return (
    <button onClick={() => onOpen(job.id)} className="flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left transition-colors duration-150 hover:bg-canvas">
      <span className={cx("h-9 w-[3px] shrink-0 rounded-[1px]", CREW_BG[job.crew])} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] leading-tight">
          <span className="font-semibold">{lastName(job.customer.name)}</span>
          <span className="text-faint"> · Crew {job.crew} · </span>
          <span className="text-muted">{job.title}</span>
        </span>
        <span className="mt-1 block truncate text-xs leading-tight text-faint"><IronText ids={job.equipment} hot={hot} /></span>
      </span>
      <span className="num w-[132px] shrink-0 text-right">
        {live ? (
          <>
            <span className="flex items-center justify-end gap-1.5 whitespace-nowrap text-[13px] leading-tight">
              {done ? (
                <span className="font-semibold text-leaf">Done · {hrs(job.actualHrs ?? job.hours)}</span>
              ) : onsite ? (
                <>
                  <LiveDot className="!size-1.5 text-[#22A55B]" />
                  <span className="text-xs text-muted">On-site</span>
                  <span><span className={cx("font-semibold", over ? "text-over" : "text-ink")}>{on.toFixed(1)}h</span><span className="text-muted"> / {hrs(job.hours)}</span></span>
                </>
              ) : (
                <span className="text-muted">{job.status === "enroute" ? <span className="font-medium text-amber-ink">En route</span> : "7:30 AM"} · {hrs(job.hours)}</span>
              )}
            </span>
            <span className="mt-2 block h-[3px] overflow-hidden rounded-[1px] bg-pill" role="img" aria-label={`${Math.round(frac * 100)}% of quoted hours used`}>
              <Grow frac={frac} delay={0.15} className={over ? "bg-conflict" : CREW_BG[job.crew]} />
            </span>
          </>
        ) : (
          <>
            <span className="block whitespace-nowrap text-[13px] leading-tight text-muted">7:30 AM</span>
            <span className="mt-1 block whitespace-nowrap text-xs leading-tight text-faint">{hrs(job.hours)} · {usd(job.price)}</span>
          </>
        )}
      </span>
    </button>
  );
}

function DayLabel({ children }: { children: ReactNode }) {
  return <p className="num px-2 pb-0.5 pt-1.5 text-[11px] font-medium uppercase tracking-[0.07em] text-faint">{children}</p>;
}

function TodaySchedule({ today, tomorrow }: { today: Job[]; tomorrow: Job[] }) {
  const { go, openJob } = useStore();
  const { conflicts } = useConflict();
  const next = DAYS[TODAY.dayIndex + 1];
  const using = (e: EquipId) => today.find((x) => x.status !== "complete" && x.equipment.includes(e));
  const deployed = EQUIPMENT.filter((e) => using(e.id)).length;
  const onsite = today.filter((j) => j.status === "onsite").length;

  return (
    <Rise label="Today and tomorrow" className={cx(CARD, "flex max-h-[56%] min-h-0 shrink-0 flex-col")}>
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 px-5">
        <div className="flex items-baseline gap-2.5">
          <h2 className="whitespace-nowrap text-sm font-semibold tracking-tight">Today &amp; Tomorrow</h2>
          <span className="num whitespace-nowrap text-xs text-faint">{onsite} of 2 crews on-site</span>
        </div>
        <TextAction onClick={() => go("schedule")}>Full week</TextAction>
      </div>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-1">
        <DayLabel>Today · {TODAY.short} {TODAY.date}</DayLabel>
        {today.map((j) => <ScheduleRow key={j.id} job={j} live hot={() => false} onOpen={openJob} />)}
        {today.length === 0 && <p className="px-2 py-2 text-[13px] text-muted">Nothing booked.</p>}
        {next && tomorrow.length > 0 && (
          <>
            <DayLabel>Tomorrow · {next.short} {next.date}</DayLabel>
            {tomorrow.map((j) => (
              <ScheduleRow key={j.id} job={j} hot={(e) => conflicts.some((c) => c.equip === e && c.day === j.day)} onOpen={openJob} />
            ))}
          </>
        )}
      </div>

      <p className="num flex h-10 shrink-0 items-center gap-2.5 overflow-hidden whitespace-nowrap border-t border-line px-5 text-xs">
        <span className="text-[11px] font-medium uppercase tracking-[0.07em] text-faint">Iron Yard</span>
        <span className="font-semibold text-ink">{deployed}/{EQUIPMENT.length} out</span>
        <span className="min-w-0 truncate text-faint">
          {EQUIPMENT.map((e, i) => {
            const j = using(e.id);
            return (
              <span key={e.id} title={j ? `${e.name} · Crew ${j.crew} @ ${lastName(j.customer.name)}` : `${e.name} · in the yard`}>
                {i > 0 && " · "}
                <span className={j ? "text-ink" : undefined}>{IRON_SHORT[e.id]}</span> {j ? <span className="text-muted">{j.crew}</span> : "yard"}
              </span>
            );
          })}
        </span>
      </p>
    </Rise>
  );
}

// ── Needs attention ──────────────────────────────────────────

/** One borderless row: a flat status mark, a title, one line of quiet metadata, one action. */
function FeedRow({ dot, done, title, meta, action }: { dot?: string; done?: boolean; title: string; meta: ReactNode; action: ReactNode }) {
  return (
    <li className="overflow-hidden border-t border-line first:border-t-0">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={done ? "done" : "open"}
          className="flex items-center gap-3 px-5 py-3.5"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: EASE }}
        >
          {done ? (
            <DrawnCheck />
          ) : (
            <span className="grid size-5 shrink-0 place-items-center">
              <span className={cx("size-2 rounded-[2px]", dot)} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className={cx("num truncate text-[13px] font-semibold leading-tight", done && "text-leaf")}>{title}</p>
            <p className="num mt-1 truncate text-xs leading-tight text-muted">{meta}</p>
          </div>
          {action}
        </motion.div>
      </AnimatePresence>
    </li>
  );
}

function NeedsAttention() {
  const { quotedLeadIds, leads: allLeads, go, jobs, slotFill, openJob } = useStore();
  const { work } = useWork();
  const { conflict, fix, resolvedFix, resolve, undo } = useConflict();
  const gap = openDays(jobs)[0];
  const ready = readyToSchedule(work).length;
  const leads = openLeads(quotedLeadIds, allLeads);
  const leadValue = leads.reduce((s, l) => s + l.estValue, 0);
  const vance = SCORE_ROWS.find((r) => r.id === "s5")!;
  const overruns = useOverruns();
  const openCount = overruns.length + (conflict ? 1 : 0) + (gap ? 1 : 0) + (leads.length ? 1 : 0) + 1;

  return (
    <Rise label="Needs attention" className={cx(CARD, "flex min-h-0 flex-col")}>
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 px-5">
        <h2 className="whitespace-nowrap text-sm font-semibold tracking-tight">Needs Attention</h2>
        <span className="num whitespace-nowrap text-xs text-faint">{openCount} open</span>
      </div>
      <ul className="thin-scroll min-h-0 overflow-y-auto border-t border-line">
        {overruns.map((o) => (
          <FeedRow
            key={o.job.id}
            dot="bg-conflict"
            title={`${lastName(o.job.customer.name)} over 120% · ${o.hours.toFixed(1)}h of ${hrs(o.job.hours)} quoted`}
            meta={<><span className="font-medium text-over">Overrun flag · {Math.round(o.ratio * 100)}% of quote</span> · Crew {o.job.crew} · geofence hours</>}
            action={<Btn size="xs" variant="dark" onClick={() => openJob(o.job.id)}>Open</Btn>}
          />
        ))}
        {conflict ? (
          <FeedRow
            dot="bg-conflict"
            title={`${equipName(conflict.equip)} conflict · ${DAYS[conflict.day].short}`}
            meta={`${usd(conflict.jobs.reduce((s, j) => s + j.price, 0))} · ${conflict.jobs.map((j) => lastName(j.customer.name)).join(" & ")}`}
            action={fix ? <Btn size="xs" variant="dark" onClick={resolve}>Auto-swap</Btn> : <Btn size="xs" onClick={() => go("schedule", { conflict: true })}>Resolve</Btn>}
          />
        ) : (
          <FeedRow
            done
            title={resolvedFix ? "Spider Lift cleared" : "No iron conflicts"}
            meta={resolvedFix ? `Crew ${resolvedFix.crew} · ${DAYS[resolvedFix.from].short} ⇄ ${DAYS[resolvedFix.to].short}` : "All week"}
            action={resolvedFix ? <Btn size="xs" variant="ghost" onClick={undo}>Undo</Btn> : <Btn size="xs" variant="ghost" onClick={() => go("schedule")}>View</Btn>}
          />
        )}

        {gap ? (
          <FeedRow
            dot="bg-gold"
            title={`Crew ${gap.crew} open ${DAYS[gap.day].short} ${DAYS[gap.day].date}`}
            meta={`${usd(gap.gap)}/day gap · ${ready ? `${ready} signed ready` : "nothing signed yet"}`}
            action={<Btn size="xs" onClick={() => go("schedule", { fillSlot: { crew: gap.crew, day: gap.day } })}>Fill Slot</Btn>}
          />
        ) : (
          <FeedRow
            done
            title={slotFill ? `${DAYS[slotFill.day].short} ${DAYS[slotFill.day].date} filled · Crew ${slotFill.crew}` : "Both crews booked all week"}
            meta={slotFill ? `${lastName(slotFill.client)} · ${slotFill.jobId}` : "No open days"}
            action={slotFill ? <Btn size="xs" variant="ghost" onClick={() => openJob(slotFill.jobId)}>View</Btn> : <Btn size="xs" variant="ghost" onClick={() => go("schedule")}>View</Btn>}
          />
        )}

        {leads.length ? (
          <FeedRow
            dot="bg-orange"
            title={`${leads.length} ${leads.length === 1 ? "lead" : "leads"} awaiting quote`}
            meta={`${usd(leadValue)} · newest ${leads[0].received}`}
            action={<Btn size="xs" onClick={() => go("jobs", { jobsFilter: "leads" })}>Quote</Btn>}
          />
        ) : (
          <FeedRow done title="Every lead quoted" meta="Inbox zero" action={<Btn size="xs" variant="ghost" onClick={() => go("jobs", { jobsFilter: "quoted" })}>View</Btn>} />
        )}

        <FeedRow
          dot="bg-gold"
          title={`${vance.customer} Oak · ${hrs(vance.actualHrs - vance.quotedHrs)} overrun`}
          meta={<><span className="font-medium text-over">{pct0(vance.net / vance.revenue)} net margin</span> · Crew {vance.crew}</>}
          action={<Btn size="xs" onClick={() => go("reports", { scoreRow: vance.id })}>Inspect</Btn>}
        />
      </ul>
    </Rise>
  );
}

// ── Cash & backlog strip ─────────────────────────────────────

function CashStrip() {
  const { paidIds, go, jobs } = useStore();
  const { work } = useWork();
  const unpaid = unpaidWork(work);
  const overdue = unpaid.filter((w) => w.overdue);
  const collected = COLLECTED_7D + work.filter((w) => paidIds.includes(w.id)).reduce((s, w) => s + w.value, 0);
  const backlog = backlogOf(jobs);
  const unsigned = unsignedQuotes(work);
  const cells: { key: string; value: number; format?: (n: number) => string; label: ReactNode; open: () => void }[] = [
    { key: "collected", value: collected, label: "Collected · 7 days", open: () => go("jobs", { jobsFilter: "completed" }) },
    {
      key: "unpaid",
      value: total(unpaid),
      label: <>Unpaid{overdue.length > 0 && <span className="font-medium text-over"> · {overdue.length} overdue</span>}</>,
      open: () => go("jobs", { jobsFilter: "unpaid" }),
    },
    { key: "backlog", value: backlog.value, format: kUsd, label: `Backlog · ${backlog.days.A + backlog.days.B} crew-days`, open: () => go("schedule") },
    { key: "unsigned", value: total(unsigned), format: kUsd, label: `Unsigned quotes · ${unsigned.length} out`, open: () => go("jobs", { jobsFilter: "quoted" }) },
  ];

  return (
    <Rise label="Cash and backlog" className={cx(CARD, "shrink-0")}>
      <div className="flex h-11 items-center justify-between gap-3 px-5">
        <h2 className="whitespace-nowrap text-sm font-semibold tracking-tight">Cash &amp; Backlog</h2>
        <TextAction onClick={() => go("jobs", { jobsFilter: "unpaid" })}>View Unpaid</TextAction>
      </div>
      <div className="grid grid-cols-2 border-t border-line">
        {cells.map((c, i) => (
          <button
            key={c.key}
            onClick={c.open}
            className={cx("min-w-0 px-5 py-3 text-left transition-colors duration-150 hover:bg-canvas", i % 2 === 1 && "border-l border-line", i > 1 && "border-t border-line", i === 2 && "rounded-bl-[9px]", i === 3 && "rounded-br-[9px]")}
          >
            <AnimatedNumber value={c.value} format={c.format} className="block text-lg font-semibold leading-none tracking-tight" />
            <span className="num mt-1.5 block truncate text-xs leading-none text-muted">{c.label}</span>
          </button>
        ))}
      </div>
    </Rise>
  );
}

// ── Home ─────────────────────────────────────────────────────

export function Home() {
  const { jobs } = useStore();
  const board = boardJobs(jobs);
  const byCrew = (a: Job, b: Job) => a.crew.localeCompare(b.crew);
  const today = board.filter((j) => j.day === TODAY.dayIndex).sort(byCrew);
  const tomorrow = board.filter((j) => j.day === TODAY.dayIndex + 1).sort(byCrew);

  // Three zones: the money (top left), the day (bottom left), what needs a decision (right).
  return (
    <Stagger className="grid h-[calc(100dvh-96px)] max-h-[880px] min-h-[640px] grid-cols-[minmax(0,62fr)_minmax(0,38fr)] gap-4">
      <div className="flex min-h-0 flex-col gap-4">
        <FinancialHero />
        <TodaySchedule today={today} tomorrow={tomorrow} />
      </div>
      <div className="flex min-h-0 flex-col gap-4">
        <NeedsAttention />
        <CashStrip />
      </div>
    </Stagger>
  );
}
