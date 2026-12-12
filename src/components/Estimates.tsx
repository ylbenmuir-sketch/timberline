"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence } from "framer-motion";
import { CalendarCheck, Clock, ExternalLink, FilePen, History, ListFilter, MessageSquareText, MoreHorizontal, Plus, Send } from "lucide-react";
import { DAYS, TODAY, hrs, usd } from "@/lib/data";
import { NUDGE_CAP, useStore, useWork } from "@/lib/store";
import { openDays, pipelineOf, readyToSchedule, total, type WorkItem } from "@/lib/work";
import { StagePill } from "./Drawers";
import { LeadFormModal } from "./LeadForm";
import { QUICK_ADD } from "./NewEstimate";
import { Avatar, Btn, CARD, Callout, Card, Photo, Pill, Tabs, TextAction, Th, UTabs, PageHeader, cx } from "./ui";

type Tab = "pipeline" | "approved" | "declined" | "templates";
type Layout = "board" | "list";

const TODAY_DAY = Number(TODAY.date.split(" ")[1]);
/** A sent quote this many days old is due a follow-up. */
const FOLLOW_UP_AFTER = 5;

const sentDay = (w: WorkItem) => Number(/Sent Dec (\d+)/.exec(w.quote?.sent ?? "")?.[1] ?? TODAY_DAY);
const daysOut = (w: WorkItem) => Math.max(0, TODAY_DAY - sentDay(w));
const sentOn = (w: WorkItem) => (w.quote?.sent ?? "").split(" · ")[0] || "Sent today";
/** `viewed 3×` → `Viewed 3×`. A quote with nothing after the date has simply been delivered. */
function sentStatus(w: WorkItem) {
  const note = (w.quote?.sent ?? "").split(" · ")[1];
  if (!note || /follow-up/i.test(note)) return "Delivered";
  return note[0].toUpperCase() + note.slice(1);
}
const clock12 = (t: string) => t.replace(/([ap])$/, (_, m: string) => (m === "a" ? " AM" : " PM"));

function Column({ dot, title, items, children }: { dot: string; title: string; items: WorkItem[]; children: ReactNode }) {
  return (
    <section aria-label={title} className="min-w-0">
      <div className="flex h-9 items-center gap-2.5">
        <span className={cx("size-2 shrink-0 rounded-full", dot)} />
        <h2 className="whitespace-nowrap text-[17px] font-semibold tracking-tight">{title}</h2>
        <span className="num grid h-5 min-w-5 place-items-center rounded-md bg-pill/80 px-1.5 text-xs font-semibold text-muted">{items.length}</span>
        <span className="num ml-auto whitespace-nowrap text-[15px] font-semibold">{usd(total(items))}</span>
      </div>
      <div className="mt-2 space-y-3.5">{children}</div>
    </section>
  );
}

const CARD_BTN = cx(CARD, "block w-full cursor-pointer p-4 text-left transition-shadow duration-150 hover:shadow-lift");
const Dots = () => <MoreHorizontal aria-hidden className="size-4 shrink-0 text-faint" />;

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-line-strong px-4 py-8 text-center text-[13px] text-muted">{children}</p>;
}

export function Estimates() {
  const { openJob, openEstimate, go, jobs, visits, nudges, scheduleQuote, toast } = useStore();
  const { work } = useWork();
  const [tab, setTab] = useState<Tab>("pipeline");
  const [layout, setLayout] = useState<Layout>("board");
  const [formOpen, setFormOpen] = useState(false);

  const pipeline = pipelineOf(work);
  const approved = readyToSchedule(work);
  const site = pipeline.filter((w) => w.stage === "lead" || !w.quote?.sent);
  const sent = pipeline.filter((w) => !!w.quote?.sent);
  const awaiting = sent.filter((w) => daysOut(w) < FOLLOW_UP_AFTER);
  const followUp = sent.filter((w) => daysOut(w) >= FOLLOW_UP_AFTER);
  const gap = openDays(jobs)[0];

  const visitLine = (w: WorkItem) => {
    const v = visits.find((x) => x.client === w.client);
    if (!v) return w.lead?.received ?? w.when;
    const day = v.day === TODAY.dayIndex ? "Today" : v.day === TODAY.dayIndex + 1 ? "Tomorrow" : DAYS[v.day].short;
    return `${day}, ${clock12(v.time)}`;
  };

  const onKey = (id: string) => (e: React.KeyboardEvent) => e.key === "Enter" && e.target === e.currentTarget && openJob(id);
  const stop = (fn: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    fn();
  };

  const quoteHead = (w: WorkItem) => (
    <>
      <div className="flex items-start gap-3">
        <Avatar name={w.client} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold leading-tight">{w.client}</p>
          <p className="num mt-1 text-xs leading-tight text-muted">Est. {w.id.replace("Q-", "")}</p>
        </div>
        <Dots />
      </div>
      <div className="mt-3.5 flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate text-sm font-medium" title={w.scope}>{w.scope}</p>
        <p className="num shrink-0 text-[17px] font-semibold tracking-tight">{usd(w.value)}</p>
      </div>
    </>
  );

  const scheduleCopy = !approved.length
    ? "No approved estimates are waiting for a day. Signed quotes land here the moment they come in."
    : gap
      ? `${approved.length} approved ${approved.length === 1 ? "estimate" : "estimates"} could fill Crew ${gap.crew}’s open ${["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"][gap.day]}.`
      : `${approved.length} approved ${approved.length === 1 ? "estimate is" : "estimates are"} waiting for a day. Both crews are booked through Friday.`;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Estimates"
        stats={[
          <span key="n" data-testid="estimates-open">{pipeline.length} open {pipeline.length === 1 ? "estimate" : "estimates"}</span>,
          <span key="v">{usd(total(pipeline))} in potential work</span>,
        ]}
      >
        <Btn size="md" onClick={() => setFormOpen(true)}><ExternalLink className="size-4" />Lead form</Btn>
        <Btn size="md" variant="dark" onClick={() => setFormOpen(true)}><Plus className="size-4" strokeWidth={2.25} />Add lead</Btn>
      </PageHeader>

      <UTabs<Tab>
        label="Estimate stages"
        value={tab}
        onChange={setTab}
        items={[
          { key: "pipeline", label: "Pipeline", count: pipeline.length },
          { key: "approved", label: "Approved", count: approved.length || undefined },
          { key: "declined", label: "Declined" },
          { key: "templates", label: "Templates" },
        ]}
        right={
          tab === "pipeline" && (
            <span className="hidden items-center gap-2.5 md:flex">
              <Tabs<Layout> label="Layout" value={layout} onChange={setLayout} items={[{ key: "board", label: "Board" }, { key: "list", label: "List" }]} />
              <Btn size="sm" onClick={() => toast("Showing every open estimate", "info")}><ListFilter className="size-4" />Filter</Btn>
            </span>
          )
        }
      />

      {/* A phone always gets the board: its columns stack into one scroll of cards. */}
      {tab === "pipeline" && (
        <div className={cx("grid grid-cols-1 items-start gap-x-5 gap-y-5 md:grid-cols-3 md:gap-y-4", layout === "list" && "md:hidden")} data-testid="estimate-board">
          <Column dot="bg-orange" title="Site visits" items={site}>
            {site.map((w, i) => (
              <div key={w.id} role="button" tabIndex={0} onClick={() => openJob(w.id)} onKeyDown={onKey(w.id)} className={CARD_BTN} data-card={w.id}>
                <div className="flex gap-4">
                  <Photo client={w.client} kind={w.lead?.pin.kind ?? w.quote?.pins[0]?.kind} src={w.lead?.photoUrl} className="size-[72px] md:size-[88px]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-[15px] font-semibold leading-tight">{w.client}</p>
                      <Dots />
                    </div>
                    <p className="mt-1.5 truncate text-[13px] font-medium leading-tight" title={w.scope}>{w.scope}</p>
                    <p className="num mt-1 truncate text-xs leading-tight text-muted">{w.address}</p>
                    <p className="num mt-1.5 text-[15px] font-semibold leading-tight">{usd(w.value)}</p>
                  </div>
                </div>
                <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-line pt-3">
                  <p className="num flex min-w-0 items-center gap-2 text-[13px] text-muted">
                    <Clock className="size-4 shrink-0 text-orange" strokeWidth={1.9} />
                    <span className="truncate">{visitLine(w)}</span>
                    {!w.lead && <Pill>Draft</Pill>}
                  </p>
                  {w.lead ? (
                    <Btn size="sm" variant={i === 0 ? "dark" : "outline"} onClick={stop(() => openEstimate({ leadId: w.lead!.id }))}><FilePen className="size-3.5" />Build estimate</Btn>
                  ) : (
                    <Btn size="sm" onClick={stop(() => openJob(w.id))}><FilePen className="size-3.5" />Open estimate</Btn>
                  )}
                </div>
              </div>
            ))}
            {site.length === 0 && <Empty>Every lead has an estimate.</Empty>}
          </Column>

          <Column dot="bg-sky" title="Awaiting response" items={awaiting}>
            {awaiting.map((w) => (
              <div key={w.id} role="button" tabIndex={0} onClick={() => openJob(w.id)} onKeyDown={onKey(w.id)} className={CARD_BTN} data-card={w.id}>
                {quoteHead(w)}
                <p className="num mt-2 flex items-center gap-2 text-[13px] text-muted"><Send className="size-3.5 shrink-0" strokeWidth={1.9} />{sentOn(w)}</p>
                <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-line pt-3">
                  <Pill tone={/viewed|signed/i.test(sentStatus(w)) ? "info" : "neutral"}>{sentStatus(w)}</Pill>
                  <TextAction onClick={stop(() => openJob(w.id))}>View estimate</TextAction>
                </div>
              </div>
            ))}
            {awaiting.length === 0 && <Empty>Nothing out with a homeowner right now.</Empty>}
          </Column>

          <Column dot="bg-[#7A5AF8]" title="Follow-up due" items={followUp}>
            {followUp.map((w) => {
              const n = nudges[w.id] ?? 0;
              return (
                <div key={w.id} role="button" tabIndex={0} onClick={() => openJob(w.id)} onKeyDown={onKey(w.id)} className={CARD_BTN} data-card={w.id}>
                  {quoteHead(w)}
                  <p className="num mt-2 flex items-center gap-2 text-[13px] text-muted"><History className="size-3.5 shrink-0" strokeWidth={1.9} />{sentOn(w)}</p>
                  <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-line pt-3">
                    <span className="flex min-w-0 items-center gap-2">
                      <Pill tone="orange">{daysOut(w)} days ago</Pill>
                      <span className="num truncate text-xs text-faint" data-testid="board-nudge-count">{n >= NUDGE_CAP ? `${NUDGE_CAP}/${NUDGE_CAP} max` : `${n}/${NUDGE_CAP} sent`}</span>
                    </span>
                    <Btn size="sm" disabled={n >= NUDGE_CAP} aria-label={`Follow up with ${w.client}`} onClick={stop(() => openJob(w.id, { nudge: true }))}><MessageSquareText className="size-3.5" />Follow up</Btn>
                  </div>
                </div>
              );
            })}
            {followUp.length === 0 && <Empty>No follow-ups due.</Empty>}
          </Column>

          <Callout label="Ready to schedule" className="md:col-span-2 md:col-start-2">
            <div className="px-5 py-5 md:px-6">
              <p className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight"><CalendarCheck className="size-5 text-mint" strokeWidth={1.75} />Ready to schedule</p>
              <p className="num mt-3 text-sm text-mist md:max-w-[60%]">{scheduleCopy}</p>
              <Btn variant="lime" size="md" className="mt-4" onClick={() => go("schedule", gap ? { fillSlot: { crew: gap.crew, day: gap.day } } : undefined)}>
                <span aria-hidden>→</span>Review availability
              </Btn>
            </div>
          </Callout>
        </div>
      )}

      {tab === "pipeline" && layout === "list" && (
        <Card className="overflow-hidden max-md:hidden" label="Open estimates">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-line bg-canvas/60">
                <Th>Client</Th>
                <Th className="w-full">Scope</Th>
                <Th>Stage</Th>
                <Th>Sent / received</Th>
                <Th right>Value</Th>
              </tr>
            </thead>
            <tbody>
              {pipeline.map((w) => (
                <tr key={w.id} onClick={() => openJob(w.id)} tabIndex={0} onKeyDown={onKey(w.id)} className="cursor-pointer border-t border-line first:border-t-0 transition-colors hover:bg-canvas/70">
                  <td className="whitespace-nowrap px-5 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={w.client} />
                      <div>
                        <p className="font-semibold leading-tight">{w.client}</p>
                        <p className="num mt-0.5 text-xs leading-tight text-muted">{w.address}</p>
                      </div>
                    </div>
                  </td>
                  <td className="max-w-0 px-5 py-3">
                    <p className="truncate font-medium leading-tight">{w.scope}</p>
                    <p className="num mt-0.5 text-xs leading-tight text-faint">{w.id}</p>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3"><StagePill item={w} /></td>
                  <td className="num whitespace-nowrap px-5 py-3 text-muted">{w.when}</td>
                  <td className="num whitespace-nowrap px-5 py-3 text-right font-semibold">{usd(w.value)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-line bg-canvas/50">
                <td colSpan={4} className="num px-5 py-3 text-muted">{pipeline.length} open</td>
                <td className="num px-5 py-3 text-right font-semibold">{usd(total(pipeline))}</td>
              </tr>
            </tfoot>
          </table>
        </Card>
      )}

      {tab === "approved" && (
        <Card className="overflow-hidden" label="Approved estimates">
          {approved.length === 0 ? (
            <p className="px-5 py-14 text-center text-[13px] text-muted">No signed estimates are waiting for a slot.</p>
          ) : (
            <ul className="divide-y divide-line">
              {approved.map((w) => (
                <li key={w.id} className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-3.5 md:flex-nowrap md:px-5">
                  <Avatar name={w.client} />
                  <button onClick={() => openJob(w.id)} className="min-w-0 flex-1 text-left">
                    <p className="truncate text-sm font-semibold leading-tight">{w.client}</p>
                    <p className="num mt-1 truncate text-xs leading-tight text-muted">{w.id} · {w.scope}{w.estHrs !== null ? ` · ${hrs(w.estHrs)}` : ""}</p>
                  </button>
                  <p className="num text-right text-[15px] font-semibold md:hidden">{usd(w.value)}</p>
                  <span className="max-md:ml-[52px] max-md:flex-1"><Pill tone="good">{w.when}</Pill></span>
                  <p className="num hidden w-20 text-right text-[15px] font-semibold md:block">{usd(w.value)}</p>
                  <Btn
                    size="sm"
                    variant="dark"
                    onClick={() => {
                      const job = scheduleQuote(w.id);
                      if (job) toast(`${job.id} scheduled · Crew ${job.crew}, ${DAYS[job.day].short}`);
                    }}
                  >
                    <CalendarCheck className="size-3.5" />Schedule
                  </Btn>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === "declined" && (
        <Card label="Declined estimates">
          <div className="px-5 py-16 text-center">
            <p className="text-[15px] font-semibold">No declined estimates</p>
            <p className="mt-1.5 text-[13px] text-muted">When a homeowner passes on a quote it is kept here with the reason, so the next one is priced smarter.</p>
          </div>
        </Card>
      )}

      {tab === "templates" && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-4">
          {QUICK_ADD.map((t) => (
            <div key={t.desc} className={cx(CARD, "flex flex-col p-5")}>
              <p className="text-[15px] font-semibold tracking-tight">{t.desc}</p>
              <p className="num mt-1.5 text-[13px] text-muted">{hrs(t.hours)} crew time{t.dump ? " · dump fee included" : ""}</p>
              <div className="mt-5 flex items-end justify-between gap-3">
                <p className="num text-[22px] font-semibold leading-none tracking-tight">{usd(t.price)}</p>
                <Btn size="sm" onClick={() => openEstimate({ line: { desc: t.desc, hours: t.hours, price: t.price } })}>Use template</Btn>
              </div>
            </div>
          ))}
        </div>
      )}

      <AnimatePresence>{formOpen && <LeadFormModal key="lead-form" onClose={() => setFormOpen(false)} />}</AnimatePresence>
    </div>
  );
}
