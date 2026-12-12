"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, CalendarDays, CalendarPlus, Check, ChevronDown, ChevronRight, CloudSun, FilePenLine, Route, Timer, TriangleAlert } from "lucide-react";
import { CREWS, DAYS, SCORE_ROWS, SHOP_LATLNG, SITE_LATLNG, TODAY, WEATHER, WEEKLY_TREND, dayRoute, equipName, lastName, pct, pct0, slug, usd, type EquipId, type Job } from "@/lib/data";
import { WEEK, boardJobs, openLeads } from "@/lib/insights";
import { useConflict, useOnsiteMinutes, useOverruns, useStore, useWork } from "@/lib/store";
import { backlogOf, openDays, readyToSchedule, total, unpaidWork } from "@/lib/work";
import { AddonApprovals } from "./AddonApprovals";
import { MapCard, type MapPin } from "./MapCard";
import { Btn, CARD, CREW_BG, CREW_TEXT, CrewAvatar, EASE, IconTile, KpiStrip, LiveDot, Meter, Photo, Rise, Stagger, TextAction, UTabs, cx, type Kpi } from "./ui";

const FULL_DAY = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const hrsWord = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} ${n === 1 ? "hr" : "hrs"}`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** `9:30a` → `9:30` + `AM`. Anything without a clock time is shown as it is. */
const clockParts = (t: string) => {
  const m = /^(\d+:\d+)([ap])$/.exec(t);
  return m ? { time: m[1], half: m[2] === "a" ? "AM" : "PM" } : { time: t, half: "" };
};

// ── Greeting ─────────────────────────────────────────────────

function Greeting() {
  return (
    <Rise label="Today" className="flex min-h-[40px] items-center justify-between gap-6">
      <div className="flex min-w-0 flex-wrap items-center gap-x-7 gap-y-1">
        <h1 className="whitespace-nowrap text-2xl font-semibold leading-8 tracking-[-0.02em] text-ink md:text-[28px]" data-testid="home-heading"><span className="sr-only">Home · </span>Good morning, Wade</h1>
        <p className="num flex items-center gap-2.5 whitespace-nowrap text-sm text-muted">
          <CloudSun className="size-6 shrink-0 text-gold" strokeWidth={1.75} aria-hidden />
          <span className="font-semibold text-ink">{WEATHER.temp}°F</span>
          <span>{WEATHER.sky} · Wind {WEATHER.wind} mph</span>
        </p>
      </div>
      <p className="num hidden h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-line-strong bg-white px-3 text-[13px] font-semibold text-ink shadow-card md:flex">
        <CalendarDays className="size-4 text-muted" strokeWidth={1.75} aria-hidden />
        {TODAY.long}
        <ChevronDown className="ml-1 size-4 text-muted" aria-hidden />
      </p>
    </Rise>
  );
}

// ── The four figures ─────────────────────────────────────────

const prior4 = WEEKLY_TREND.slice(-5, -1);
const REV_DELTA = WEEK.revenue / (prior4.reduce((s, w) => s + w.revenue, 0) / prior4.length) - 1;

function Figures() {
  const { go, jobs } = useStore();
  const { work } = useWork();
  const backlog = backlogOf(jobs);
  const unpaid = unpaidWork(work);
  const overdue = unpaid.filter((w) => w.overdue).length;
  const owed = total(unpaid);
  const items: Kpi[] = [
    {
      label: "Last week’s revenue",
      value: usd(WEEK.revenue),
      sub: (
        <>
          <span className={cx("inline-flex h-5 items-center gap-0.5 rounded-md px-1.5 font-semibold", REV_DELTA >= 0 ? "bg-tint text-emerald" : "bg-danger-tint text-over")}>
            <ArrowUpRight className={cx("size-3", REV_DELTA < 0 && "rotate-90")} strokeWidth={2.5} />{Math.abs(Math.round(REV_DELTA * 100))}%
          </span>
          vs. 4-week avg.
        </>
      ),
      spark: { data: WEEKLY_TREND.map((w) => w.revenue) },
      onClick: () => go("reports", { report: "pnl" }),
    },
    { label: "Last week’s net profit", value: usd(WEEK.net), sub: `${pct(WEEK.net / WEEK.revenue)} net margin`, spark: { data: WEEKLY_TREND.map((w) => w.net) }, onClick: () => go("reports", { report: "pnl" }) },
    { label: "Booked work", value: usd(backlog.value), sub: `${backlog.days.A + backlog.days.B} crew-days ahead`, spark: { data: [31, 33, 32, 36, 35, 39, 41, 40, 44, 43, 46, backlog.value / 1000], tone: "sky" }, onClick: () => go("schedule") },
    { label: "Outstanding", value: usd(owed), sub: overdue ? `${plural(overdue, "overdue invoice")}` : owed ? "Nothing overdue" : "Every invoice paid", spark: { data: [9.6, 9.9, 8.8, 9.2, 8.1, 8.5, 7.4, 7.8, 6.9, 7.2, 6.4, owed / 1000], tone: "orange" }, onClick: () => go("jobs", { jobsFilter: "unpaid" }) },
  ];
  return (
    <Rise>
      <KpiStrip label="Money at a glance" items={items} />
    </Rise>
  );
}

// ── Field operations: today and tomorrow first, the map underneath as context ──

function CrewRow({ job, live, hot, onOpen }: { job: Job; live: boolean; hot: EquipId[]; onOpen: (id: string) => void }) {
  const onsite = job.status === "onsite";
  const min = useOnsiteMinutes(onsite ? job : undefined);
  const on = min / 60;
  const done = job.status === "complete";
  const over = onsite && on > job.hours;

  return (
    <li className="border-t border-line first:border-t-0">
      <button onClick={() => onOpen(job.id)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 px-4 py-3.5 text-left transition-colors duration-150 hover:bg-canvas/70 md:grid-cols-[150px_minmax(0,1fr)_112px_76px_16px] md:gap-4 md:px-5" data-testid={`ops-row-${job.id}`}>
        <span className="order-1 flex min-w-0 items-center gap-2.5 md:order-none md:gap-3">
          <CrewAvatar crew={job.crew} className="max-md:!size-7 max-md:[&>svg]:!size-3.5" />
          <span className="flex min-w-0 items-baseline gap-2 leading-tight md:block">
            <span className={cx("block whitespace-nowrap text-sm font-semibold", CREW_TEXT[job.crew])}>Crew {job.crew}</span>
            <span className="block truncate text-xs text-muted md:mt-1">{CREWS[job.crew].foreman}</span>
          </span>
        </span>
        <span className="order-3 flex min-w-0 items-center gap-3 md:order-none md:gap-3.5">
          <Photo client={job.customer.name} kind={job.pins[0]?.kind} className="size-12" />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-semibold text-ink">{job.customer.name}</span>
            <span className="mt-1 block truncate text-[13px] text-muted">{job.title}</span>
          </span>
        </span>
        <span className="num order-4 w-[104px] min-w-0 leading-tight md:order-none md:w-auto">
          {done ? (
            <>
              <span className="block whitespace-nowrap text-[13px] font-semibold text-emerald">Done · {hrsWord(job.actualHrs ?? job.hours)}</span>
              <Meter frac={1} tone={CREW_BG[job.crew]} className="mt-2" />
            </>
          ) : onsite ? (
            <>
              <span className="flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-ink">
                <LiveDot className={cx("!size-1.5", over ? "text-conflict" : CREW_TEXT[job.crew])} />
                <span><span className={cx(over && "font-semibold text-over")}>{on.toFixed(1)}</span> / {hrsWord(job.hours)}</span>
              </span>
              <span role="img" aria-label={`${Math.round(Math.min(1, on / job.hours) * 100)}% of quoted hours used`}>
                <Meter frac={on / job.hours} tone={over ? "bg-conflict" : CREW_BG[job.crew]} className="mt-2" />
              </span>
            </>
          ) : (
            <>
              <span className="block whitespace-nowrap text-[13px] font-medium text-ink">{job.status === "enroute" ? <span className="text-amber-ink">En route</span> : live ? "7:30 AM" : `${hrsWord(job.hours)} est.`}</span>
              {hot.length > 0 ? (
                <span className="mt-1 flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-over" title={`${hot.map(equipName).join(", ")} is double-booked this day`}>
                  <TriangleAlert className="size-3 shrink-0" strokeWidth={2.25} />{equipName(hot[0])}
                </span>
              ) : (
                <span className="mt-1 block whitespace-nowrap text-xs text-muted">{live ? `${hrsWord(job.hours)} est.` : "7:30 AM start"}</span>
              )}
            </>
          )}
        </span>
        <span className="num order-2 whitespace-nowrap text-right text-[15px] font-semibold text-ink md:order-none">{usd(job.price)}</span>
        <ChevronRight className="size-4 text-faint max-md:hidden" aria-hidden />
      </button>
    </li>
  );
}

type DayTab = "today" | "tomorrow";

function FieldOperations({ today, tomorrow }: { today: Job[]; tomorrow: Job[] }) {
  const { go, openJob, openClient, visits } = useStore();
  const { conflicts } = useConflict();
  const [tab, setTab] = useState<DayTab>("today");
  const rows = tab === "today" ? today : tomorrow;
  const day = TODAY.dayIndex + (tab === "today" ? 0 : 1);
  const onsite = today.filter((j) => j.status === "onsite");

  // A site with no surveyed position sits a few blocks off the shop, stable per name.
  const at = (name: string): [number, number] => {
    const known = SITE_LATLNG[name];
    if (known) return known;
    const h = [...name].reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) % 9973, 7);
    return [SHOP_LATLNG[0] + ((h % 61) - 30) / 2400, SHOP_LATLNG[1] + (((h >> 3) % 61) - 30) / 1900];
  };
  const pins: MapPin[] = [
    ...dayRoute(visits, TODAY.dayIndex).map((v, i): MapPin => {
      const [lat, lng] = at(v.client);
      return { key: `visit-${v.id}`, kind: "visit", label: String(i + 1), color: "#E07A2E", lat, lng, title: `Estimate visit ${i + 1}: ${v.client}, ${clockParts(v.time).time} ${clockParts(v.time).half}`, onClick: () => openClient(slug(v.client)) };
    }),
    ...today.filter((j) => j.status === "onsite" || j.status === "enroute").map((j): MapPin => {
      const [lat, lng] = at(j.customer.name);
      return { key: `crew-${j.id}`, kind: "crew", label: `Crew ${j.crew}`, color: j.crew === "A" ? "#146C43" : "#3D68AD", lat, lng, title: `Crew ${j.crew} at ${j.customer.name}, ${j.customer.address}`, onClick: () => openJob(j.id) };
    }),
  ];

  return (
    <Rise label="Field operations" className={cx(CARD, "overflow-hidden")}>
      <div className="flex h-14 items-center justify-between gap-3 px-4 md:gap-4 md:px-5">
        <div className="flex min-w-0 items-center gap-2.5 md:gap-3.5">
          <h2 className="whitespace-nowrap text-[17px] font-semibold tracking-tight text-ink">Field operations</h2>
          <span className={cx("num inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold", onsite.length ? "bg-tint text-emerald" : "bg-pill/70 text-muted")}>
            {onsite.length > 0 ? <LiveDot className="!size-1.5" /> : <span className="size-1.5 rounded-full bg-current" />}
            {plural(onsite.length, "crew")} on site
          </span>
        </div>
        <TextAction onClick={() => go("schedule")}><span className="max-md:hidden">Open schedule</span><span className="md:hidden">Schedule</span></TextAction>
      </div>

      <UTabs<DayTab>
        label="Day"
        className="border-t px-4 pt-1 md:px-5"
        value={tab}
        onChange={setTab}
        items={[{ key: "today", label: "Today", count: today.length }, { key: "tomorrow", label: "Tomorrow", count: tomorrow.length }]}
        right={<span className="num whitespace-nowrap text-[13px] text-muted" data-testid="ops-scheduled">{usd(rows.reduce((s, j) => s + j.price, 0))} scheduled</span>}
      />
      <ul data-testid="ops-list">
        {rows.map((j) => (
          <CrewRow key={j.id} job={j} live={tab === "today"} hot={tab === "today" ? [] : j.equipment.filter((e) => conflicts.some((c) => c.equip === e && c.day === day))} onOpen={openJob} />
        ))}
        {rows.length === 0 && <li className="px-5 py-8 text-center text-[13px] text-muted">Nothing booked {tab === "today" ? "today" : `for ${DAYS[day]?.short ?? "tomorrow"}`}.</li>}
      </ul>

      <MapCard pins={pins} className="border-t border-line" />
    </Rise>
  );
}

// ── Needs attention ──────────────────────────────────────────

type Tone = "red" | "amber" | "blue" | "violet";

/** One row: a soft tinted icon, a title, one quiet line, one action. A cleared item swaps to a green tick. */
function AttentionRow({ tone, icon, done, title, meta, action }: { tone?: Tone; icon?: ReactNode; done?: boolean; title: string; meta: ReactNode; action: ReactNode }) {
  return (
    <li className="overflow-hidden border-t border-line first:border-t-0">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={done ? "done" : "open"} className="flex items-center gap-3.5 py-3.5" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18, ease: EASE }}>
          <IconTile tone={done ? "green" : tone}>{done ? <Check strokeWidth={2.5} /> : icon}</IconTile>
          <div className="min-w-0 flex-1 leading-tight">
            <p className={cx("num truncate text-sm font-semibold", done ? "text-emerald" : "text-ink")}>{title}</p>
            <p className="num mt-1 truncate text-[13px] text-muted">{meta}</p>
          </div>
          {action}
        </motion.div>
      </AnimatePresence>
    </li>
  );
}

const ACTION = "min-w-[74px]";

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
  const when = (d: number) => (d === TODAY.dayIndex ? "Today" : d === TODAY.dayIndex + 1 ? "Tomorrow" : FULL_DAY[d]);

  return (
    <Rise label="Needs attention" className={CARD}>
      <div className="flex h-14 items-center gap-3 px-4 md:px-5">
        <h2 className="whitespace-nowrap text-[17px] font-semibold tracking-tight text-ink">Needs attention</h2>
        <span className="num grid h-6 min-w-6 place-items-center rounded-md bg-pill/80 px-1.5 text-xs font-semibold text-muted" data-testid="attention-count">{openCount}</span>
      </div>
      <ul className="border-t border-line px-4 md:px-5">
        {overruns.map((o) => (
          <AttentionRow
            key={o.job.id}
            tone="red"
            icon={<Timer />}
            title={`${lastName(o.job.customer.name)} is over 120% of quote`}
            meta={<><span className="font-medium text-over">{o.hours.toFixed(1)} of {hrsWord(o.job.hours)}</span> · Crew {o.job.crew} · {Math.round(o.ratio * 100)}%</>}
            action={<Btn size="md" className={ACTION} onClick={() => openJob(o.job.id)}>Open</Btn>}
          />
        ))}

        {conflict ? (
          <AttentionRow
            tone="red"
            icon={<TriangleAlert />}
            title={`${equipName(conflict.equip)} ${conflict.maintenance ? "in the shop" : "double-booked"}`}
            meta={`${when(conflict.day)} · ${conflict.jobs.map((j) => lastName(j.customer.name)).join(" and ")}`}
            action={<Btn size="md" variant="dark" className={ACTION} onClick={fix ? resolve : () => go("schedule", { conflict: true })}>Resolve</Btn>}
          />
        ) : (
          <AttentionRow
            done
            title={resolvedFix ? "Equipment conflict cleared" : "No equipment conflicts"}
            meta={resolvedFix ? `Crew ${resolvedFix.crew} · ${DAYS[resolvedFix.from].short} ⇄ ${DAYS[resolvedFix.to].short}` : "All week"}
            action={resolvedFix ? <Btn size="md" variant="ghost" className={ACTION} onClick={undo}>Undo</Btn> : <Btn size="md" variant="ghost" className={ACTION} onClick={() => go("schedule")}>View</Btn>}
          />
        )}

        {gap ? (
          <AttentionRow
            tone="amber"
            icon={<CalendarPlus />}
            title={`Crew ${gap.crew} is open ${FULL_DAY[gap.day]}`}
            meta={ready ? `${plural(ready, "approved job")} ready to schedule` : `${usd(gap.gap)} open · nothing approved yet`}
            action={<Btn size="md" className={ACTION} onClick={() => go("schedule", { fillSlot: { crew: gap.crew, day: gap.day } })}>Fill slot</Btn>}
          />
        ) : (
          <AttentionRow
            done
            title={slotFill ? `${FULL_DAY[slotFill.day]} filled · Crew ${slotFill.crew}` : "Both crews booked all week"}
            meta={slotFill ? `${lastName(slotFill.client)} · ${slotFill.jobId}` : "No open days"}
            action={slotFill ? <Btn size="md" variant="ghost" className={ACTION} onClick={() => openJob(slotFill.jobId)}>View</Btn> : <Btn size="md" variant="ghost" className={ACTION} onClick={() => go("schedule")}>View</Btn>}
          />
        )}

        {leads.length ? (
          <AttentionRow
            tone="blue"
            icon={<FilePenLine />}
            title={`${leads.length} ${leads.length === 1 ? "lead needs an estimate" : "leads need estimates"}`}
            meta={`${usd(leadValue)} in potential work`}
            action={<Btn size="md" className={ACTION} onClick={() => go("estimates")}>Review</Btn>}
          />
        ) : (
          <AttentionRow done title="Every lead has an estimate" meta="Inbox zero" action={<Btn size="md" variant="ghost" className={ACTION} onClick={() => go("estimates")}>View</Btn>} />
        )}

        <AttentionRow
          tone="violet"
          icon={<Timer />}
          title={`${vance.customer} ran ${vance.actualHrs - vance.quotedHrs} hours over`}
          meta={<>{pct0(vance.net / vance.revenue)} net margin · Crew {vance.crew}</>}
          action={<Btn size="md" className={ACTION} onClick={() => go("reports", { scoreRow: vance.id })}>Inspect</Btn>}
        />
      </ul>
    </Rise>
  );
}

// ── Estimate visits ──────────────────────────────────────────

function EstimateVisits() {
  const { visits, go, openClient, leads } = useStore();
  const stops = dayRoute(visits, TODAY.dayIndex);
  return (
    <Rise label="Estimate visits" className={CARD}>
      <div className="flex h-14 items-center justify-between gap-3 px-4 md:px-5">
        <h2 className="whitespace-nowrap text-[17px] font-semibold tracking-tight text-ink">Estimate visits</h2>
        <button onClick={() => go("schedule")} className="group inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-[13px] font-semibold text-emerald">
          <span className="underline-offset-4 group-hover:underline">View route</span>
          <Route className="size-4" strokeWidth={1.9} aria-hidden />
        </button>
      </div>
      <ul className="border-t border-line px-4 md:px-5">
        {stops.map((v) => {
          const t = clockParts(v.time);
          const lead = leads.find((l) => l.customer.name === v.client);
          return (
            <li key={v.id} className="border-t border-line first:border-t-0">
              <button onClick={() => openClient(slug(v.client))} className="-mx-2 flex w-[calc(100%+16px)] items-center gap-3.5 rounded-lg px-2 py-3 text-left transition-colors duration-150 hover:bg-canvas/70">
                <Photo client={v.client} kind={lead?.pin.kind} src={lead?.photoUrl} className="size-14" />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-sm font-semibold text-ink">{v.client}</span>
                  <span className="num mt-1 block truncate text-[13px] text-muted">{v.address}</span>
                </span>
                <span className="num shrink-0 whitespace-nowrap text-base font-semibold text-ink">{t.time}{t.half && <span className="ml-1 text-xs font-medium text-muted">{t.half}</span>}</span>
                <ChevronRight className="size-4 shrink-0 text-faint" aria-hidden />
              </button>
            </li>
          );
        })}
        {stops.length === 0 && <li className="py-8 text-center text-[13px] text-muted">No estimate visits today.</li>}
      </ul>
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

  // The money across the top, the field on the left, what needs a decision on the right.
  return (
    <Stagger className="space-y-4 md:space-y-5">
      <Greeting />
      <AddonApprovals />
      <Figures />
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)] md:gap-5">
        <FieldOperations today={today} tomorrow={tomorrow} />
        <div className="space-y-4 md:space-y-5">
          <NeedsAttention />
          <EstimateVisits />
        </div>
      </div>
    </Stagger>
  );
}
