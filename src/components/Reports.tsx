"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { ADDONS, COST_SPLIT, CREWS, EQUIPMENT, EQUIP_ROI, FUEL_COST, OVERHEAD_LABEL, OVERHEAD_RATE, SCORE_ROWS, SCORE_WEEK, hrs, pct, rowHealth, usd, type CrewId, type Health, type ScoreRow } from "@/lib/data";
import { WEEK, byJobType, crewRows, marginOf, openYardRows, perHr, scoreRowWorkId, sum, tightGateRows } from "@/lib/insights";
import { useStore, type ReportKey } from "@/lib/store";
import { AccountingSync } from "./Accounting";
import { Grow, Tip, TipRow } from "./charts";
import { CARD, Card, CardHead, Chip, CrewChip, EASE, Eyebrow, HealthBadge, MarginBar, ROW, ROWS, SPRING, StatCard, Tabs, Th, cx } from "./ui";

type Filter = "all" | "high" | "over";

const BADGE: Record<Health, string> = { green: "On the money", yellow: "Watch it", red: "Over budget" };

const REPORTS: { key: ReportKey; label: string }[] = [
  { key: "pnl", label: "Weekly P&L" },
  { key: "type", label: "Margin by Job Type" },
  { key: "crews", label: "Crew A vs Crew B" },
  { key: "gate", label: "Tight-Gate Impact" },
  { key: "iron", label: "Equipment ROI" },
];

const overHrs = (n: number) => `+${hrs(Math.round(n * 10) / 10)}`;

export function Reports() {
  const { intent, rules, toggleRule, toast, openJob } = useStore();
  const [filter, setFilter] = useState<Filter>(intent?.scoreRow ? "over" : "all");
  const [report, setReport] = useState<ReportKey>(intent?.report ?? "pnl");
  const focusRow = intent?.scoreRow ?? null;
  const focusRef = useRef<HTMLTableRowElement>(null);

  useEffect(() => {
    if (!focusRow) return;
    focusRef.current?.scrollIntoView({ block: "center" });
  }, [focusRow]);

  const { revenue, gross, overhead, net, quoted, actual } = WEEK;

  const isHigh = (r: ScoreRow) => r.net / r.revenue >= 0.25;
  const isOver = (r: ScoreRow) => (r.actualHrs - r.quotedHrs) / r.quotedHrs > 0.1;
  const rows = SCORE_ROWS.filter((r) => (filter === "high" ? isHigh(r) : filter === "over" ? isOver(r) : true));

  const tight = tightGateRows();
  const open = openYardRows();
  const oak = SCORE_ROWS.find((r) => r.id === "s5")!;
  const overrunCost = (actual - quoted) * ((CREWS.A.rate + CREWS.B.rate) / 2);

  const storm = SCORE_ROWS.filter((r) => r.type === "Storm cleanup");
  const insights = [
    { id: "gate", title: `Tight gates net ${usd(perHr(tight))}/hr`, chip: `vs ${usd(perHr(open))} open yard`, action: "Add 25% tight-gate buffer", done: "25% tight-gate buffer", live: "25% tight-gate buffer on new quotes" },
    { id: "haul", title: `Vance oak ran ${hrs(oak.actualHrs - oak.quotedHrs)} over`, chip: "Hauling unpriced", action: "Price hauling as its own line", done: "Hauling as its own line", live: "Hauling priced as its own line" },
    { id: "best", title: `Storm cleanup nets ${usd(perHr(storm))}/hr`, chip: "Best on the board", action: "Flag high-margin storm/crane leads", done: "High-margin lead flag", live: "Flagging high-margin storm/crane leads" },
  ];

  return (
    <div className="space-y-4">
      <p className="num flex items-baseline gap-4 whitespace-nowrap text-[13px] text-muted">
        <span className="text-[15px] font-semibold tracking-tight text-ink">Friday Scorecard · {SCORE_WEEK}</span>
        <span><span className="font-semibold text-ink">{SCORE_ROWS.length}</span> jobs</span>
        <span><span className="font-semibold text-ink">2</span> crews</span>
      </p>

      <div className="grid grid-cols-4 gap-4">
        <StatCard label="Revenue" value={revenue} sub={`${SCORE_ROWS.length} jobs finished`} />
        <StatCard label="Gross profit" value={gross} sub={<><span className="font-medium text-ink">{pct(gross / revenue)} gross margin</span> · after job costs</>} />
        <StatCard label="Real net profit" value={net} tone="text-leaf" sub={<><span className="font-medium text-leaf">{pct(net / revenue)} net</span> · after {usd(overhead)} overhead</>} />
        <StatCard label="Hours over quote" value={actual - quoted} format={overHrs} tone="text-over" sub={<>{hrs(quoted)} → {hrs(actual)} · ≈{usd(overrunCost)} labor</>} />
      </div>

      {/* Ask Timberline */}
      <Card label="Ask Timberline">
        <div className="flex items-center gap-4 px-5 pb-1 pt-3.5">
          <p className="flex shrink-0 items-center gap-2 whitespace-nowrap text-sm font-semibold tracking-tight"><Sparkles className="size-4 text-orange" strokeWidth={1.9} />Ask Timberline</p>
          <div className="flex min-w-0 flex-1 gap-1" role="tablist" aria-label="Instant reports">
            {REPORTS.map((r) => {
              const on = report === r.key;
              return (
                <button
                  key={r.key}
                  role="tab"
                  aria-selected={on}
                  onClick={() => setReport(r.key)}
                  className={cx("relative h-8 shrink-0 whitespace-nowrap rounded-md px-3.5 text-[13px] font-medium transition-colors duration-150", on ? "text-white" : "text-muted hover:text-ink")}
                >
                  {on && <motion.span layoutId="report-chip" transition={SPRING} className="absolute inset-0 rounded-md bg-rail" />}
                  <span className="relative">{r.label}</span>
                </button>
              );
            })}
          </div>
          <span className="num whitespace-nowrap text-xs text-faint">Week of {SCORE_WEEK}</span>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={report} className="px-5 pb-5 pt-4" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.22, ease: EASE } }} exit={{ opacity: 0, transition: { duration: 0.08 } }}>
            {report === "pnl" && <PnlReport />}
            {report === "type" && <TypeReport />}
            {report === "crews" && <CrewReport />}
            {report === "gate" && <GateReport ruleOn={rules.includes("gate")} />}
            {report === "iron" && <IronReport />}
          </motion.div>
        </AnimatePresence>
      </Card>

      <WhereToImprove />
      <AccountingSync />

      {/* Improvement rules */}
      <div className="grid grid-cols-3 gap-4" role="group" aria-label="Improvement rules">
        {insights.map((ins, i) => {
          const on = rules.includes(ins.id);
          return (
            <button
              key={ins.id}
              role="switch"
              aria-checked={on}
              onClick={() => {
                toggleRule(ins.id);
                toast(on ? `Rule off · ${ins.done}` : `Rule on · ${ins.done}`, on ? "info" : "ok");
              }}
              className={cx(CARD, "group relative flex flex-col overflow-hidden px-5 py-4 text-left transition-colors duration-150 hover:border-line-strong", on && "!border-forest/40")}
            >
              {on && <span className="absolute inset-y-0 left-0 w-[3px] bg-forest" aria-hidden />}
              <span className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Eyebrow className={on ? "!text-forest" : undefined}>Rule {i + 1}</Eyebrow>
                  <span className={cx("inline-flex h-[18px] items-center gap-1 rounded-full px-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em]", on ? "bg-forest text-white" : "bg-pill/70 text-faint")}>
                    {on && <span className="size-1 rounded-full bg-mint" />}
                    {on ? "Active" : "Off"}
                  </span>
                </span>
                <span className={cx("flex h-[22px] w-10 shrink-0 rounded-full p-[3px] transition-colors duration-200", on ? "justify-end bg-forest shadow-[inset_0_1px_2px_rgb(14_36_24/0.35)]" : "justify-start bg-line-strong")}>
                  <motion.span layout transition={SPRING} className="size-4 rounded-full bg-white shadow-[0_1px_2px_rgb(14_36_24/0.3)]" />
                </span>
              </span>
              <span className="num mt-2.5 text-sm font-semibold leading-snug">{ins.title}</span>
              <span className="mt-2 flex"><Chip tone={on ? "good" : "neutral"}>{ins.chip}</Chip></span>
              <span className={cx("mt-3 text-[13px] font-medium", on ? "text-forest" : "text-muted group-hover:text-ink")}>{on ? ins.live : ins.action}</span>
            </button>
          );
        })}
      </div>

      {/* Job-by-job table */}
      <Card className="overflow-hidden" label="Job-by-job profit">
        <CardHead
          title="Job-by-Job Profit"
          meta={`Geofence hours · net after ${OVERHEAD_RATE * 100}% overhead`}
          right={
            <Tabs<Filter>
              label="Filter jobs"
              value={filter}
              onChange={setFilter}
              items={[
                { key: "all", label: "All", count: SCORE_ROWS.length },
                { key: "high", label: "High Margin", count: SCORE_ROWS.filter(isHigh).length },
                { key: "over", label: "Over Budget", count: SCORE_ROWS.filter(isOver).length },
              ]}
            />
          }
        />
        <table className="w-full text-[13px]">
          <thead>
            <tr>
              <Th className="!px-3 !pt-1 first:!pl-5 last:!pr-5">Job</Th>
              <Th className="!px-3 !pt-1 first:!pl-5 last:!pr-5">Crew</Th>
              <Th className="!px-3 !pt-1 first:!pl-5 last:!pr-5">Quoted vs. Actual</Th>
              <Th className="!px-3 !pt-1 first:!pl-5 last:!pr-5" right>Revenue</Th>
              <Th className="!px-3 !pt-1 first:!pl-5 last:!pr-5" right>Gross</Th>
              <Th className="!px-3 !pt-1 first:!pl-5 last:!pr-5" right>Real Net</Th>
              <Th className="!px-3 !pt-1 first:!pl-5 last:!pr-5" right>Net Margin</Th>
              <Th className="!px-3 !pt-1 first:!pl-5 last:!pr-5" right>Net / Crew-Hr</Th>
              <Th className="!px-3 !pt-1 first:!pl-5 last:!pr-5">Status</Th>
            </tr>
          </thead>
          <motion.tbody key={filter} variants={ROWS} initial="hidden" animate="show">
            {rows.map((r) => {
              const h = rowHealth(r);
              const diff = r.actualHrs - r.quotedHrs;
              const hot = r.id === focusRow;
              return (
                <motion.tr
                  key={r.id}
                  variants={ROW}
                  ref={hot ? focusRef : undefined}
                  onClick={() => openJob(scoreRowWorkId(r.id))}
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && openJob(scoreRowWorkId(r.id))}
                  className={cx("cursor-pointer border-t border-line/70 transition-colors duration-150 hover:bg-canvas/70", hot && "animate-flash shadow-[inset_3px_0_0_0_var(--color-orange)]")}
                >
                  <td className="px-3 py-2.5 first:pl-5 last:pr-5">
                    <p className="whitespace-nowrap font-semibold leading-tight">{r.customer}</p>
                    <p className="mt-0.5 whitespace-nowrap text-xs leading-tight text-muted">{r.job}</p>
                  </td>
                  <td className="px-3 py-2.5 first:pl-5 last:pr-5"><CrewChip crew={r.crew} /></td>
                  <td className="px-3 py-2.5 first:pl-5 last:pr-5">
                    <HoursBar r={r} />
                    <p className="num mt-1.5 whitespace-nowrap text-xs">
                      {hrs(r.quotedHrs)} <span className="text-faint">→</span> {hrs(r.actualHrs)}{" "}
                      <span className={cx("font-medium", diff > 0 ? "text-over" : diff < 0 ? "text-leaf" : "text-muted")}>
                        {diff === 0 ? "on time" : `${diff > 0 ? "+" : "−"}${hrs(Math.abs(diff))}`}
                      </span>
                    </p>
                  </td>
                  <td className="num whitespace-nowrap px-3 py-2.5 first:pl-5 last:pr-5 text-right">{usd(r.revenue)}</td>
                  <td className="num whitespace-nowrap px-3 py-2.5 first:pl-5 last:pr-5 text-right text-muted">{usd(r.gross)}</td>
                  <td className="num whitespace-nowrap px-3 py-2.5 first:pl-5 last:pr-5 text-right font-medium">{usd(r.net)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 first:pl-5 last:pr-5 text-right"><MarginBar margin={r.net / r.revenue} /></td>
                  <td className={cx("num whitespace-nowrap px-3 py-2.5 first:pl-5 last:pr-5 text-right font-medium", h === "red" ? "text-over" : h === "green" ? "text-leaf" : "text-ink")}>{usd(r.net / r.actualHrs)}</td>
                  <td className="px-3 py-2.5 first:pl-5 last:pr-5"><HealthBadge health={h} label={BADGE[h]} /></td>
                </motion.tr>
              );
            })}
          </motion.tbody>
          <tfoot>
            <tr className="num border-t border-line/70 bg-canvas/50 font-semibold">
              <td className="whitespace-nowrap px-3 py-3 first:pl-5 last:pr-5" colSpan={2}>{filter === "all" ? "Week total" : `${rows.length} jobs`}</td>
              <td className="whitespace-nowrap px-3 py-3 first:pl-5 last:pr-5 text-xs">{hrs(sum(rows, "quotedHrs"))} → {hrs(sum(rows, "actualHrs"))}</td>
              <td className="px-3 py-3 first:pl-5 last:pr-5 text-right">{usd(sum(rows, "revenue"))}</td>
              <td className="px-3 py-3 first:pl-5 last:pr-5 text-right">{usd(sum(rows, "gross"))}</td>
              <td className="px-3 py-3 first:pl-5 last:pr-5 text-right">{usd(sum(rows, "net"))}</td>
              <td className="px-3 py-3 first:pl-5 last:pr-5 text-right">{pct(marginOf(rows))}</td>
              <td className="px-3 py-3 first:pl-5 last:pr-5 text-right">{usd(perHr(rows))}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </Card>
    </div>
  );
}

/** Three plain sentences off the week's own numbers: the weakest work, where the hours went, and the one pricing move. */
function WhereToImprove() {
  const types = [...byJobType()].sort((a, b) => a.perHr - b.perHr);
  const worst = types[0];
  const worstRow = SCORE_ROWS.filter((r) => r.type === worst.type).sort((a, b) => a.net - b.net)[0];
  const tight = tightGateRows();
  const tightOver = sum(tight, "actualHrs") - sum(tight, "quotedHrs");
  const tightCrew = tight[0]?.crew ?? "A";
  const haul = SCORE_ROWS.filter((r) => r.tag === "Wood haul");
  const haulOver = sum(haul, "actualHrs") - sum(haul, "quotedHrs");
  const weekOver = WEEK.actual - WEEK.quoted;
  const buffer = sum(tight, "revenue") * 0.25;
  const haulLine = ADDONS.find((a) => a.key === "haul")!.price * haul.length;
  const items = [
    {
      head: "Least per crew-hour",
      body: <><span className="font-semibold text-ink">{worst.type}</span> netted {usd(worst.perHr)} a crew-hour against a week average of {usd(perHr(SCORE_ROWS))}. The {worstRow.customer} job kept {usd(worstRow.net)} of {usd(worstRow.revenue)}.</>,
    },
    {
      head: `What drove the +${hrs(weekOver)} overrun`,
      body: <><span className="font-semibold text-ink">Crew {tightCrew} behind gates under 48″</span> ran +{hrs(tightOver)} on {tight.length} removals, and the unpriced wood haul at {haul[0]?.customer} added +{hrs(haulOver)} for Crew {haul[0]?.crew}.</>,
    },
    {
      head: "The pricing move for next week",
      body: <><span className="font-semibold text-ink">Add 25% to every tight-gate removal and price hauling as its own {usd(ADDONS.find((a) => a.key === "haul")!.price)} line.</span> On last week&apos;s jobs that is about +{usd(buffer + haulLine)} of net.</>,
    },
  ];
  return (
    <Card label="Where to improve this week" className="overflow-hidden">
      <CardHead title="Where to Improve This Week" meta={`From the ${SCORE_WEEK} scorecard`} className="!min-h-[44px] !py-2" />
      <ol className="grid grid-cols-3 divide-x divide-line border-t border-line" data-testid="where-to-improve">
        {items.map((it, i) => (
          <li key={it.head} className="px-5 py-3.5">
            <p className="flex items-center gap-2">
              <span className="num grid size-[18px] shrink-0 place-items-center rounded-[4px] bg-rail text-[11px] font-semibold text-white">{i + 1}</span>
              <Eyebrow className="!whitespace-normal">{it.head}</Eyebrow>
            </p>
            <p className="num mt-2 text-[13px] leading-relaxed text-muted">{it.body}</p>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** Quoted hours as a tick, actual hours as a bar. */
function HoursBar({ r }: { r: ScoreRow }) {
  const max = Math.max(r.quotedHrs, r.actualHrs) * 1.08;
  const over = r.actualHrs > r.quotedHrs * 1.1;
  return (
    <div className="relative h-1.5 w-full min-w-[120px] rounded-full bg-pill/70" aria-hidden>
      <Grow frac={r.actualHrs / max} delay={0.1} className={cx("rounded-full", over ? "bg-conflict" : r.actualHrs > r.quotedHrs ? "bg-gold" : "bg-leaf")} />
      <div className="absolute -top-[3px] h-3 w-0.5 rounded-full bg-ink" style={{ left: `${(r.quotedHrs / max) * 100}%` }} />
    </div>
  );
}

// ── Report building blocks ───────────────────────────────────

const SPLIT = "grid grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-8";

function Takeaway({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-2.5 rounded-lg bg-canvas/80 px-4 py-3 text-[13px] leading-relaxed text-ink ring-1 ring-rail/[0.04]">
      <Sparkles className="mt-1 size-3.5 shrink-0 text-orange" strokeWidth={1.9} />
      <p className="num">{children}</p>
    </div>
  );
}

function Tile({ label, value, sub, tone }: { label: ReactNode; value: ReactNode; sub?: ReactNode; tone?: string }) {
  return (
    <div className="rounded-lg bg-white px-3.5 py-2.5 ring-1 ring-rail/[0.08]">
      <div className="text-[11px] font-medium text-muted">{label}</div>
      <p className={cx("num mt-0.5 text-base font-semibold leading-tight", tone)}>{value}</p>
      {sub && <p className="num mt-0.5 whitespace-nowrap text-[11px] text-muted">{sub}</p>}
    </div>
  );
}

interface BarRow {
  key: string;
  label: string;
  note?: ReactNode;
  frac: number;
  fill: string;
  value: string;
  sub?: string;
  tip: ReactNode;
}

/** Horizontal bar comparison: bars grow in, the hovered row lifts and shows its numbers. */
function HBars({ rows, marker }: { rows: BarRow[]; marker?: { frac: number; label: string } }) {
  const [hot, setHot] = useState<string | null>(null);
  return (
    <div className="space-y-1" onPointerLeave={() => setHot(null)}>
      {rows.map((r, i) => (
        <div
          key={r.key}
          onPointerEnter={() => setHot(r.key)}
          className={cx("grid grid-cols-[176px_minmax(0,1fr)_88px] items-center gap-3 rounded-lg px-2 py-1.5 transition duration-150", hot === r.key && "bg-canvas/80", hot && hot !== r.key && "opacity-50")}
        >
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium leading-tight">{r.label}</p>
            {r.note && <div className="num mt-0.5 whitespace-nowrap text-[11px] leading-tight text-muted">{r.note}</div>}
          </div>
          <div className="relative h-5">
            <div className="absolute inset-0 overflow-hidden rounded-md bg-pill/50">
              <Grow frac={Math.max(0.02, r.frac)} delay={i * 0.05} className={cx("rounded-md", r.fill)} />
            </div>
            {marker && (
              <span className="absolute -inset-y-1.5 w-px bg-ink/50" style={{ left: `${marker.frac * 100}%` }}>
                {i === 0 && <span className="num absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-medium text-muted">{marker.label}</span>}
              </span>
            )}
            <Tip
              show={hot === r.key}
              className="top-1/2 -translate-y-1/2 space-y-0.5"
              style={r.frac > 0.55 ? { right: `calc(${(1 - Math.min(1, r.frac)) * 100}% + 8px)` } : { left: `calc(${Math.max(0.02, r.frac) * 100}% + 8px)` }}
            >
              {r.tip}
            </Tip>
          </div>
          <p className="num text-right text-[13px] font-semibold leading-tight">
            {r.value}
            {r.sub && <span className="block text-[11px] font-normal text-muted">{r.sub}</span>}
          </p>
        </div>
      ))}
    </div>
  );
}

// ── Reports ──────────────────────────────────────────────────

function PnlReport() {
  const { revenue, gross, overhead, net } = WEEK;
  const [hot, setHot] = useState<string | null>(null);
  const fills = ["bg-orange", "bg-gold", "bg-bark/80"];
  // Revenue walks down through job costs to gross profit, then through overhead to what is really kept.
  const steps: { label: string; amount: number; start: number; fill: string; kind: "total" | "cost" | "net"; share?: boolean }[] = [
    { label: "Revenue", amount: revenue, start: 0, fill: "bg-rail", kind: "total" },
    ...COST_SPLIT.map((c, i) => ({
      label: c.label,
      amount: -c.amount,
      start: revenue - COST_SPLIT.slice(0, i + 1).reduce((s, x) => s + x.amount, 0),
      fill: fills[i],
      kind: "cost" as const,
    })),
    { label: "Gross Profit", amount: gross, start: 0, fill: "bg-forest/55", kind: "total", share: true },
    { label: OVERHEAD_LABEL, amount: -overhead, start: net, fill: "bg-ink/45", kind: "cost" },
    { label: "Real Net Profit", amount: net, start: 0, fill: "bg-leaf", kind: "net", share: true },
  ];
  const money = (n: number) => (n < 0 ? `−${usd(-n)}` : usd(n));
  return (
    <div className={SPLIT}>
      <div>
        <div className="relative flex h-[196px] gap-3 pt-6" onPointerLeave={() => setHot(null)}>
          {[0.25, 0.5, 0.75, 1].map((g) => (
            <span key={g} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-line" style={{ bottom: `${g * (196 - 24)}px` }} />
          ))}
          <span className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-line-strong" />
          {steps.map((s, i) => {
            const h = Math.abs(s.amount) / revenue;
            const b = s.start / revenue;
            const cost = s.kind === "cost";
            return (
              <div key={s.label} className="relative h-full min-w-0 flex-1" onPointerEnter={() => setHot(s.label)}>
                <div className={cx("absolute inset-x-0 transition-opacity duration-150", hot && hot !== s.label && "opacity-45")} style={{ bottom: `${b * 100}%`, height: `${h * 100}%` }}>
                  {i > 0 && <span className="absolute right-full top-0 w-3 border-t border-dashed border-ink/25" />}
                  <motion.div
                    className={cx("size-full rounded-[3px]", s.fill)}
                    style={{ originY: cost ? 0 : 1 }}
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{ duration: 0.45, ease: EASE, delay: i * 0.07 }}
                  />
                  <motion.p
                    className={cx("num absolute left-1/2 -top-5 -translate-x-1/2 whitespace-nowrap text-center text-xs font-semibold", s.kind === "net" ? "text-leaf" : "text-ink")}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.25 + i * 0.07 }}
                  >
                    {money(s.amount)}
                    {s.share && <span className={cx("font-medium", s.kind === "net" ? "text-leaf/80" : "text-muted")}> · {pct(h)}</span>}
                  </motion.p>
                  <Tip show={hot === s.label} className={cx("top-0 space-y-0.5", i < steps.length - 2 ? "left-full ml-2" : "right-full mr-2")}>
                    <p className="font-semibold text-white">{s.label}</p>
                    <TipRow label="Amount" value={money(s.amount)} />
                    <TipRow label="Of revenue" value={pct(h)} tone={cost ? "text-gold" : "text-mint"} />
                  </Tip>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex gap-3">
          {steps.map((s) => (
            <p key={s.label} className={cx("min-w-0 flex-1 text-balance text-center text-[11px] leading-tight", hot === s.label || s.kind === "net" ? "font-medium text-ink" : "text-muted")}>{s.label}</p>
          ))}
        </div>
      </div>
      <div className="space-y-2.5">
        <Takeaway>
          Kept {usd(net)} of {usd(revenue)}. Gross was {pct(gross / revenue)}; workers&apos; comp, insurance, truck notes, shop and office took {pct(overhead / revenue)}, leaving {pct(net / revenue)} real net.
        </Takeaway>
        <div className="grid grid-cols-2 gap-2.5">
          {(["A", "B"] as CrewId[]).map((c) => (
            <Tile key={c} label={<CrewChip crew={c} className="!text-xs" />} value={usd(sum(crewRows(c), "net"))} sub={`${pct(marginOf(crewRows(c)))} net of ${usd(sum(crewRows(c), "revenue"))}`} />
          ))}
        </div>
      </div>
    </div>
  );
}

function TypeReport() {
  const types = byJobType();
  const avg = WEEK.net / WEEK.revenue;
  const scale = 0.5;
  const last = types[types.length - 1];
  return (
    <div className={SPLIT}>
      <div className="pt-4">
        <HBars
          marker={{ frac: avg / scale, label: `avg ${pct(avg)}` }}
          rows={types.map((t) => ({
            key: t.type,
            label: t.type,
            note: `${t.jobs} ${t.jobs === 1 ? "job" : "jobs"} · ${usd(t.revenue)}`,
            frac: t.margin / scale,
            fill: t.margin >= 0.25 ? "bg-leaf" : t.margin >= 0.1 ? "bg-forest/55" : "bg-conflict/80",
            value: pct(t.margin),
            sub: `${usd(t.perHr)}/hr`,
            tip: (
              <>
                <p className="font-semibold text-white">{t.type}</p>
                <TipRow label="Revenue" value={usd(t.revenue)} />
                <TipRow label="Real net" value={usd(t.net)} />
                <TipRow label="Net / crew-hr" value={usd(t.perHr)} tone={t.margin >= avg ? "text-mint" : "text-gold"} />
              </>
            ),
          }))}
        />
      </div>
      <div className="space-y-2.5">
        <Takeaway>{types[0].type} leads at {pct(types[0].margin)}. {last.type} trails at {pct(last.margin)}.</Takeaway>
        <div className="grid grid-cols-2 gap-2.5">
          <Tile label="Best $/hr" value={`${usd(types[0].perHr)}/hr`} sub={types[0].type} tone="text-leaf" />
          <Tile label="Weakest $/hr" value={`${usd(last.perHr)}/hr`} sub={last.type} tone="text-over" />
        </div>
      </div>
    </div>
  );
}

function CrewReport() {
  const [hot, setHot] = useState<string | null>(null);
  const stat = (c: CrewId) => {
    const rs = crewRows(c);
    return { rev: sum(rs, "revenue"), net: sum(rs, "net"), margin: marginOf(rs), hr: perHr(rs), over: sum(rs, "actualHrs") - sum(rs, "quotedHrs"), q: sum(rs, "quotedHrs"), a: sum(rs, "actualHrs") };
  };
  const A = stat("A");
  const B = stat("B");
  const metrics: { label: string; a: number; b: number; fmt: (n: number) => string; lowerWins?: boolean }[] = [
    { label: "Revenue", a: A.rev, b: B.rev, fmt: usd },
    { label: "Real net", a: A.net, b: B.net, fmt: usd },
    { label: "Net margin", a: A.margin, b: B.margin, fmt: pct },
    { label: "Net / crew-hr", a: A.hr, b: B.hr, fmt: usd },
    { label: "Hours over", a: A.over, b: B.over, fmt: (n) => `+${hrs(n)}`, lowerWins: true },
  ];
  return (
    <div className={SPLIT}>
      <div onPointerLeave={() => setHot(null)}>
        <div className="mb-2 grid grid-cols-[1fr_112px_1fr] items-center text-xs">
          <div className="flex justify-end pr-2"><CrewChip crew="A" /></div>
          <span />
          <div className="pl-2"><CrewChip crew="B" /></div>
        </div>
        <div className="space-y-0.5">
          {metrics.map((m, i) => {
            const max = Math.max(m.a, m.b) || 1;
            const aWins = m.lowerWins ? m.a < m.b : m.a > m.b;
            const gap = Math.abs(m.a - m.b);
            return (
              <div key={m.label} onPointerEnter={() => setHot(m.label)} className={cx("relative grid grid-cols-[1fr_112px_1fr] items-center gap-2 rounded-lg px-2 py-1.5 transition duration-150", hot === m.label && "bg-canvas/80", hot && hot !== m.label && "opacity-50")}>
                <div className="flex items-center justify-end gap-2.5">
                  <span className={cx("num text-[13px]", aWins ? "font-semibold" : "text-muted")}>{m.fmt(m.a)}</span>
                  <div className="flex h-5 w-full max-w-[220px] justify-end overflow-hidden rounded-md bg-pill/50"><Grow frac={m.a / max} delay={i * 0.05} className="rounded-md bg-forest" /></div>
                </div>
                <p className="text-center text-xs font-medium text-muted">{m.label}</p>
                <div className="flex items-center gap-2.5">
                  <div className="h-5 w-full max-w-[220px] overflow-hidden rounded-md bg-pill/50"><Grow frac={m.b / max} delay={i * 0.05} className="rounded-md bg-bark" /></div>
                  <span className={cx("num text-[13px]", !aWins ? "font-semibold" : "text-muted")}>{m.fmt(m.b)}</span>
                </div>
                <Tip show={hot === m.label} className={cx("left-1/2 -translate-x-1/2", i === metrics.length - 1 ? "bottom-full mb-0.5" : "top-full mt-0.5")}>
                  <span className="font-semibold text-white">Crew {aWins ? "A" : "B"}</span> {m.lowerWins ? "tighter" : "ahead"} by <span className="font-semibold text-mint">{m.fmt(gap).replace("+", "")}</span>
                </Tip>
              </div>
            );
          })}
        </div>
      </div>
      <div className="space-y-2.5">
        <Takeaway>Crew A nets {usd(A.hr)}/hr vs {usd(B.hr)}. Vance and Fairbanks are all of B&apos;s overrun.</Takeaway>
        <div className="grid grid-cols-2 gap-2.5">
          {([["A", A], ["B", B]] as const).map(([c, s]) => (
            <Tile key={c} label={CREWS[c].foreman} value={<>{hrs(s.q)} → {hrs(s.a)}</>} sub={`+${hrs(s.over)} over quote`} tone={s.over > 3 ? "text-over" : "text-ink"} />
          ))}
        </div>
      </div>
    </div>
  );
}

function GateReport({ ruleOn }: { ruleOn: boolean }) {
  const tight = tightGateRows();
  const open = openYardRows();
  const over = sum(tight, "actualHrs") - sum(tight, "quotedHrs");
  const lost = over * CREWS.A.rate;
  const buffer = sum(tight, "revenue") * 0.25;
  const max = Math.max(perHr(tight), perHr(open));
  const row = (key: string, label: string, rs: ScoreRow[], fill: string): BarRow => ({
    key,
    label,
    note: `${rs.length} jobs · ${pct(marginOf(rs))} net margin`,
    frac: perHr(rs) / max,
    fill,
    value: `${usd(perHr(rs))}/hr`,
    tip: (
      <>
        <p className="font-semibold text-white">{label}</p>
        <TipRow label="Revenue" value={usd(sum(rs, "revenue"))} />
        <TipRow label="Real net" value={usd(sum(rs, "net"))} />
        <TipRow label="Hours" value={`${hrs(sum(rs, "quotedHrs"))} → ${hrs(sum(rs, "actualHrs"))}`} />
      </>
    ),
  });
  return (
    <div className={SPLIT}>
      <div>
        <HBars rows={[row("open", "Open-yard removals", open, "bg-leaf"), row("tight", "Tight-gate removals", tight, "bg-conflict/80")]} />
        <div className="mt-3 grid grid-cols-3 gap-2.5 px-2">
          <Tile label="Hours over quote" value={`+${hrs(over)}`} sub={`${hrs(sum(tight, "quotedHrs"))} → ${hrs(sum(tight, "actualHrs"))}`} tone="text-over" />
          <Tile label="Labor given away" value={usd(lost)} sub={`at ${usd(CREWS.A.rate)}/hr`} tone="text-over" />
          <Tile label="25% buffer adds" value={`+${usd(buffer)}`} sub="on these 2 jobs" tone="text-leaf" />
        </div>
      </div>
      <div className="space-y-2.5">
        <Takeaway>Gates under 48″ cost {usd(perHr(open) - perHr(tight))} per crew-hour.</Takeaway>
        <p className={cx("flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-xs font-medium ring-1", ruleOn ? "bg-leaf/[0.06] text-leaf ring-leaf/25" : "text-muted ring-rail/[0.08]")}>
          <span className={cx("size-2 rounded-full", ruleOn ? "bg-leaf" : "bg-line-strong")} />
          {ruleOn ? "25% tight-gate buffer active" : "Buffer rule off · Rule 1 below"}
        </p>
      </div>
    </div>
  );
}

function IronReport() {
  const rows = EQUIP_ROI.map((r) => {
    const e = EQUIPMENT.find((x) => x.id === r.id)!;
    const cost = r.hours * e.rate;
    return { ...r, name: e.name, rate: e.rate, cost, per: r.revenue / cost };
  }).sort((a, b) => b.per - a.per);
  const max = Math.max(...rows.map((r) => r.per));
  const idle = [...rows].sort((a, b) => a.days - b.days)[0];
  const total = rows.reduce((s, r) => s + r.cost, 0) + FUEL_COST;
  return (
    <div className={SPLIT}>
      <HBars
        rows={rows.map((r) => ({
          key: r.id,
          label: r.name,
          note: (
            <span className="flex items-center gap-1.5">
              <span className="flex gap-0.5" aria-hidden>
                {[0, 1, 2, 3, 4].map((d) => <span key={d} className={cx("h-1.5 w-2.5 rounded-full", d < r.days ? (r.days >= 3 ? "bg-forest" : "bg-gold") : "bg-pill")} />)}
              </span>
              {r.days}/5 days · ${r.rate}/hr
            </span>
          ),
          frac: r.per / max,
          fill: r.days >= 3 ? "bg-forest" : "bg-gold",
          value: `${r.per.toFixed(1)}×`,
          sub: `${usd(r.revenue)} worked`,
          tip: (
            <>
              <p className="font-semibold text-white">{r.name}</p>
              <TipRow label={`${hrs(r.hours)} run × $${r.rate}/hr`} value={usd(r.cost)} />
              <TipRow label="Revenue worked" value={usd(r.revenue)} />
              <TipRow label="Return" value={`${r.per.toFixed(1)}×`} tone="text-mint" />
            </>
          ),
        }))}
      />
      <div className="space-y-2.5">
        <Takeaway>Iron cost {usd(total)} incl. {usd(FUEL_COST)} fuel. The {rows[0].name} returned {rows[0].per.toFixed(1)}×.</Takeaway>
        <div className="grid grid-cols-2 gap-2.5">
          <Tile label="Top return" value={`${rows[0].per.toFixed(1)}×`} sub={rows[0].name} tone="text-leaf" />
          <Tile label="Most idle" value={`${5 - idle.days}/5 days`} sub={idle.name} tone="text-amber-ink" />
        </div>
      </div>
    </div>
  );
}
