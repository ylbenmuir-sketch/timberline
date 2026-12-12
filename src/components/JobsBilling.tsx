"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { hrs, usd } from "@/lib/data";
import { isOverrun } from "@/lib/crew";
import { NUDGE_CAP, useOnsiteMinutes, useStore, useWork } from "@/lib/store";
import { matchesFilter, searchWork, total, type WorkFilter, type WorkItem } from "@/lib/work";
import { SearchInput } from "./Clients";
import { AccountingSync } from "./Accounting";
import { StagePill } from "./Drawers";
import { AnimatedNumber, Btn, Card, CrewChip, MarginBar, ROW, ROWS, Tabs, Th, cx } from "./ui";

const TABS: { key: WorkFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "leads", label: "Leads" },
  { key: "quoted", label: "Quoted" },
  { key: "scheduled", label: "Scheduled" },
  { key: "completed", label: "Completed" },
  { key: "unpaid", label: "Unpaid" },
];

const TD = "px-4 py-3 first:pl-5 last:pr-5";

/** Actual hours for a row: live off the geofence while the crew is on site, and flagged once they pass 120% of the quote. */
function ActualHours({ w }: { w: WorkItem }) {
  const live = w.job?.status === "onsite";
  const min = useOnsiteMinutes(live ? w.job : undefined);
  const act = w.actHrs ?? (live ? min / 60 : null);
  if (act === null) return <span className="text-faint">—</span>;
  const flagged = w.estHrs !== null && isOverrun(act, w.estHrs);
  return (
    <>
      <span className={cx(flagged || (w.estHrs !== null && !live && act > w.estHrs * 1.1) ? "font-medium text-over" : live && "font-medium text-leaf")}>{live ? `${act.toFixed(1)}h` : hrs(act)}</span>
      {flagged && w.estHrs !== null && <span className="mt-0.5 block text-[11px] font-semibold leading-tight text-over" data-testid="overrun-flag">Overrun · {Math.round((act / w.estHrs) * 100)}%</span>}
    </>
  );
}

export function JobsBilling() {
  const { intent, openJob, markPaid, sendInvoice, scheduleQuote, toast, nudges } = useStore();
  const { work } = useWork();
  const [filter, setFilter] = useState<WorkFilter>(intent?.jobsFilter ?? "all");
  const [query, setQuery] = useState("");
  const q = query.toLowerCase().trim();
  const rows = work.filter((w) => matchesFilter(w, filter) && (!q || searchWork(w, q)));

  /** Only a step someone actually owes: bill it, collect it, or put a signed quote on the board. */
  const action = (w: WorkItem) => {
    if (w.toInvoice) return { label: "Send Invoice", run: () => { sendInvoice(w.id); toast(`Invoice ${w.id} sent · ${w.client}`); } };
    if (w.payment === "unpaid") return { label: "Mark Paid", run: () => { markPaid(w.id); toast(`${w.id} paid · ${usd(w.value)}`); } };
    if (w.quote?.approved)
      return {
        label: "Schedule",
        run: () => {
          const job = scheduleQuote(w.id);
          if (job) toast(`${job.id} scheduled · Crew ${job.crew}, ${["Mon", "Tue", "Wed", "Thu", "Fri"][job.day]}`);
        },
      };
    return null;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <Tabs<WorkFilter> label="Filter by stage" value={filter} onChange={setFilter} items={TABS.map((t) => ({ ...t, count: work.filter((w) => matchesFilter(w, t.key)).length }))} />
        <SearchInput value={query} onChange={setQuery} placeholder="Client, address, scope, WO #…" label="Search jobs" />
      </div>

      <AccountingSync />

      <Card className="overflow-hidden" label="Jobs and billing">
        <table className="w-full text-[13px]">
          <thead>
            <tr>
              <Th className="!px-4 first:!pl-5">Client</Th>
              <Th className="w-full !px-4">Scope</Th>
              <Th className="!px-4">Stage</Th>
              <Th className="!px-4">Crew &amp; Date</Th>
              <Th right className="!px-4">Est / Act</Th>
              <Th right className="!px-4">Value</Th>
              <Th right className="!px-4">Proj. Margin</Th>
              <Th right className="w-[124px] !px-4 last:!pr-5" />
            </tr>
          </thead>
          <motion.tbody key={`${filter}-${q}`} variants={ROWS} initial="hidden" animate="show">
            {rows.map((w) => {
              const a = action(w);
              const unsigned = !!w.quote?.sent && !w.quote.approved;
              const nudged = nudges[w.id] ?? 0;
              return (
                <motion.tr
                  key={w.id}
                  variants={ROW}
                  onClick={() => openJob(w.id)}
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && openJob(w.id)}
                  className="group cursor-pointer border-t border-line/70 transition-colors duration-150 hover:bg-canvas/70"
                >
                  <td className={cx(TD, "whitespace-nowrap")}>
                    <p className="font-semibold leading-tight">{w.client}</p>
                    <p className="mt-0.5 text-xs leading-tight text-muted">{w.address}</p>
                  </td>
                  <td className={cx(TD, "max-w-0")}>
                    <p className="truncate leading-tight" title={w.scope}>{w.scope}</p>
                    <p className="num mt-0.5 truncate text-xs leading-tight text-faint">{w.id}</p>
                  </td>
                  <td className={cx(TD, "whitespace-nowrap")}><StagePill item={w} /></td>
                  <td className={cx(TD, "whitespace-nowrap")}>
                    <div className="flex h-4 items-center">{w.crew ? <CrewChip crew={w.crew} /> : <span className="text-faint">Unassigned</span>}</div>
                    <p className="num mt-0.5 text-xs leading-tight text-muted">{w.when}</p>
                  </td>
                  <td className={cx(TD, "num whitespace-nowrap text-right")}>
                    {w.estHrs === null ? "—" : hrs(w.estHrs)} <span className="text-faint">/</span> <ActualHours w={w} />
                  </td>
                  <td className={cx(TD, "num whitespace-nowrap text-right font-medium")}>{usd(w.value)}</td>
                  <td className={cx(TD, "whitespace-nowrap text-right")}><MarginBar margin={w.econ.margin} /></td>
                  <td className={cx(TD, "whitespace-nowrap text-right")}>
                    {unsigned ? (
                      <span className="inline-flex items-center gap-2.5">
                        <span className="num text-[11px] text-faint">{nudged >= NUDGE_CAP ? `${NUDGE_CAP}/${NUDGE_CAP} max` : `${nudged}/${NUDGE_CAP} sent`}</span>
                        <Btn size="xs" disabled={nudged >= NUDGE_CAP} aria-label={`Nudge ${w.client}`} onClick={(e) => { e.stopPropagation(); openJob(w.id, { nudge: true }); }}>Nudge</Btn>
                      </span>
                    ) : a ? (
                      <Btn size="xs" variant={w.quote ? "outline" : "dark"} className="min-w-[92px]" onClick={(e) => { e.stopPropagation(); a.run(); }}>{a.label}</Btn>
                    ) : (
                      <span aria-hidden className="inline-block pr-1 text-sm text-line-strong transition duration-150 group-hover:translate-x-0.5 group-hover:text-ink">→</span>
                    )}
                  </td>
                </motion.tr>
              );
            })}
            {rows.length === 0 && (
              <tr><td colSpan={8} className="px-5 py-12 text-center text-muted">{q ? `No match for “${query}”.` : "Nothing in this stage."}</td></tr>
            )}
          </motion.tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="border-t border-line/70 bg-canvas/50 text-[13px]">
                <td className={cx(TD, "num whitespace-nowrap text-muted")} colSpan={5}>{rows.length} {rows.length === 1 ? "record" : "records"}</td>
                <td className={cx(TD, "whitespace-nowrap text-right font-semibold")}><AnimatedNumber value={total(rows)} /></td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          )}
        </table>
      </Card>
    </div>
  );
}
