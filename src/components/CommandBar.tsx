"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ChartNoAxesColumn, ClipboardList, CornerDownLeft, Plus, Search, Shuffle, Sparkles, User } from "lucide-react";
import { usd } from "@/lib/data";
import { buildAnswers, matchAnswers, type Answer } from "@/lib/insights";
import { useStore, useWork } from "@/lib/store";
import { searchClient, searchWork } from "@/lib/work";
import { Btn, SPRING_SOFT, Scrim, cx } from "./ui";

interface Action {
  id: string;
  label: string;
  hint: string;
  icon: typeof Search;
  keywords: string;
  run: () => void;
}

export const COMMAND_PLACEHOLDER = "Search clients, addresses, jobs, or ask Timberline...";

export function CommandBar({ open, onClose }: { open: boolean; onClose: () => void }) {
  return <AnimatePresence>{open && <Palette key="palette" onClose={onClose} />}</AnimatePresence>;
}

function Palette({ onClose }: { onClose: () => void }) {
  const { jobs, quotes, paidIds, quotedLeadIds, invoicedIds, leads, go, openJob, openClient, setEstimateOpen } = useStore();
  const { work, clients } = useWork();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, [answer]);

  const actions: Action[] = useMemo(
    () => [
      { id: "new-estimate", label: "New Estimate", hint: "Log a call", icon: Plus, keywords: "new estimate quote lead create log call", run: () => { onClose(); setEstimateOpen(true); } },
      { id: "resolve", label: "Resolve Tuesday Spider Lift conflict", hint: "Schedule & Iron", icon: Shuffle, keywords: "resolve tuesday spider lift conflict reassign schedule", run: () => { go("schedule", { conflict: true }); onClose(); } },
      { id: "unpaid", label: "Chase unpaid invoices", hint: "Jobs & Billing", icon: ClipboardList, keywords: "chase unpaid invoices overdue billing collect", run: () => { go("jobs", { jobsFilter: "unpaid" }); onClose(); } },
      { id: "scorecard", label: "Open Friday Scorecard", hint: "Reports", icon: ChartNoAxesColumn, keywords: "open friday scorecard profit report", run: () => { go("reports"); onClose(); } },
    ],
    [go, setEstimateOpen, onClose],
  );

  const answers = useMemo(() => buildAnswers({ jobs, quotes, paidIds, quotedLeadIds, invoicedIds, leads }), [jobs, quotes, paidIds, quotedLeadIds, invoicedIds, leads]);

  const q = query.toLowerCase().trim();
  const words = q.split(/\s+/).filter((w) => w.length > 1);
  const shownActions = q ? actions.filter((a) => `${a.label} ${a.keywords}`.toLowerCase().includes(q) || (words.length > 0 && words.every((w) => a.keywords.includes(w)))) : actions;
  const matched = matchAnswers(answers, query);
  const shownAnswers = q ? matched.slice(0, 4) : answers.slice(0, 4);
  // Records only appear once there is something typed: the directory is the Clients page's job.
  const shownClients = q.length > 1 ? clients.filter((c) => searchClient(c, q)).slice(0, 4) : [];
  const shownWork = q.length > 1 ? work.filter((w) => searchWork(w, q)).slice(0, 5) : [];
  const empty = shownActions.length + shownAnswers.length + shownClients.length + shownWork.length === 0;
  const fallback = empty ? answers.slice(0, 4) : [];

  type Item = { kind: "action"; action: Action } | { kind: "answer"; answer: Answer } | { kind: "record"; record: Action };
  const items: Item[] = [
    ...shownClients.map((c): Item => ({ kind: "record", record: { id: `c-${c.id}`, label: c.name, hint: `${c.address} · ${c.phone}`, icon: User, keywords: "client", run: () => { onClose(); openClient(c.id); } } })),
    ...shownWork.map((w): Item => ({ kind: "record", record: { id: `w-${w.id}`, label: `${w.client} · ${w.scope}`, hint: `${w.id} · ${w.pill.label} · ${usd(w.value)}`, icon: ClipboardList, keywords: "job", run: () => { onClose(); openJob(w.id); } } })),
    ...shownActions.map((action): Item => ({ kind: "action", action })),
    ...[...shownAnswers, ...fallback].map((a): Item => ({ kind: "answer", answer: a })),
  ];
  const active = Math.min(cursor, Math.max(0, items.length - 1));

  const run = (it: Item | undefined) => {
    if (!it) return;
    if (it.kind === "action") it.action.run();
    else if (it.kind === "record") it.record.run();
    else setAnswer(it.answer);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      if (answer) setAnswer(null);
      else onClose();
    } else if (answer) {
      if (e.key === "Enter") {
        e.preventDefault();
        go(answer.link.view, answer.link.intent);
        onClose();
      } else if (e.key === "Backspace" && !query) setAnswer(null);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor(Math.min(items.length - 1, active + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor(Math.max(0, active - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(items[active]);
    }
  };

  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);

  let idx = -1;
  const row = (it: Item) => {
    idx += 1;
    const i = idx;
    const on = i === active;
    const act = it.kind === "action" ? it.action : it.kind === "record" ? it.record : null;
    const Icon = act ? act.icon : Sparkles;
    return (
      <button
        key={act ? act.id : (it as { answer: Answer }).answer.id}
        data-active={on}
        onMouseMove={() => setCursor(i)}
        onClick={() => run(it)}
        className={cx("flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] transition-colors duration-100", on ? "bg-warm text-ink" : "text-ink/85")}
      >
        <Icon className={cx("size-4 shrink-0", it.kind === "answer" ? "text-orange" : "text-faint")} strokeWidth={1.75} />
        <span className="min-w-0 flex-1 truncate font-medium">{act ? act.label : (it as { answer: Answer }).answer.question}</span>
        {act && <span className="num shrink-0 whitespace-nowrap text-xs text-faint">{act.hint}</span>}
        {on && <CornerDownLeft className="size-3.5 shrink-0 text-faint" />}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center p-3 pt-[9vh] sm:p-6 sm:pt-[12vh]" role="dialog" aria-modal="true" aria-label="Timberline command bar" onKeyDown={onKey}>
      <Scrim onClose={onClose} label="Close command bar" />
      <motion.div
        className="relative flex max-h-[78dvh] w-full max-w-[680px] flex-col overflow-hidden rounded-[10px] bg-white shadow-pop ring-1 ring-rail/[0.06]"
        initial={{ opacity: 0, y: -10, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.12 } }}
        transition={SPRING_SOFT}
      >
        <div className="flex h-[52px] shrink-0 items-center gap-2.5 border-b border-line/80 px-4">
          {answer ? (
            <button onClick={() => setAnswer(null)} aria-label="Back to results" className="grid size-7 place-items-center rounded-md text-muted hover:bg-warm hover:text-ink">
              <ArrowLeft className="size-4" />
            </button>
          ) : (
            <Search className="size-4 shrink-0 text-muted" />
          )}
          <input
            ref={inputRef}
            value={answer ? answer.question : query}
            readOnly={!!answer}
            onChange={(e) => { setQuery(e.target.value); setCursor(0); }}
            placeholder={COMMAND_PLACEHOLDER}
            aria-label="Search or ask Timberline"
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] font-medium text-ink outline-none placeholder:font-normal placeholder:text-faint"
          />
          <kbd className="hidden rounded border border-line bg-warm px-1.5 py-0.5 text-[11px] font-semibold text-muted sm:block">esc</kbd>
        </div>

        {answer ? (
          <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.07em] text-faint"><Sparkles className="size-3.5 text-orange" />Timberline answer</p>
            <p className="mt-2 text-[15px] font-semibold leading-snug text-ink">{answer.headline}</p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {answer.stats.map((s) => (
                <div key={s.label} className="rounded-lg bg-canvas/70 px-3 py-2 ring-1 ring-rail/[0.04]">
                  <p className="whitespace-nowrap text-[11px] font-medium text-faint">{s.label}</p>
                  <p className={cx("num mt-0.5 truncate text-base font-semibold", s.tone === "good" && "text-leaf", s.tone === "bad" && "text-over")}>{s.value}</p>
                </div>
              ))}
            </div>
            {answer.rows.length > 0 && (
              <ul className="mt-3 divide-y divide-line/70 overflow-hidden rounded-lg ring-1 ring-rail/[0.07]">
                {answer.rows.map((r) => {
                  const body = (
                    <>
                      <div className="min-w-0 flex-1">
                        <p className={cx("truncate text-[13px] font-medium", r.open && "underline decoration-line-strong underline-offset-4 group-hover:decoration-ink")}>{r.label}</p>
                        {r.note && <p className="num truncate text-xs text-muted">{r.note}</p>}
                      </div>
                      <span className={cx("num shrink-0 text-[13px] font-semibold", r.tone === "good" && "text-leaf", r.tone === "bad" && "text-over")}>{r.value}</span>
                    </>
                  );
                  return (
                    <li key={r.label}>
                      {r.open ? (
                        <button onClick={() => { onClose(); openJob(r.open!); }} className="group flex w-full items-center justify-between gap-3 px-3 py-2 text-left transition hover:bg-canvas/70">{body}</button>
                      ) : (
                        <div className="flex items-center justify-between gap-3 px-3 py-2">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="mt-4 flex items-center justify-between gap-3">
              <Btn variant="ghost" onClick={() => setAnswer(null)}><ArrowLeft className="size-3.5" />Ask something else</Btn>
              <Btn size="md" onClick={() => { go(answer.link.view, answer.link.intent); onClose(); }}>
                {answer.link.label} <span aria-hidden>→</span>
              </Btn>
            </div>
          </div>
        ) : (
          <div ref={listRef} className="thin-scroll min-h-0 flex-1 overflow-y-auto p-1.5">
            {shownClients.length + shownWork.length > 0 && (
              <>
                <p className="px-2.5 pb-1 pt-2 text-[11px] font-medium uppercase tracking-[0.06em] text-faint">Clients &amp; jobs</p>
                {items.filter((i) => i.kind === "record").map(row)}
              </>
            )}
            {shownActions.length > 0 && (
              <>
                <p className="px-2.5 pb-1 pt-2 text-[11px] font-medium uppercase tracking-[0.06em] text-faint">Quick actions</p>
                {items.filter((i) => i.kind === "action").map(row)}
              </>
            )}
            {empty && <p className="px-2.5 pb-1 pt-3 text-[13px] text-muted">No match for “{query}”. Try:</p>}
            {(shownAnswers.length > 0 || fallback.length > 0) && (
              <>
                <p className="px-2.5 pb-1 pt-2 text-[11px] font-medium uppercase tracking-[0.06em] text-faint">Ask Timberline</p>
                {items.filter((i) => i.kind === "answer").map(row)}
              </>
            )}
          </div>
        )}

        <div className="flex h-9 shrink-0 items-center justify-between gap-3 border-t border-line/80 bg-canvas/70 px-4 text-[11px] font-medium text-muted">
          <span className="flex items-center gap-1.5"><Sparkles className="size-3 text-orange" />Live job data</span>
          <span className="hidden items-center gap-2 sm:flex"><kbd className="rounded border border-line bg-white px-1">↑↓</kbd> move <kbd className="rounded border border-line bg-white px-1">↵</kbd> open</span>
        </div>
      </motion.div>
    </div>
  );
}
