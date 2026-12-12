"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { CalendarDays, ChevronRight, CircleAlert, CircleCheck, Columns3, FileText, ListFilter, Plus, Search, Wallet } from "lucide-react";
import { COLLECTED_7D, usd } from "@/lib/data";
import { isOverrun } from "@/lib/crew";
import { WEEK } from "@/lib/insights";
import { useConflict, useOnsiteMinutes, useStore, useWork } from "@/lib/store";
import { searchWork, total, type WorkItem } from "@/lib/work";
import { AccountingSync } from "./Accounting";
import { StagePill } from "./Drawers";
import { AnimatedNumber, Avatar, Btn, Card, CREW_BG, IconTile, KpiStrip, Meter, PageHeader, ROW, ROWS, Th, UTabs, cx, marginText } from "./ui";

type Tab = "all" | "onsite" | "scheduled" | "completed" | "unpaid";
const TABS: { key: Tab; label: string }[] = [
  { key: "all", label: "All jobs" },
  { key: "onsite", label: "On site" },
  { key: "scheduled", label: "Scheduled" },
  { key: "completed", label: "Completed" },
  { key: "unpaid", label: "Unpaid" },
];
const inTab = (w: WorkItem, t: Tab) =>
  t === "all" ? true
  : t === "onsite" ? w.job?.status === "onsite"
  : t === "scheduled" ? w.stage === "scheduled" && w.job?.status !== "onsite"
  : t === "completed" ? w.stage === "completed"
  : w.payment === "unpaid";

const TD = "px-3 py-3 first:pl-5 last:pr-4";
const short = (h: number) => (Number.isInteger(h) ? `${h}` : h.toFixed(1));

/** Hours against the quote: live off the geofence on site, flagged once they pass 120% of the quote. */
function HoursUsed({ w, compact }: { w: WorkItem; compact?: boolean }) {
  const live = w.job?.status === "onsite";
  const min = useOnsiteMinutes(live ? w.job : undefined);
  const act = w.actHrs ?? (live ? min / 60 : null);
  if (w.estHrs === null) return <span className="text-faint">—</span>;
  if (act === null) return <span className="text-muted">{short(w.estHrs)} hrs est.</span>;
  const over = act > w.estHrs * 1.1;
  const flagged = isOverrun(act, w.estHrs);
  // One line on a phone card: the figures, coloured when they have run over.
  if (compact) return <span className={cx("whitespace-nowrap", over || flagged ? "font-semibold text-over" : "text-muted")}>{live ? act.toFixed(1) : short(act)} / {short(w.estHrs)} hrs{flagged ? " · overrun" : ""}</span>;
  return (
    <span className="block w-[112px]">
      <span className={cx("block", over || flagged ? "font-semibold text-over" : "text-ink")}>
        {live ? act.toFixed(1) : short(act)} / {short(w.estHrs)} hrs
      </span>
      {live ? (
        <Meter frac={act / w.estHrs} tone={flagged ? "bg-conflict" : w.crew ? CREW_BG[w.crew] : "bg-emerald"} className="mt-1.5" />
      ) : flagged ? (
        <span className="mt-0.5 block text-[11px] font-semibold leading-tight text-over" data-testid="overrun-flag">Overrun · {Math.round((act / w.estHrs) * 100)}%</span>
      ) : (
        <Meter frac={act / w.estHrs} tone={over ? "bg-conflict" : "bg-line-strong"} className="mt-1.5" />
      )}
    </span>
  );
}

export function JobsBilling() {
  const { intent, openJob, openEstimate, markPaid, sendInvoice, toast, paidIds } = useStore();
  const { work } = useWork();
  const { week } = useConflict();
  const seed = intent?.jobsFilter;
  const [tab, setTab] = useState<Tab>(seed === "scheduled" || seed === "completed" || seed === "unpaid" ? seed : "all");
  const [query, setQuery] = useState("");
  const [sortValue, setSortValue] = useState(false);
  const q = query.toLowerCase().trim();
  const jobs = work.filter((w) => w.kind === "job" || w.kind === "invoice");
  const found = jobs.filter((w) => inTab(w, tab) && (!q || searchWork(w, q)));
  const rows = sortValue ? [...found].sort((a, b) => b.value - a.value) : found;

  const overdue = jobs.filter((w) => w.payment === "unpaid" && w.overdue);
  const paidNow = jobs.filter((w) => paidIds.includes(w.id));
  const owed = jobs.find((w) => w.toInvoice);

  const action = (w: WorkItem) => {
    if (w.toInvoice) return { label: "Send invoice", run: () => { sendInvoice(w.id); toast(`Invoice ${w.id} sent · ${w.client}`); } };
    if (w.payment === "unpaid") return { label: "Mark paid", run: () => { markPaid(w.id); toast(`${w.id} paid · ${usd(w.value)}`); } };
    return null;
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Jobs & billing" sub="Track every work order from scheduling through payment.">
        <Btn
          size="md"
          onClick={() => {
            if (!owed) return toast("Every finished job has been invoiced", "info");
            setTab("completed");
            openJob(owed.id);
          }}
        >
          <FileText className="size-4" />New invoice
        </Btn>
        <Btn size="md" variant="dark" onClick={() => openEstimate()}><Plus className="size-4" strokeWidth={2.25} />Add job</Btn>
      </PageHeader>

      <KpiStrip
        label="Billing this week"
        items={[
          { label: "This week", value: <AnimatedNumber value={week.reduce((s, j) => s + j.price, 0)} />, sub: `${week.length} jobs`, icon: <IconTile tone="green"><CalendarDays /></IconTile>, onClick: () => setTab("scheduled") },
          { label: "Completed", value: usd(WEEK.revenue), sub: "Last week", icon: <IconTile tone="blue"><CircleCheck /></IconTile>, onClick: () => setTab("completed") },
          { label: "Collected", value: <AnimatedNumber value={COLLECTED_7D + total(paidNow)} />, sub: "Last 7 days", icon: <IconTile tone="violet"><Wallet /></IconTile> },
          {
            label: "Overdue",
            value: <AnimatedNumber value={total(overdue)} />,
            sub: overdue.length ? <span className="font-medium text-over">{overdue.length} {overdue.length === 1 ? "invoice" : "invoices"}</span> : "Nothing past due",
            icon: <IconTile tone="red"><CircleAlert /></IconTile>,
            onClick: () => setTab("unpaid"),
          },
        ]}
      />

      <AccountingSync />

      <Card className="overflow-hidden" label="Jobs and billing">
        <UTabs<Tab>
          label="Filter by status"
          value={tab}
          onChange={setTab}
          className="px-4 pt-1 md:px-5"
          items={TABS.map((t) => ({ ...t, count: jobs.filter((w) => inTab(w, t.key)).length }))}
          right={
            <span className="hidden shrink-0 items-center gap-2 pb-2.5 md:flex">
              <label className="flex h-9 w-[220px] items-center gap-2 rounded-lg border border-line-strong bg-white px-3 transition focus-within:border-emerald/60 focus-within:ring-2 focus-within:ring-emerald/15">
                <Search className="size-4 shrink-0 text-faint" />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search jobs" aria-label="Search jobs" className="w-full min-w-0 bg-transparent text-[13px] outline-none placeholder:text-faint" />
              </label>
              <Btn size="md" aria-pressed={sortValue} onClick={() => setSortValue((v) => !v)} className={cx(sortValue && "!border-emerald/40 !text-emerald")}><ListFilter className="size-4" />{sortValue ? "Highest value" : "Filter"}</Btn>
              <Btn size="md" aria-label="Columns" className="!px-2.5" onClick={() => toast("All columns are showing", "info")}><Columns3 className="size-4" /></Btn>
            </span>
          }
        />
        <div className="flex items-center gap-2 px-4 py-3 md:hidden">
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-line-strong bg-white px-3 transition focus-within:border-emerald/60 focus-within:ring-2 focus-within:ring-emerald/15">
            <Search className="size-4 shrink-0 text-faint" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search jobs" aria-label="Search jobs" className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-faint" />
          </label>
          <Btn size="lg" aria-pressed={sortValue} aria-label="Sort by highest value" onClick={() => setSortValue((v) => !v)} className={cx("!h-10 !px-3", sortValue && "!border-emerald/40 !text-emerald")}><ListFilter className="size-4" /></Btn>
        </div>
        <ul className="divide-y divide-line border-t border-line md:hidden" data-testid="job-cards">
          {rows.map((w) => {
            const a = action(w);
            return (
              <li key={w.id}>
                <div role="button" tabIndex={0} onClick={() => openJob(w.id)} onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && openJob(w.id)} className="cursor-pointer px-4 py-3.5 transition-colors active:bg-canvas">
                  <div className="flex items-start gap-3">
                    <Avatar name={w.client} />
                    <div className="min-w-0 flex-1 leading-tight">
                      <p className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-sm font-semibold">{w.client}</span>
                        <span className="num shrink-0 text-[15px] font-semibold">{usd(w.value)}</span>
                      </p>
                      <p className="mt-1 truncate text-[13px] text-ink">{w.scope}</p>
                      <p className="num mt-1 truncate text-xs text-muted">{w.id} · {w.crew ? `Crew ${w.crew}` : "Unassigned"} · {w.when}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3 pl-12">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <StagePill item={w} />
                      <span className={cx("num whitespace-nowrap text-xs font-semibold", marginText(w.econ.margin))}>{Math.round(w.econ.margin * 100)}% margin</span>
                    </span>
                    {a ? <Btn size="sm" onClick={(e) => { e.stopPropagation(); a.run(); }}>{a.label}</Btn> : <span className="num text-xs text-muted"><HoursUsed w={w} compact /></span>}
                  </div>
                </div>
              </li>
            );
          })}
          {rows.length === 0 && <li className="px-4 py-12 text-center text-[13px] text-muted">{q ? `No match for “${query}”.` : "Nothing here right now."}</li>}
        </ul>
        <table className="hidden w-full text-[13px] md:table">
          <thead>
            <tr className="bg-canvas/50">
              <Th className="!px-3 first:!pl-5">Client</Th>
              <Th className="w-full !px-3">Work order</Th>
              <Th className="!px-3">Status</Th>
              <Th className="!px-3">Crew &amp; date</Th>
              <Th className="!px-3">Hours used</Th>
              <Th right className="!px-3">Value</Th>
              <Th right className="!px-3">Est. margin</Th>
              <Th right className="w-[116px] !px-3 last:!pr-4" />
            </tr>
          </thead>
          <motion.tbody key={`${tab}-${q}-${sortValue}`} variants={ROWS} initial="hidden" animate="show">
            {rows.map((w) => {
              const a = action(w);
              return (
                <motion.tr
                  key={w.id}
                  variants={ROW}
                  onClick={() => openJob(w.id)}
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && openJob(w.id)}
                  className="group cursor-pointer border-t border-line transition-colors duration-150 hover:bg-canvas/70"
                >
                  <td className={cx(TD, "whitespace-nowrap")}>
                    <span className="flex items-center gap-3">
                      <Avatar name={w.client} />
                      <span className="leading-tight">
                        <span className="block font-semibold">{w.client}</span>
                        <span className="mt-0.5 block text-xs text-muted">{w.address}</span>
                      </span>
                    </span>
                  </td>
                  <td className={cx(TD, "max-w-0")}>
                    <p className="truncate font-semibold leading-tight" title={w.scope}>{w.scope}</p>
                    <p className="num mt-0.5 truncate text-xs leading-tight text-muted">{w.id}</p>
                  </td>
                  <td className={cx(TD, "whitespace-nowrap")}><StagePill item={w} /></td>
                  <td className={cx(TD, "whitespace-nowrap")}>
                    {w.crew ? (
                      <span className="flex items-center gap-2 font-medium leading-tight"><span className={cx("size-2 rounded-full", CREW_BG[w.crew])} />Crew {w.crew}</span>
                    ) : (
                      <span className="text-faint">Unassigned</span>
                    )}
                    <p className="num mt-0.5 text-xs leading-tight text-muted">{w.when}</p>
                  </td>
                  <td className={cx(TD, "num whitespace-nowrap")}><HoursUsed w={w} /></td>
                  <td className={cx(TD, "num whitespace-nowrap text-right font-semibold")}>{usd(w.value)}</td>
                  <td className={cx(TD, "num whitespace-nowrap text-right font-semibold", marginText(w.econ.margin))}>{Math.round(w.econ.margin * 100)}%</td>
                  <td className={cx(TD, "whitespace-nowrap text-right")}>
                    {a ? (
                      <Btn size="xs" className="min-w-[92px]" onClick={(e) => { e.stopPropagation(); a.run(); }}>{a.label}</Btn>
                    ) : (
                      <ChevronRight aria-hidden className="ml-auto size-4 text-line-strong transition duration-150 group-hover:translate-x-0.5 group-hover:text-ink" />
                    )}
                  </td>
                </motion.tr>
              );
            })}
            {rows.length === 0 && (
              <tr><td colSpan={8} className="px-5 py-12 text-center text-muted">{q ? `No match for “${query}”.` : "Nothing here right now."}</td></tr>
            )}
          </motion.tbody>
        </table>
        {rows.length > 0 && (
          <div className="num flex items-center justify-between border-t border-line px-4 py-3 text-xs text-muted md:px-5">
            <span>1–{rows.length} of {rows.length} jobs</span>
            <span>Total <span className="ml-1.5 text-[13px] font-semibold text-ink"><AnimatedNumber value={total(rows)} /></span></span>
          </div>
        )}
      </Card>
    </div>
  );
}
