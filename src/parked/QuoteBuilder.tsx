"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, CalendarDays, Check, CircleCheck, Lock, MapPin, MapPinPlus, Mic, Phone, Smartphone, Sparkles,
  Trash2, TriangleAlert, X,
} from "lucide-react";
import { ADDONS, CREWS, DAYS, EXTRA_VOICE, PROPERTIES, hrs, pct, usd, type Job, type LineItem, type Pin, type VoiceScript } from "@/lib/data";
import { calcQuote } from "@/lib/quote";
import { useStore } from "@/lib/store";
import { TreePhoto } from "./TreePhoto";
import { Btn, Card, Eyebrow, HealthBadge, Modal, Pill, cx } from "@/components/ui";
import { AlertsStrip } from "./WorkOrder";
import { YardMap } from "./YardMap";

export function QuoteBuilder() {
  const { quote, setQuote, convertQuote, go, enterCrew, toast } = useStore();
  const [addMode, setAddMode] = useState(false);
  const [listening, setListening] = useState<{ script: VoiceScript; pinId: string; words: number } | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [created, setCreated] = useState<Job | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const extraIdx = useRef(0);

  useEffect(() => {
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, []);

  const property = PROPERTIES[quote.propertyId];
  const m = calcQuote(quote);
  const selected = quote.pins.find((p) => p.id === quote.selectedPinId) ?? null;
  const selectedLine = selected ? quote.lines.find((l) => l.pinId === selected.id) : undefined;
  const unscoped = quote.pins.filter((p) => !quote.lines.some((l) => l.pinId === p.id));
  const locked = !!quote.convertedJobId;

  const select = (id: string) => setQuote((q) => ({ ...q, selectedPinId: id }));

  const addPin = (x: number, y: number) => {
    setQuote((q) => {
      const n = Math.max(0, ...q.pins.map((p) => p.n)) + 1;
      const pin: Pin = {
        id: `pin-${n}-${Math.round(x)}-${Math.round(y)}`,
        n,
        x,
        y,
        title: `Tree #${n}`,
        species: "Not scoped yet",
        note: "New pin. Hit Talk to Quote and describe the work out loud.",
        kind: "generic",
      };
      return { ...q, pins: [...q.pins, pin], selectedPinId: pin.id };
    });
    setAddMode(false);
    toast("Pin dropped. Now talk it through.", "info");
  };

  const removePin = (id: string) =>
    setQuote((q) => ({
      ...q,
      pins: q.pins.filter((p) => p.id !== id),
      lines: q.lines.filter((l) => l.pinId !== id),
      selectedPinId: q.pins.find((p) => p.id !== id)?.id ?? null,
    }));

  const talk = () => {
    if (listening || locked) return;
    const target = selected && !selectedLine ? selected : unscoped[0];
    if (!target) {
      toast("Every pin is already scoped. Drop a new pin, then talk it through.", "info");
      return;
    }
    const script = target.voice ?? EXTRA_VOICE[extraIdx.current++ % EXTRA_VOICE.length];
    const total = script.transcript.split(" ").length;
    select(target.id);
    setListening({ script, pinId: target.id, words: 0 });
    for (let i = 1; i <= total; i++) {
      timers.current.push(
        setTimeout(() => setListening((l) => (l ? { ...l, words: i } : l)), (i / total) * 1750),
      );
    }
    timers.current.push(
      setTimeout(() => {
        const lineId = `line-${target.id}`;
        setQuote((q) => {
          const line: LineItem = {
            id: lineId,
            pinId: target.id,
            pinN: target.n,
            desc: script.desc,
            detail: script.detail,
            price: script.price,
            hours: script.hours,
            viaVoice: true,
          };
          const addons = { ...q.addons };
          script.addons?.forEach((a) => (addons[a] = true));
          return {
            ...q,
            addons,
            pins: q.pins.map((p) => (p.id === target.id && script.rename ? { ...p, ...script.rename } : p)),
            lines: q.lines.some((l) => l.id === lineId) ? q.lines : [...q.lines, line],
          };
        });
        setListening(null);
        setFlashId(lineId);
        toast(`Added to quote: ${script.desc} · ${usd(script.price)}`);
      }, 2100),
    );
  };

  const approve = () => {
    if (!quote.lines.length) return;
    const job = convertQuote();
    setCreated(job);
  };

  const status = locked ? "approved" : quote.sent ? "sent" : "draft";

  return (
    <div>
      {/* Breadcrumb + quote identity */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <Btn variant="ghost" size="sm" onClick={() => go("jobs")} className="-ml-2"><ArrowLeft className="size-4" />Back to Pipeline</Btn>
          <span className="hidden h-4 w-px bg-line-strong sm:block" />
          <h1 className="num text-lg font-semibold tracking-tight">Visual Quote {quote.id}</h1>
          <Pill tone={status === "approved" ? "good" : status === "sent" ? "warn" : "neutral"}>
            {status === "approved" ? `Approved · ${quote.convertedJobId}` : status === "sent" ? quote.sent : "Draft"}
          </Pill>
          {quote.leadSource && <span className="text-xs text-muted">Lead · {quote.leadSource}</span>}
        </div>
        <p className="num hidden text-xs text-muted md:block">{quote.pins.length} {quote.pins.length === 1 ? "pin" : "pins"} · {quote.lines.length} scoped · {hrs(m.hours)} crew time</p>
      </div>

      <div className="grid grid-cols-1 items-start gap-3 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        {/* ── LEFT: aerial + photo ─────────────────────── */}
        <div className="min-w-0 space-y-3">
          <Card className="p-2.5">
            <div className="mb-2 flex items-center justify-between gap-3 px-1">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 truncate text-[13px] font-semibold"><MapPin className="size-3.5 shrink-0 text-orange" />{quote.customer.address}, {quote.customer.city}</p>
                <p className="truncate text-xs text-muted">Aerial site map · drag a pin to move it, tap for photo and scope</p>
              </div>
              <Btn variant={addMode ? "dark" : "outline"} onClick={() => setAddMode((v) => !v)} disabled={locked} aria-pressed={addMode}>
                {addMode ? <X className="size-3.5" /> : <MapPinPlus className="size-3.5" />}
                {addMode ? "Cancel" : "Add Pin"}
              </Btn>
            </div>
            <YardMap
              property={property}
              pins={quote.pins}
              selectedId={quote.selectedPinId}
              onSelect={select}
              onMove={locked ? undefined : (id, x, y) => setQuote((q) => ({ ...q, pins: q.pins.map((p) => (p.id === id ? { ...p, x, y } : p)) }))}
              addMode={addMode}
              onAdd={addPin}
            />
            <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto">
              {quote.pins.map((p) => {
                const scoped = quote.lines.some((l) => l.pinId === p.id);
                const on = p.id === quote.selectedPinId;
                return (
                  <button
                    key={p.id}
                    onClick={() => select(p.id)}
                    className={cx(
                      "flex h-8 shrink-0 items-center gap-1.5 rounded-md border pl-1 pr-2.5 text-xs font-semibold transition",
                      on ? "border-rail bg-rail text-white" : "border-line bg-white text-ink hover:border-line-strong",
                    )}
                  >
                    <span className={cx("num grid size-5.5 place-items-center rounded-full text-[11px] font-semibold text-white", on ? "bg-orange" : "bg-rail")}>{p.n}</span>
                    {p.title}
                    {scoped ? <Check className={cx("size-3.5", on ? "text-sage" : "text-leaf")} strokeWidth={3} /> : <span className="size-1.5 rounded-full bg-gold" title="Not scoped yet" />}
                  </button>
                );
              })}
            </div>
          </Card>

          {selected && (
            <Card className="grid gap-3 p-2.5 sm:grid-cols-[minmax(0,230px)_minmax(0,1fr)]" key={selected.id}>
              <div className="animate-fade">
                <TreePhoto kind={selected.kind} species={selected.species} />
              </div>
              <div className="flex min-w-0 flex-col py-0.5 pr-1">
                <Eyebrow>Photo markup · Pin #{selected.n}</Eyebrow>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                  <h3 className="text-sm font-semibold tracking-tight">{selected.title}</h3>
                  <p className="text-xs text-muted">{selected.species}</p>
                </div>
                <p className="mt-1.5 text-[13px] leading-snug text-ink/90">{selected.note}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {property.alerts.filter((a) => a.level !== "info").map((a) => (
                    <span key={a.key} className={cx("inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold", a.level === "danger" ? "bg-over/10 text-over" : "bg-gold/15 text-amber-ink")}>
                      <TriangleAlert className="size-3" />{a.label}: {a.value}
                    </span>
                  ))}
                </div>
                <div className="mt-auto flex items-center justify-between gap-3 pt-2">
                  {selectedLine ? (
                    <span className="num inline-flex items-center gap-1.5 text-xs font-semibold text-leaf"><CircleCheck className="size-3.5" />On the quote · {usd(selectedLine.price)}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-ink"><span className="size-1.5 rounded-full bg-gold" />Not on the quote yet</span>
                  )}
                  {!locked && (
                    <Btn variant="ghost" size="xs" onClick={() => removePin(selected.id)} className="hover:!bg-over/8 hover:!text-over"><Trash2 className="size-3" />Remove pin</Btn>
                  )}
                </div>
              </div>
            </Card>
          )}
        </div>

        {/* ── RIGHT: quote + private margin ────────────── */}
        <div className="min-w-0 space-y-3">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold tracking-tight">{quote.customer.name}</p>
                <p className="truncate text-xs text-muted">{quote.customer.address}, {quote.customer.city}</p>
              </div>
              <a href={`tel:${quote.customer.phone.replace(/\D/g, "")}`} className="num inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-line-strong px-2.5 text-xs font-semibold text-ink transition hover:border-ink/40">
                <Phone className="size-3.5 text-muted" /><span className="hidden sm:inline">{quote.customer.phone}</span>
              </a>
            </div>

            {/* Talk to Quote */}
            <div className="px-3.5 pt-3">
              <button
                onClick={talk}
                disabled={!!listening || locked}
                className={cx(
                  "relative flex h-11 w-full items-center justify-center gap-2.5 overflow-hidden rounded-md text-sm font-semibold text-white transition",
                  listening ? "bg-over" : "bg-rail hover:bg-forest disabled:opacity-40",
                )}
              >
                {listening ? (
                  <>
                    <span className="flex h-4 items-center gap-0.5" aria-hidden>
                      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                        <span key={i} className="w-0.5 animate-wave rounded-full bg-white" style={{ height: "100%", animationDelay: `${i * 0.09}s` }} />
                      ))}
                    </span>
                    Listening…
                  </>
                ) : (
                  <>
                    <span className="grid size-6 place-items-center rounded-full bg-orange"><Mic className="size-3.5" /></span>
                    Talk to Quote
                  </>
                )}
              </button>
              {listening ? (
                <p className="mt-2 min-h-[3.75rem] rounded-md bg-warm p-2.5 text-[13px] font-medium leading-snug ring-1 ring-line" aria-live="polite">
                  <span className="text-ink">“{listening.script.transcript.split(" ").slice(0, listening.words).join(" ")}</span>
                  <span className="ml-0.5 inline-block h-3.5 w-0.5 translate-y-0.5 animate-pulse bg-over" />
                </p>
              ) : (
                <p className="mt-1.5 text-center text-xs text-muted">
                  {locked
                    ? "Quote is approved and locked."
                    : unscoped.length
                      ? `Describe Pin #${(selected && !selectedLine ? selected : unscoped[0]).n} out loud. Timberline writes the line item.`
                      : "All pins are scoped. Add a pin to add more work."}
                </p>
              )}
            </div>

            {/* Line items */}
            <ul className="mt-1 px-3.5">
              {quote.lines.length === 0 && !listening && (
                <li className="my-2 rounded-md border border-dashed border-line-strong px-3 py-4 text-center text-[13px] text-muted">
                  No line items yet. Hit <span className="font-semibold text-ink">Talk to Quote</span> and say what you see.
                </li>
              )}
              {quote.lines.map((l) => (
                <li
                  key={l.id}
                  onAnimationEnd={() => flashId === l.id && setFlashId(null)}
                  className={cx("-mx-1.5 flex items-center gap-2.5 rounded-md border-b border-line px-1.5 py-2 last:border-b-0", flashId === l.id && "animate-flash")}
                >
                  <button
                    onClick={() => l.pinId && select(l.pinId)}
                    aria-label={`Show pin ${l.pinN}`}
                    className={cx("num grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold text-white transition", l.pinId === quote.selectedPinId ? "bg-orange" : "bg-rail hover:bg-forest")}
                  >
                    {l.pinN ?? "•"}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-[13px] font-semibold leading-snug">
                      <span className="truncate">{l.desc}</span>
                      {l.viaVoice && <span title="Captured by voice"><Sparkles className="size-3 shrink-0 text-gold" /></span>}
                    </p>
                    <p className="num truncate text-xs text-muted">{l.detail} · {hrs(l.hours)} crew time</p>
                  </div>
                  <label className="flex h-8 w-[88px] shrink-0 items-center rounded-md border border-line-strong bg-white px-2 focus-within:border-ink">
                    <span className="text-xs font-semibold text-muted">$</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={50}
                      aria-label={`Price for ${l.desc}`}
                      value={l.price}
                      disabled={locked}
                      onChange={(e) => {
                        const v = Math.max(0, Number(e.target.value) || 0);
                        setQuote((q) => ({ ...q, lines: q.lines.map((x) => (x.id === l.id ? { ...x, price: v } : x)) }));
                      }}
                      className="w-full bg-transparent text-right text-[13px] font-semibold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </label>
                  {!locked && (
                    <button
                      onClick={() => setQuote((q) => ({ ...q, lines: q.lines.filter((x) => x.id !== l.id) }))}
                      aria-label={`Remove ${l.desc}`}
                      className="grid size-7 shrink-0 place-items-center rounded-md text-muted transition hover:bg-over/8 hover:text-over"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>

            {/* Homeowner add-ons */}
            <div className="mt-1 border-t border-line bg-canvas px-3.5 py-2.5">
              <Eyebrow>Homeowner add-ons</Eyebrow>
              <div className="mt-1.5 grid gap-1.5 sm:grid-cols-3">
                {ADDONS.map((a) => {
                  const on = quote.addons[a.key];
                  return (
                    <label
                      key={a.key}
                      title={a.hint}
                      className={cx(
                        "flex cursor-pointer items-center gap-2 rounded-md border bg-white px-2 py-1.5 transition",
                        on ? "border-forest shadow-[inset_0_0_0_1px_var(--color-forest)]" : "border-line-strong hover:border-ink/30",
                        locked && "pointer-events-none opacity-70",
                      )}
                    >
                      <input
                        type="checkbox"
                        className="peer sr-only"
                        checked={on}
                        disabled={locked}
                        onChange={() => setQuote((q) => ({ ...q, addons: { ...q.addons, [a.key]: !q.addons[a.key] } }))}
                      />
                      <span className={cx("grid size-4 shrink-0 place-items-center rounded border transition peer-focus-visible:ring-2 peer-focus-visible:ring-orange", on ? "border-forest bg-forest text-white" : "border-line-strong bg-white text-transparent")}>
                        <Check className="size-3" strokeWidth={3.5} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold leading-tight">{a.label}</span>
                        <span className={cx("num block text-[11px] leading-tight", on ? "font-semibold text-forest" : "text-muted")}>{a.price ? `+${usd(a.price)}` : "$0 · free"}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Total */}
            <div className="flex items-center justify-between gap-4 border-t border-line px-3.5 py-2.5">
              <div>
                <Eyebrow>Customer total</Eyebrow>
                <p className="num text-xs text-muted">{quote.lines.length} line {quote.lines.length === 1 ? "item" : "items"}{m.addonsTotal ? ` + ${usd(m.addonsTotal)} add-ons` : ""}</p>
              </div>
              <p key={m.total} className="num animate-rise text-[28px] font-semibold leading-none tracking-tight">{usd(m.total)}</p>
            </div>
          </Card>

          {/* Owner-only live margin bar */}
          <section className="overflow-hidden rounded-lg bg-rail text-white" aria-label="Owner-only live margin">
            <div className="flex items-center justify-between gap-3 border-b border-rail-line px-3.5 py-2">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.07em] text-mist">
                <Lock className="size-3 shrink-0" /> Owner only · live margin · hidden from customer
              </p>
              <HealthBadge
                health={m.health}
                label={m.health === "green" ? "Healthy margin" : m.health === "yellow" ? "Thin margin" : "Losing job"}
                className={m.health === "green" ? "!bg-leaf !text-white" : m.health === "yellow" ? "!bg-gold !text-rail-deep" : "!bg-over !text-white"}
              />
            </div>
            <div className="px-3.5 py-3">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs text-sage">Projected net profit</p>
                  <p className={cx("num text-[28px] font-semibold leading-tight tracking-tight", m.health === "red" && "text-[#FF9D91]")}>{usd(m.net)}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-sage">Net margin</p>
                  <p className={cx("num text-[22px] font-semibold leading-tight", m.health === "green" ? "text-[#9FE0A8]" : m.health === "yellow" ? "text-gold" : "text-[#FF9D91]")}>{pct(m.margin)}</p>
                </div>
              </div>

              <div className="mt-2.5 flex h-2 overflow-hidden rounded-full bg-rail-deep" aria-hidden>
                {m.total > 0 && (
                  <>
                    <span className="bg-mist transition-all duration-500" style={{ width: `${(m.crewCost / m.total) * 100}%` }} />
                    <span className="bg-sage/70 transition-all duration-500" style={{ width: `${((m.equipmentCost + m.dumpFee) / m.total) * 100}%` }} />
                    <span className="bg-rail-line transition-all duration-500" style={{ width: `${(m.overhead / m.total) * 100}%` }} />
                    <span className={cx("flex-1 transition-all duration-500", m.health === "green" ? "bg-leaf" : m.health === "yellow" ? "bg-gold" : "bg-over")} />
                  </>
                )}
              </div>
              <div className="num mt-1.5 flex flex-wrap gap-x-3.5 gap-y-0.5 text-[11px] font-medium text-mist">
                <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-sm bg-mist" />Crew {usd(m.crewCost)}</span>
                <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-sm bg-sage/70" />Iron &amp; dump {usd(m.equipmentCost + m.dumpFee)}</span>
                <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-sm bg-rail-line" />Overhead {usd(m.overhead)}</span>
              </div>

              <dl className="mt-3 grid grid-cols-[auto_auto_1fr] gap-px overflow-hidden rounded-md bg-rail-line text-xs">
                <div className="bg-pine px-2.5 py-2">
                  <dt className="text-[11px] text-sage">Crew hours</dt>
                  <dd className="num text-sm font-semibold">{hrs(m.hours)}</dd>
                </div>
                <div className="bg-pine px-2.5 py-2">
                  <dt className="text-[11px] text-sage">Crew cost</dt>
                  <dd className="num text-sm font-semibold">{usd(m.crewRate)}<span className="text-[11px] font-normal text-sage">/hr · {CREWS.A.members.length} men</span></dd>
                </div>
                <div className="min-w-0 bg-pine px-2.5 py-2">
                  <dt className="text-[11px] text-sage">Iron needed</dt>
                  <dd className="num mt-0.5 flex flex-wrap gap-1">
                    {m.equipment.length ? m.equipment.map((e) => (
                      <span key={e.id} className="rounded bg-white/10 px-1.5 py-px text-[11px] font-medium">{e.name}{e.why ? ` (${e.why})` : ""} · {usd(e.cost)}</span>
                    )) : <span className="text-sage">Nothing yet</span>}
                    {m.dumpFee > 0 && <span className="rounded bg-white/10 px-1.5 py-px text-[11px] font-medium">Dump · {usd(m.dumpFee)}</span>}
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          {locked ? (
            <div className="rounded-lg border border-leaf/30 bg-leaf/8 p-3">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-leaf"><CircleCheck className="size-4" />Approved · now work order {quote.convertedJobId}</p>
              <p className="mt-0.5 text-xs text-muted">The crew has the same map, the same marked photos, and every access warning.</p>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                <Btn variant="dark" size="md" onClick={() => enterCrew(quote.convertedJobId!)}><Smartphone className="size-4" />Open in Crew View</Btn>
                <Btn size="md" onClick={() => go("schedule")}><CalendarDays className="size-4" />See it on the schedule</Btn>
              </div>
            </div>
          ) : (
            <button
              onClick={approve}
              disabled={!quote.lines.length || !!listening}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-orange text-sm font-semibold text-white shadow-[0_6px_18px_-8px_rgba(224,122,46,0.8)] transition hover:bg-orange-hover active:translate-y-px disabled:opacity-40 disabled:shadow-none"
            >
              Approve &amp; Convert to Work Order <ArrowRight className="size-4" />
            </button>
          )}
        </div>
      </div>

      {/* Conversion confirmation */}
      <Modal open={!!created} onClose={() => setCreated(null)} label="Work order created" wide>
        {created && (
          <div className="p-4 sm:p-5">
            <div className="pr-10">
              <Pill tone="good"><CircleCheck className="size-3.5" />Quote approved</Pill>
              <h2 className="mt-2 text-lg font-semibold tracking-tight">Work order {created.id} is on Crew A&apos;s board</h2>
              <p className="num mt-0.5 text-[13px] text-muted">
                Scheduled {DAYS[created.day].short} {DAYS[created.day].date} · {hrs(created.hours)} quoted · {usd(created.price)}. Same pins, same photos, same warnings.
              </p>
            </div>
            <AlertsStrip alerts={PROPERTIES[created.propertyId].alerts} className="mt-3 sm:grid-cols-4" />
            <div className="mt-3 grid gap-3 sm:grid-cols-[1.4fr_1fr]">
              <div className="rounded-lg border border-line bg-white p-2">
                <YardMap property={PROPERTIES[created.propertyId]} pins={created.pins} />
              </div>
              <div className="rounded-lg border border-line bg-white p-3">
                <Eyebrow>Crew scope</Eyebrow>
                <ul className="mt-2 space-y-2">
                  {created.scope.map((s, i) => (
                    <li key={i} className="flex gap-2 text-[13px]">
                      <span className="num grid size-5 shrink-0 place-items-center rounded-full bg-rail text-[11px] font-semibold text-white">{s.pinN ?? "•"}</span>
                      <span className="font-medium leading-snug">{s.text}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 border-t border-line pt-2.5 text-xs leading-relaxed text-muted">{created.tasks.map((t) => `${t.label}: ${t.action}`).join(" · ")}</p>
              </div>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <Btn variant="primary" size="lg" onClick={() => { enterCrew(created.id); setCreated(null); }}><Smartphone className="size-4" />Open in Crew View</Btn>
              <Btn size="lg" onClick={() => { go("schedule"); setCreated(null); }}><CalendarDays className="size-4" />See it on the schedule</Btn>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
