"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ExternalLink, FileText, Image as ImageIcon, Mail, MapPin, MessageSquareText, Phone, Plus, Search, Upload } from "lucide-react";
import { CREWS, hrs, usd } from "@/lib/data";
import { useOnsiteMinutes, useStore, useWork } from "@/lib/store";
import { nextUp, searchClient, smsTemplate, treeInventory, type Client, type WorkItem } from "@/lib/work";
import { StagePill, TextForm } from "./Drawers";
import { LeadFormModal } from "./LeadForm";
import { PinBadge } from "./YardPlan";
import { Avatar, Btn, Card, EASE, Meter, PageHeader, Photo, Pill, ROW, ROWS, Th, UTabs, cx, isPhone } from "./ui";

export function SearchInput({ value, onChange, placeholder, label, className }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; className?: string }) {
  return (
    <label className={cx("flex h-9 w-full max-w-[340px] items-center gap-2.5 rounded-lg border border-line-strong bg-white px-3 text-[13px] transition focus-within:border-emerald/50 focus-within:ring-2 focus-within:ring-emerald/15", className)}>
      <Search className="size-4 shrink-0 text-faint" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} className="h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-faint" />
    </label>
  );
}

type Filter = "all" | "active" | "leads" | "balance";
type PanelTab = "overview" | "jobs" | "notes" | "files";

const isActive = (c: Client) => c.items.some((w) => w.stage === "scheduled" || w.stage === "quoted" || !!w.pill.live);
const isLead = (c: Client) => c.jobs === 0 && c.items.some((w) => w.stage === "lead");
const FILTERS: Record<Filter, (c: Client) => boolean> = { all: () => true, active: isActive, leads: isLead, balance: (c) => c.balance > 0 };

export function Clients() {
  const { intent, toast, openClient } = useStore();
  const { clients } = useWork();
  /** A phone has no room for the side panel: a tap opens the full client profile instead. */
  const pick = (id: string) => (isPhone() ? openClient(id) : setPicked(id));
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [picked, setPicked] = useState<string | null>(intent?.clientId ?? null);
  const [formOpen, setFormOpen] = useState(false);

  const q = query.toLowerCase().trim();
  const rows = clients.filter((c) => FILTERS[filter](c) && (!q || searchClient(c, q)));
  const selected = clients.find((c) => c.id === picked) ?? clients.find((c) => c.name === "Gary Hollis") ?? clients[0];
  const lifetime = clients.reduce((s, c) => s + c.lifetime, 0);
  const owed = clients.reduce((s, c) => s + c.balance, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Clients"
        stats={[`${clients.length} clients`, `${usd(lifetime)} booked and billed`, owed > 0 && `${usd(owed)} outstanding`]}
      >
        <Btn size="md" onClick={() => toast("Import reads a CSV or QuickBooks customer list · not connected in this demo")}><Upload className="size-4" />Import</Btn>
        <Btn size="md" onClick={() => setFormOpen(true)}><Plus className="size-4" strokeWidth={2.25} />Add client</Btn>
      </PageHeader>

      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden" label="Client directory">
          <div className="px-4 pt-4 md:px-5">
            <SearchInput value={query} onChange={setQuery} placeholder="Search name, address, phone or gate" label="Search clients" className="!max-w-none" />
          </div>
          <UTabs
            className="mt-2 px-4 md:px-5"
            label="Client filter"
            value={filter}
            onChange={setFilter}
            items={[
              { key: "all", label: "All clients", count: clients.length },
              { key: "active", label: "Active", count: clients.filter(isActive).length },
              { key: "leads", label: "Leads", count: clients.filter(isLead).length },
              { key: "balance", label: "Balance due", count: clients.filter((c) => c.balance > 0).length },
            ]}
          />
          <ul className="divide-y divide-line md:hidden" data-testid="client-cards">
            {rows.map((c) => {
              const next = nextUp(c);
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => openClient(c.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-canvas">
                    <Avatar name={c.name} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-sm font-semibold leading-tight">{c.name}</span>
                        <span className="num shrink-0 text-[13px] font-semibold">{c.lifetime ? usd(c.lifetime) : ""}</span>
                      </span>
                      <span className="num mt-0.5 block truncate text-xs leading-tight text-muted">{c.address} · {c.city}</span>
                      <span className="mt-1.5 flex min-w-0 items-center gap-2">
                        {next.item ? <Pill tone={next.tone} dot={next.live}>{next.label}</Pill> : <Pill>Past client</Pill>}
                        <span className="num min-w-0 truncate text-xs text-muted">{c.balance > 0 ? <span className="font-medium text-over">{usd(c.balance)} due</span> : next.detail}</span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
            {rows.length === 0 && <li className="px-4 py-12 text-center text-[13px] text-muted">{q ? `No match for “${query}”.` : "No clients in this view."}</li>}
          </ul>
          <table className="hidden w-full table-fixed text-[13px] md:table">
            <thead>
              <tr>
                <Th className="w-[40%]">Client &amp; property</Th>
                <Th className="w-[17%] !px-3">Status</Th>
                <Th className="!px-3">Next activity</Th>
                <Th className="w-[15%]" right>Lifetime</Th>
              </tr>
            </thead>
            <motion.tbody key={`${filter}-${q}`} variants={ROWS} initial="hidden" animate="show">
              {rows.map((c) => {
                const next = nextUp(c);
                const on = c.id === selected?.id;
                return (
                  <motion.tr
                    key={c.id}
                    variants={ROW}
                    data-client={c.id}
                    aria-selected={on}
                    onClick={() => pick(c.id)}
                    tabIndex={0}
                    onKeyDown={(e) => e.key === "Enter" && pick(c.id)}
                    className={cx("cursor-pointer border-t border-line transition-colors duration-150", on ? "bg-tint/60 shadow-[inset_3px_0_0_var(--color-emerald)]" : "hover:bg-canvas")}
                  >
                    <td className="px-5 py-2.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={c.name} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold leading-tight">{c.name}</p>
                          <p className="num mt-0.5 truncate text-xs leading-tight text-muted">{c.address} · {c.city}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      {next.item ? <Pill tone={next.tone} dot={next.live}>{next.label}</Pill> : <Pill>Past client</Pill>}
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="num truncate text-muted" title={next.detail}>{next.detail}</p>
                      {c.balance > 0 && <p className="num mt-0.5 truncate text-xs font-medium text-over">{usd(c.balance)} due</p>}
                    </td>
                    <td className="num whitespace-nowrap px-5 py-2.5 text-right font-medium">
                      {c.lifetime ? usd(c.lifetime) : <span className="font-normal text-faint">—</span>}
                      {c.jobs > 0 && <p className="text-xs font-normal text-faint">{c.jobs} {c.jobs === 1 ? "job" : "jobs"}</p>}
                    </td>
                  </motion.tr>
                );
              })}
              {rows.length === 0 && (
                <tr><td colSpan={4} className="border-t border-line px-5 py-12 text-center text-muted">{q ? `No match for “${query}”.` : "No clients in this view."}</td></tr>
              )}
            </motion.tbody>
          </table>
        </Card>

        {selected && <ClientPanel key={selected.id} c={selected} />}
      </div>

      <AnimatePresence>{formOpen && <LeadFormModal key="lead-form" onClose={() => setFormOpen(false)} />}</AnimatePresence>
    </div>
  );
}

// ── Selected client ──────────────────────────────────────────

function CurrentJob({ w }: { w: WorkItem }) {
  const { openJob } = useStore();
  const live = useOnsiteMinutes(w.job) / 60;
  const quoted = w.estHrs ?? 0;
  const used = w.job?.status === "onsite" ? live : (w.actHrs ?? 0);
  const over = quoted > 0 && used > quoted;
  const label = w.kind === "job" ? "Open work order" : w.kind === "invoice" ? "Open invoice" : w.kind === "quote" ? "Open estimate" : "Open lead";
  return (
    <div className="rounded-xl border border-line p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted">{w.stage === "completed" ? "Latest job" : "Current job"}</p>
          <p className="mt-0.5 truncate text-sm font-semibold leading-snug" title={w.scope}>{w.job?.short ?? w.scope}</p>
          <p className="num mt-0.5 truncate text-xs text-muted">{w.id} · {w.when}{w.crew ? ` · Crew ${w.crew} (${CREWS[w.crew].foreman})` : ""}</p>
        </div>
        <StagePill item={w} />
      </div>
      {quoted > 0 && (
        <div className="mt-3">
          <Meter frac={used / quoted} tone={over ? "bg-conflict" : "bg-emerald"} className="!h-1.5" />
          <p className="num mt-1.5 flex justify-between text-xs text-muted">
            <span><span className={cx("font-semibold", over ? "text-over" : "text-ink")}>{used.toFixed(1)}</span> / {hrs(quoted)} hrs</span>
            <span className="font-semibold text-ink">{usd(w.value)}</span>
          </p>
        </div>
      )}
      <Btn size="md" className="mt-3 w-full" data-testid="open-work-order" onClick={() => openJob(w.id)}>{label}<ExternalLink className="size-3.5" /></Btn>
    </div>
  );
}

function ClientPanel({ c }: { c: Client }) {
  const { openJob, openEstimate, openClient, notes, addNote, markPaid, toast, pruneReminderOff } = useStore();
  const [tab, setTab] = useState<PanelTab>("overview");
  const [texting, setTexting] = useState(false);
  const [draft, setDraft] = useState("");
  const next = nextUp(c);
  const current = next.item ?? c.items[0] ?? null;
  const trees = treeInventory(c);
  const logged = notes[c.id] ?? [];
  const kind = current?.job?.pins?.[0]?.kind ?? current?.quote?.pins?.[0]?.kind;

  const saveNote = () => {
    const text = draft.trim();
    if (!text) return;
    addNote(c.id, text);
    setDraft("");
    toast(`Note logged · ${c.name}`);
  };

  return (
    <Card className="sticky top-5 hidden max-h-[calc(100vh-100px)] flex-col overflow-hidden md:flex" label={`Client, ${c.name}`}>
      <div className="px-5 pt-5" data-testid="client-panel">
        <div className="flex items-center gap-3">
          <Avatar name={c.name} size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold leading-tight tracking-tight">{c.name}</h2>
            <p className="num mt-0.5 truncate text-[13px] text-muted">{c.phone}</p>
          </div>
          <button onClick={() => openClient(c.id)} className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-emerald transition hover:bg-tint">Full profile</button>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Btn size="md" onClick={() => toast(`Calling ${c.name} · ${c.phone}`)}><Phone className="size-3.5" />Call</Btn>
          <Btn size="md" aria-expanded={texting} onClick={() => setTexting((t) => !t)}><MessageSquareText className="size-3.5" />Message</Btn>
          <Btn size="md" onClick={() => toast(`Email draft started · ${c.email}`)}><Mail className="size-3.5" />Email</Btn>
        </div>
        <AnimatePresence initial={false}>
          {texting && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE }} className="overflow-hidden">
              <TextForm clientId={c.id} client={c.name} phone={c.phone} template={smsTemplate(current, c.name)} onClose={() => setTexting(false)} className="mt-3" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <UTabs
        className="mt-3 px-5"
        label="Client detail"
        value={tab}
        onChange={setTab}
        items={[
          { key: "overview", label: "Summary" },
          { key: "jobs", label: "Jobs", count: c.items.length },
          { key: "notes", label: "Notes", count: logged.length || undefined },
          { key: "files", label: "Files" },
        ]}
      />

      <div className="thin-scroll min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
        {tab === "overview" && (
          <>
            <Photo client={c.name} kind={kind} className="aspect-[16/9] w-full !rounded-xl" />
            <p className="flex items-start gap-2 text-[13px] leading-snug">
              <MapPin className="mt-0.5 size-4 shrink-0 text-faint" />
              <span><span className="font-medium">{c.address}</span><span className="text-muted"> · {c.city}</span></span>
            </p>
            <dl className="num grid grid-cols-3 divide-x divide-line rounded-xl border border-line text-center">
              {[
                { l: "Lifetime", v: c.lifetime ? usd(c.lifetime) : "—" },
                { l: "Jobs", v: `${c.jobs}${c.open ? ` +${c.open} open` : ""}` },
                { l: "Balance", v: usd(c.balance), bad: c.balance > 0 },
              ].map((k) => (
                <div key={k.l} className="px-2 py-2.5">
                  <dt className="text-xs text-muted">{k.l}</dt>
                  <dd className={cx("mt-0.5 whitespace-nowrap text-sm font-semibold", k.bad && "text-over")}>{k.v}</dd>
                </div>
              ))}
            </dl>

            {current ? <CurrentJob w={current} /> : <p className="rounded-xl border border-line px-3.5 py-3 text-[13px] text-muted">No open work.</p>}

            <section>
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <h3 className="text-[13px] font-semibold">Property Tree Inventory</h3>
                <span className="num text-xs text-faint">{trees.length ? `${trees.length} ${trees.length === 1 ? "tree" : "trees"}` : "From approved quotes"}</span>
              </div>
              {trees.length === 0 ? (
                <p className="rounded-xl border border-line px-3.5 py-3 text-[13px] leading-relaxed text-muted">No trees on file yet. The pins on this client&apos;s first approved quote land here on their own.</p>
              ) : (
                <ul className="divide-y divide-line rounded-xl border border-line" data-testid="tree-inventory">
                  {trees.map((t) => {
                    const reminder = t.reprune && !pruneReminderOff.includes(t.workId);
                    return (
                      <li key={t.key} className="px-3.5 py-2.5">
                        <div className="flex items-start gap-2.5">
                          <PinBadge n={t.n} action={t.action} />
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-medium leading-snug">{t.label}</p>
                            <p className="num mt-0.5 text-xs leading-snug text-muted">
                              <span className={cx("font-semibold", t.action === "keep" ? "text-over" : t.action === "prune" ? "text-emerald" : "text-amber-ink")}>{t.work}</span> · {t.date}
                            </p>
                          </div>
                        </div>
                        {(t.reprune || t.action !== "remove") && (
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 pl-[34px]">
                            {t.reprune ? <span className={cx("num rounded-md px-1.5 py-0.5 text-[11px] font-semibold", reminder ? "bg-tint text-emerald" : "bg-pill text-faint")} data-testid="reprune-badge">{reminder ? `Re-prune due ${t.reprune}` : "Reminder off"}</span> : <span />}
                            {t.action !== "remove" && (
                              <Btn size="xs" onClick={() => openEstimate({ client: c.name, address: c.address, phone: c.phone, line: { desc: `${t.action === "keep" ? "Prune" : "Re-prune"} ${t.label}`, hours: 2.5, price: 950 } })}>Re-quote this tree</Btn>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )}

        {tab === "jobs" && (
          <>
            <ul className="divide-y divide-line rounded-xl border border-line">
              {c.items.map((w) => (
                <li key={w.id} className="flex items-center gap-2 px-2 py-1.5">
                  <button onClick={() => openJob(w.id)} className="min-w-0 flex-1 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-canvas">
                    <p className="truncate text-[13px] font-medium leading-snug">{w.scope}</p>
                    <p className="num truncate text-xs text-muted">{w.id} · {w.when} · {usd(w.value)}</p>
                  </button>
                  {w.payment === "unpaid" ? <Btn size="xs" onClick={() => { markPaid(w.id); toast(`${w.id} paid · ${usd(w.value)}`); }}>Mark paid</Btn> : <StagePill item={w} />}
                </li>
              ))}
            </ul>
            <Btn size="md" className="w-full" onClick={() => openEstimate({ client: c.name, address: c.address, phone: c.phone })}><Plus className="size-3.5" strokeWidth={2.25} />New estimate for {c.name.split(" ")[0]}</Btn>
          </>
        )}

        {tab === "notes" && (
          <>
            <div className="rounded-xl border border-line p-2.5 focus-within:border-emerald/50">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && saveNote()}
                rows={2}
                placeholder="Called about the back fence line…"
                aria-label="Note"
                className="w-full resize-none bg-transparent px-1.5 py-1 text-[13px] leading-relaxed text-ink outline-none placeholder:text-faint"
              />
              <div className="flex justify-end"><Btn size="xs" variant="dark" disabled={!draft.trim()} onClick={saveNote}>Save note</Btn></div>
            </div>
            {logged.length === 0 ? (
              <p className="text-[13px] text-muted">No notes yet. Texts you send and replies from the client link show up here too.</p>
            ) : (
              <ul className="space-y-2">
                {logged.map((n) => (
                  <li key={n.id} className="rounded-xl border border-line px-3.5 py-2.5">
                    <p className="text-xs text-faint">{n.kind === "text" ? (n.label ?? "Text sent") : n.kind === "reply" ? "Client reply · from their link" : (n.label ?? "Note")} · just now</p>
                    <p className="mt-0.5 text-[13px] leading-snug">{n.text}</p>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {tab === "files" && (
          <ul className="divide-y divide-line rounded-xl border border-line">
            <li className="flex items-center gap-3 px-3.5 py-2.5">
              <Photo client={c.name} kind={kind} className="size-10" />
              <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-medium">Site photo</p><p className="text-xs text-muted">{c.address}</p></div>
              <ImageIcon className="size-4 text-faint" />
            </li>
            {c.items.filter((w) => w.kind !== "lead").map((w) => (
              <li key={w.id}>
                <button onClick={() => openJob(w.id)} className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-canvas">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-warm text-muted"><FileText className="size-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{w.kind === "quote" ? "Estimate" : w.kind === "invoice" ? "Invoice" : "Work order"} {w.id}</span>
                    <span className="num block truncate text-xs text-muted">{w.when} · {usd(w.value)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
