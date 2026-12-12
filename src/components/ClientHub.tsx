"use client";

import { useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Copy, MessageSquareText, Phone, Star, Trees } from "lucide-react";
import { COMPANY, CREWS, PIN_ACTION, PIN_WOOD, PROPERTIES, TODAY, usd } from "@/lib/data";
import { FINANCE_APR, FINANCE_MIN, FINANCE_MONTHS, HUB_STAGES, monthlyPayment, resolveHub, reviewStarter, type HubData, type HubStage } from "@/lib/hub";
import { addonTime, type ChangeOrder } from "@/lib/addons";
import { useStore } from "@/lib/store";
import { AddonPhoto } from "./AddonApprovals";
import { JobPhoto } from "./JobPhoto";
import { PinBadge, YardPlan } from "./YardPlan";
import { Avatar, DrawnCheck, EASE, cx } from "./ui";

// The homeowner's one link. No login, and nothing on it but their own job: scope, price,
// date, crew lead and photos. Hours, costs and margin never leave the office.

const OFFICE_PHONE = "865-555-0100";
const OWNER = COMPANY.owner.split(" ")[0];
const CTA = "flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-forest text-sm font-semibold text-white transition duration-150 hover:bg-leaf active:scale-[0.99] disabled:opacity-40 disabled:active:scale-100";
const QUIET = "flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-white text-[13px] font-medium text-ink ring-1 ring-line-strong transition duration-150 hover:bg-canvas active:scale-[0.99]";
const FIELD = "w-full rounded-lg bg-white px-3 py-2.5 text-sm leading-relaxed text-ink outline-none ring-1 ring-line-strong transition placeholder:text-faint focus:ring-2 focus:ring-forest/40";

function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("text-[11px] font-medium uppercase tracking-[0.07em] text-faint", className)}>{children}</p>;
}

function Heading({ eyebrow, title, sub }: { eyebrow: string; title: ReactNode; sub?: ReactNode }) {
  return (
    <header>
      <Label className="num">{eyebrow}</Label>
      <h1 className="mt-1.5 text-xl font-semibold leading-snug tracking-tight text-ink">{title}</h1>
      {sub && <p className="num mt-1 text-[13px] text-muted">{sub}</p>}
    </header>
  );
}

/** Calm confirmation block shown once the homeowner has done the thing. */
function Done({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: EASE }} className="rounded-lg bg-forest/[0.06] px-4 py-3.5 ring-1 ring-forest/25" role="status">
      <p className="flex items-center gap-2 text-sm font-semibold text-ink"><DrawnCheck />{title}</p>
      {children && <div className="num mt-1.5 text-[13px] leading-relaxed text-muted">{children}</div>}
    </motion.div>
  );
}

function ScopeList({ d, lines = d.lines, total = d.total, totalLabel = "Total", finance }: { d: HubData; lines?: HubData["lines"]; total?: number; totalLabel?: string; finance?: boolean }) {
  return (
    <ul className="divide-y divide-line rounded-lg ring-1 ring-line">
      {lines.map((l, i) => (
        <li key={i} className="flex items-start justify-between gap-4 px-3.5 py-2.5">
          <span className="min-w-0">
            <span className="block text-sm font-medium leading-snug">{l.text}</span>
            {l.detail && <span className="mt-0.5 block text-xs leading-snug text-muted">{l.detail}</span>}
          </span>
          {l.price !== null && <span className="num shrink-0 text-sm">{l.price ? usd(l.price) : "Included"}</span>}
        </li>
      ))}
      <li className="flex items-baseline justify-between gap-4 rounded-b-lg bg-canvas/70 px-3.5 py-2.5">
        <span className="text-sm font-semibold">{totalLabel}</span>
        <span className="text-right">
          <span className="num block text-base font-semibold" data-testid="hub-total">{usd(total)}</span>
          {finance && <FromMonthly total={total} />}
        </span>
      </li>
    </ul>
  );
}

/** The quiet line beside a total: `or from $118/mo · 24 mos · Pay over time`. */
function FromMonthly({ total }: { total: number }) {
  return <span className="num mt-0.5 block whitespace-nowrap text-xs text-muted" data-testid="finance-callout">or from <span className="font-semibold text-forest">{usd(monthlyPayment(total))}/mo</span> · {FINANCE_MONTHS} mos · Pay over time</span>;
}

type Plan = "full" | "finance";

/** Pay in full or over time, chosen before they sign. Shown on proposals above the financing floor. */
function PlanChoice({ total, plan, onChange }: { total: number; plan: Plan; onChange: (p: Plan) => void }) {
  const monthly = monthlyPayment(total);
  const options: { key: Plan; label: string; figure: string; note: string }[] = [
    { key: "full", label: "Pay in full", figure: usd(total), note: "Due when the work is finished" },
    { key: "finance", label: "Pay over time", figure: `${usd(monthly)}/mo`, note: `${FINANCE_MONTHS} monthly payments` },
  ];
  return (
    <div className="mb-4" data-testid="plan-choice">
      <Label>How would you like to pay?</Label>
      <div className="mt-1.5 grid grid-cols-2 gap-2" role="radiogroup" aria-label="How would you like to pay?">
        {options.map((o) => {
          const on = plan === o.key;
          return (
            <button key={o.key} type="button" role="radio" aria-checked={on} onClick={() => onChange(o.key)} className={cx("rounded-lg px-3.5 py-3 text-left ring-1 transition-colors", on ? "bg-forest/[0.06] ring-forest" : "ring-line hover:bg-canvas")}>
              <span className="flex items-center gap-2 text-[13px] font-medium">
                <span className={cx("grid size-4 shrink-0 place-items-center rounded-full ring-1", on ? "bg-forest ring-forest" : "ring-line-strong")}>{on && <span className="size-1.5 rounded-full bg-white" />}</span>
                {o.label}
              </span>
              <span className="num mt-1.5 block text-lg font-semibold leading-tight tracking-tight">{o.figure}</span>
              <span className="num mt-0.5 block text-xs text-muted">{o.note}</span>
            </button>
          );
        })}
      </div>
      {plan === "finance" && (
        <p className="num mt-2 text-xs leading-relaxed text-muted" data-testid="plan-preview">
          {FINANCE_MONTHS} payments of {usd(monthly)} · {(FINANCE_APR * 100).toFixed(2)}% APR · {usd(monthly * FINANCE_MONTHS)} in all. First payment after the work is finished. No fee to pay it off early. A soft credit check at signing does not affect your score.
        </p>
      )}
    </div>
  );
}

function CrewLead({ d }: { d: HubData }) {
  const crew = CREWS[d.crew];
  return (
    <div className="flex items-center gap-3">
      <Avatar name={crew.foreman} />
      <p className="min-w-0 leading-tight">
        <span className="block text-sm font-semibold">{crew.foreman} · {crew.name}</span>
        <span className="block text-xs text-muted">Your crew lead · ISA-certified, insured</span>
      </p>
    </div>
  );
}

const crewNames = (d: HubData) => `${CREWS[d.crew].foreman.split(" ")[0]} & Crew ${d.crew}`;

// ── 1 · Proposal ─────────────────────────────────────────────

function Proposal({ d, hold }: { d: HubData; hold: () => void }) {
  const { hubSign } = useStore();
  const [ticked, setTicked] = useState<string[]>([]);
  const [tier, setTier] = useState(d.tiers?.find((t) => t.selected)?.name);
  const [signing, setSigning] = useState(false);
  const [name, setName] = useState("");
  const [plan, setPlan] = useState<Plan>("full");

  const signed = d.state.signedBy;
  const base = d.tiers?.find((t) => t.selected);
  const picked = d.tiers?.find((t) => t.name === tier) ?? base;
  // An option that already covers an add-on does not offer it again.
  const offers = d.offers.filter((o) => !picked || !new RegExp(o.label.split(" ")[0], "i").test(picked.scope));
  const taken = offers.filter((o) => ticked.includes(o.label));
  const total = d.total + (picked && base ? picked.price - base.price : 0) + taken.reduce((s, o) => s + o.price, 0);
  const property = d.propertyId ? PROPERTIES[d.propertyId] : null;
  const canFinance = total > FINANCE_MIN;
  const financed = canFinance && plan === "finance";

  const sign = () => {
    const sig = name.trim();
    if (sig.length < 2) return;
    hold();
    hubSign(d, sig, { addons: taken, tier: picked?.name, total, plan: financed ? "finance" : "full" });
  };

  return (
    <div className="space-y-5">
      <Heading eyebrow={`Proposal · ${TODAY.date}`} title={`Hi ${d.first}, here's your tree work proposal.`} sub={`${d.address} · ${d.city}`} />

      {property && d.pins.length > 0 && (
        <section data-testid="hub-yard">
          <Label>Your yard</Label>
          <div className="mt-1.5 overflow-hidden rounded-lg border border-line">
            <YardPlan property={property} pins={d.pins.map((p) => ({ ...p, key: p.n }))} compact label="Your property with each tree marked" />
          </div>
          <ul className="mt-2 space-y-1.5">
            {d.pins.map((p) => (
              <li key={p.n} className="flex items-center gap-2.5 text-[13px] leading-snug">
                <PinBadge n={p.n} action={p.action} />
                <span className="min-w-0 flex-1 truncate font-medium">{p.label}</span>
                <span className="shrink-0 text-xs font-semibold" style={{ color: p.action === "remove" ? "#B45309" : PIN_ACTION[p.action].color }}>
                  {PIN_ACTION[p.action].label}
                  {p.wood && p.action !== "keep" && <span className="font-normal text-muted"> · {PIN_WOOD[p.wood]}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {d.tiers && !signed ? (
        <section>
          <Label>Choose your option</Label>
          <div className="mt-1.5 space-y-2" role="radiogroup" aria-label="Choose your option">
            {d.tiers.map((t, i) => {
              const on = t.name === picked?.name;
              const [grade, title] = t.name.split(": ");
              return (
                <button key={t.name} type="button" role="radio" aria-checked={on} onClick={() => setTier(t.name)} className={cx("block w-full rounded-lg px-3.5 py-3 text-left ring-1 transition-colors", on ? "bg-forest/[0.06] ring-forest" : "ring-line hover:bg-canvas")}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted">
                      <span className={cx("grid size-4 shrink-0 place-items-center rounded-full ring-1", on ? "bg-forest ring-forest" : "ring-line-strong")}>{on && <span className="size-1.5 rounded-full bg-white" />}</span>
                      {grade}
                    </span>
                    {i === 1 && <span className="rounded-[3px] bg-rail px-1.5 py-px text-[10px] font-semibold uppercase tracking-[0.05em] text-white">Recommended</span>}
                  </span>
                  <span className="mt-1.5 flex items-baseline justify-between gap-3">
                    <span className="min-w-0 text-sm font-semibold leading-snug">{title ?? t.name}</span>
                    <span className="num shrink-0 text-sm font-semibold">{usd(t.price)}</span>
                  </span>
                  <span className="mt-0.5 block text-xs leading-snug text-muted">{t.scope}</span>
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <section>
          <Label>Scope of work</Label>
          <div className="mt-1.5"><ScopeList d={d} total={signed ? d.total : total} totalLabel={signed ? "Approved total" : "Your total"} finance={!signed && canFinance} /></div>
        </section>
      )}

      {!signed && offers.length > 0 && (
        <section>
          <Label>Optional add-ons</Label>
          <ul className="mt-1.5 space-y-2">
            {offers.map((o) => {
              const on = ticked.includes(o.label);
              return (
                <li key={o.label}>
                  <label className={cx("flex cursor-pointer items-start gap-3 rounded-lg px-3.5 py-3 ring-1 transition-colors", on ? "bg-forest/[0.06] ring-forest/40" : "ring-line hover:bg-canvas")}>
                    <input type="checkbox" checked={on} onChange={() => setTicked((t) => (on ? t.filter((x) => x !== o.label) : [...t, o.label]))} className="mt-0.5 size-4 shrink-0 accent-[#146c43]" aria-label={`Add ${o.label} for ${usd(o.price)}`} />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block text-sm font-medium">{o.label}</span>
                      {o.hint && <span className="mt-0.5 block text-xs text-muted">{o.hint}</span>}
                    </span>
                    <span className="num shrink-0 text-sm font-medium">+{usd(o.price)}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {signed ? (
        <Done title={`Approved. Thank you, ${d.first}.`}>
          <p>Signed by <span className="font-medium italic text-ink">{signed}</span> · {TODAY.date} · {usd(d.total)}{d.state.plan === "finance" ? ` · pay over time, ${usd(monthlyPayment(d.total))}/mo for ${FINANCE_MONTHS} mos` : ""}</p>
          <p>{d.dateConfirmed ? `You're on the schedule for ${d.date}.` : "We're locking in your day now and will text the confirmed date shortly."}</p>
        </Done>
      ) : (
        <section className="border-t border-line pt-4">
          {d.tiers && (
            <p className="mb-3 flex items-baseline justify-between">
              <span className="text-sm text-muted">Your total</span>
              <span className="text-right">
                <span className="num block text-xl font-semibold tracking-tight" data-testid="hub-total">{usd(total)}</span>
                {canFinance && <FromMonthly total={total} />}
              </span>
            </p>
          )}
          {canFinance && <PlanChoice total={total} plan={plan} onChange={setPlan} />}
          <AnimatePresence initial={false} mode="wait">
            {signing ? (
              <motion.div key="sign" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: EASE }} className="space-y-2.5">
                <label className="block">
                  <span className="text-[13px] font-medium">Type your full name to sign</span>
                  <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sign()} placeholder={d.client} aria-label="Signature: your full name" className={cx(FIELD, "mt-1.5")} />
                </label>
                <div className="flex h-14 items-end rounded-lg bg-canvas/70 px-3.5 pb-2 ring-1 ring-line" aria-hidden>
                  <span className="min-w-0 flex-1 truncate border-b border-line-strong pb-0.5 font-serif text-2xl italic leading-none text-ink">{name || " "}</span>
                </div>
                <p className="text-xs leading-relaxed text-muted">By signing you approve the scope above for <span className="num font-medium text-ink">{usd(total)}</span>{financed ? <>, paid over {FINANCE_MONTHS} months at <span className="num font-medium text-ink">{usd(monthlyPayment(total))}/mo</span></> : null}. Nothing is due until the work is finished.</p>
                <button type="button" className={CTA} disabled={name.trim().length < 2} onClick={sign}>Sign &amp; Approve {financed ? `${usd(monthlyPayment(total))}/mo` : usd(total)}</button>
              </motion.div>
            ) : (
              <motion.div key="cta" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}>
                <button type="button" className={CTA} onClick={() => setSigning(true)}>Approve &amp; Sign</button>
                <p className="mt-2 text-center text-xs text-faint">{financed ? `Pay over time · ${usd(monthlyPayment(total))}/mo for ${FINANCE_MONTHS} mos · no deposit` : "No deposit · nothing due until the work is finished"}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      )}
    </div>
  );
}

// ── 2 · Scheduled ────────────────────────────────────────────

function Scheduled({ d }: { d: HubData }) {
  return (
    <div className="space-y-5">
      <Heading eyebrow="Scheduled" title={`You're on the schedule, ${d.first}.`} sub={`${d.address} · ${d.city}`} />

      <section className="rounded-lg ring-1 ring-line">
        <div className="grid grid-cols-2 divide-x divide-line">
          <div className="px-4 py-3.5">
            <Label>{d.dateConfirmed ? "Confirmed date" : "Proposed date"}</Label>
            <p className="num mt-1 text-lg font-semibold leading-tight tracking-tight">{d.date}</p>
          </div>
          <div className="px-4 py-3.5">
            <Label>Arrival window</Label>
            <p className="num mt-1 text-lg font-semibold leading-tight tracking-tight">7:30 – 8:30 AM</p>
          </div>
        </div>
        <div className="border-t border-line px-4 py-3.5"><CrewLead d={d} /></div>
        {!d.dateConfirmed && <p className="border-t border-line px-4 py-2.5 text-xs text-muted">We&apos;ll text you to confirm this date before anything is final.</p>}
      </section>

      <section className="rounded-lg bg-canvas/70 px-4 py-3.5 ring-1 ring-line">
        <Label>Before we arrive</Label>
        <ul className="mt-1.5 space-y-0.5 text-sm leading-relaxed text-ink">
          <li>Keep the gate unlocked</li>
          <li>Vehicles clear of the driveway</li>
        </ul>
      </section>

      <section>
        <Label>What we&apos;re doing</Label>
        <div className="mt-1.5"><ScopeList d={d} /></div>
      </section>
      <p className="text-center text-xs text-faint">You&apos;ll get a text when the crew is on the way.</p>
    </div>
  );
}

// ── 3 · On my way ────────────────────────────────────────────

function OnMyWay({ d }: { d: HubData }) {
  const { hubReply } = useStore();
  const [text, setText] = useState("");
  const replies = d.state.replies ?? [];
  const lead = CREWS[d.crew].foreman.split(" ")[0];
  const send = () => {
    const body = text.trim();
    if (!body) return;
    hubReply(d, body);
    setText("");
  };

  return (
    <div className="space-y-5">
      <Heading eyebrow={`Today · ${TODAY.date}`} title={d.onsite ? `${crewNames(d)} are on site now.` : `${crewNames(d)} are 14 min away.`} sub={`${d.onsite ? "Working at" : "Heading to"} ${d.address}`} />

      <section className="rounded-lg ring-1 ring-line" aria-label="Arrival">
        <div className="px-4 pb-4 pt-3.5">
          <div className="flex items-baseline justify-between">
            <Label>{d.onsite ? "Arrived" : "Arriving about"}</Label>
            <p className="num text-lg font-semibold leading-none tracking-tight">{d.onsite ? "On site" : "7:46 AM"}</p>
          </div>
          <div className="relative mt-5 h-1 rounded-full bg-pill">
            <motion.span className="absolute inset-y-0 left-0 rounded-full bg-forest" initial={{ width: "0%" }} animate={{ width: d.onsite ? "100%" : "68%" }} transition={{ duration: 0.7, ease: EASE }} />
            <motion.span className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-forest ring-[3px] ring-white" initial={{ left: "0%" }} animate={{ left: d.onsite ? "100%" : "68%" }} transition={{ duration: 0.7, ease: EASE }} />
          </div>
          <div className="num mt-2.5 flex justify-between text-xs text-muted">
            <span>Ridgeway shop</span>
            <span className="font-medium text-ink">Your home</span>
          </div>
        </div>
        <div className="border-t border-line px-4 py-3.5"><CrewLead d={d} /></div>
      </section>

      <section>
        <label htmlFor="hub-reply" className="flex items-center gap-1.5 text-[13px] font-medium"><MessageSquareText className="size-3.5 text-faint" />Reply to Office</label>
        <textarea id="hub-reply" value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="Gate code is 4471. The dog is inside." className={cx(FIELD, "mt-1.5 resize-none")} />
        <button type="button" className={cx(CTA, "mt-2")} disabled={!text.trim()} onClick={send}>Send to Office</button>
        <p className="mt-2 text-xs leading-relaxed text-muted">Goes to the Ridgeway office, not {lead}&apos;s phone. He&apos;s running a saw. The office will pass it on.</p>
        {replies.length > 0 && (
          <ul className="mt-3 space-y-2" aria-label="Messages you sent" aria-live="polite">
            {replies.map((r, i) => (
              <motion.li key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: EASE }} className="ml-8 rounded-lg rounded-br-sm bg-forest/[0.07] px-3.5 py-2.5 ring-1 ring-forest/20">
                <p className="text-sm leading-snug">{r}</p>
                <p className="mt-1 text-[11px] text-muted">Delivered to the office · just now</p>
              </motion.li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ── 4 · Finished & invoice ───────────────────────────────────

function Invoice({ d, hold, onReview }: { d: HubData; hold: () => void; onReview: () => void }) {
  const { hubPay } = useStore();
  const when = d.completedOn ?? TODAY.date;
  return (
    <div className="space-y-5">
      <Heading eyebrow={`Completed · ${when}`} title={`All done, ${d.first}.`} sub={`${crewNames(d)} · ${d.address}`} />

      <section className="grid grid-cols-2 gap-2.5" aria-label="Job photos">
        <JobPhoto kind={d.photo} shot="before" caption="On arrival" />
        {d.afterPhotoUrl ? (
          <figure className="flex flex-col overflow-hidden rounded-lg border border-line" data-testid="hub-after-photo">
            <div role="img" aria-label="After photo from the crew" className="min-h-0 flex-1 bg-cover bg-center" style={{ backgroundImage: `url(${d.afterPhotoUrl})` }} />
            <figcaption className="num truncate border-t border-line bg-white px-2.5 py-1.5 text-[11px] text-muted">After · from the crew</figcaption>
          </figure>
        ) : (
          <JobPhoto kind={d.photo} shot="after" caption="Raked and blown clean" />
        )}
      </section>

      <section>
        <div className="flex items-baseline justify-between">
          <Label>Invoice {d.payId ?? d.quoteId ?? d.key}</Label>
          <span className="num text-xs text-muted">{d.paid ? "Paid" : "Due on receipt"}</span>
        </div>
        <div className="mt-1.5"><ScopeList d={d} totalLabel={d.paid ? "Paid" : "Amount due"} /></div>
      </section>

      {d.paid ? (
        <>
          <Done title="Payment received. Thank you.">
            <p>{usd(d.total)} · Visa ending 4242 · {TODAY.date}. A receipt is on its way by text.</p>
          </Done>
          <button type="button" className={QUIET} onClick={onReview}>How did we do?<span aria-hidden>→</span></button>
        </>
      ) : (
        <div>
          <button type="button" className={CTA} onClick={() => { hold(); hubPay(d); }}>{d.state.plan === "finance" ? `Start Plan · ${usd(monthlyPayment(d.total))}/mo` : `Pay ${usd(d.total)} Now`}</button>
          <p className="mt-2 text-center text-xs text-faint">{d.state.plan === "finance" ? `Pay over time · ${FINANCE_MONTHS} monthly payments · secure checkout` : "Card or bank transfer · secure checkout"}</p>
        </div>
      )}
    </div>
  );
}

// ── 5 · Review ask ───────────────────────────────────────────

function Review({ d }: { d: HubData }) {
  const { hubRate, hubPostReview, hubFeedbackNote } = useStore();
  const [hover, setHover] = useState(0);
  const [text, setText] = useState(() => reviewStarter(d));
  const [note, setNote] = useState("");
  const [noteSent, setNoteSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const rating = d.state.rating ?? 0;

  const copy = () => {
    // Clipboard access can be refused; the text is still on screen to select.
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
  };

  return (
    <div className="space-y-5">
      <JobPhoto kind={d.photo} shot="after" caption={`${d.address} · finished ${d.completedOn ?? TODAY.date}`} />
      <Heading eyebrow="One quick question" title={`How did ${crewNames(d)} do?`} />

      <div className="flex justify-between gap-2" role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => {
          const lit = n <= (hover || rating);
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
              onMouseEnter={() => setHover(n)}
              onClick={() => { hubRate(d, n); setNoteSent(false); }}
              className={cx("grid h-14 flex-1 place-items-center rounded-lg ring-1 transition-colors duration-150 active:scale-[0.97]", lit ? "bg-warn-tint ring-gold/50" : "bg-white ring-line hover:bg-canvas")}
            >
              <Star className={cx("size-6 transition-colors", lit ? "fill-gold text-gold" : "text-line-strong")} strokeWidth={1.5} />
            </button>
          );
        })}
      </div>

      {rating >= 4 && (
        <motion.section key="public" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: EASE }} className="space-y-3" data-testid="review-public">
          <p className="text-sm leading-relaxed"><span className="font-semibold">Thank you, {d.first}.</span> That means a lot to a local crew. Would you share it on Google? We wrote a start for you — edit anything.</p>
          {d.state.posted ? (
            <Done title="Posted to Google Reviews. Thank you.">
              <p className="italic">“{text}”</p>
            </Done>
          ) : (
            <>
              <textarea value={text} onChange={(e) => { setText(e.target.value); setCopied(false); }} rows={5} aria-label="Your Google review" className={cx(FIELD, "resize-none")} />
              <button type="button" className={CTA} disabled={!text.trim()} onClick={() => hubPostReview(d, text.trim())}>
                <Star className="size-4 fill-current" strokeWidth={0} />Post to Google Reviews
              </button>
              <button type="button" className={QUIET} onClick={copy}><Copy className="size-3.5" />{copied ? "Copied" : "Copy Review Text"}</button>
            </>
          )}
        </motion.section>
      )}

      {rating > 0 && rating < 4 && (
        <motion.section key="private" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: EASE }} className="space-y-3" data-testid="review-private">
          <div className="rounded-lg bg-canvas/70 px-4 py-3.5 ring-1 ring-line" role="status">
            <p className="text-sm font-semibold leading-snug">Thank you for telling us — {OWNER} will follow up directly today.</p>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">This goes straight to the owner and stays private. It is not posted anywhere.</p>
          </div>
          {noteSent ? (
            <Done title={`Sent to ${OWNER}.`} />
          ) : (
            <>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder={`Anything ${OWNER} should know before he calls?`} aria-label={`Private note to ${OWNER}`} className={cx(FIELD, "resize-none")} />
              <button type="button" className={QUIET} disabled={!note.trim()} onClick={() => { hubFeedbackNote(d, note.trim()); setNoteSent(true); }}>Send to {OWNER}</button>
            </>
          )}
        </motion.section>
      )}
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────

/** An add-on the crew sent from the yard: the homeowner says yes in one tap. */
function AddonAsk({ co }: { co: ChangeOrder }) {
  const { confirmAddon } = useStore();
  const approved = co.status === "approved";
  return (
    <section className="mb-5 rounded-xl border border-line bg-white p-4" aria-label="Add-on for your approval" data-testid="hub-addon" data-status={co.status}>
      <Label>{approved ? "Add-on approved" : "Your crew spotted something"}</Label>
      <div className="mt-2.5 flex items-start gap-3">
        <AddonPhoto src={co.photo} className="size-16" label="Photo from the crew" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-snug">{co.desc}</p>
          <p className="num mt-1 text-[13px] text-muted">Adds {usd(co.price)} to today&apos;s work · about {addonTime(co.hours).slice(1)} more on site</p>
        </div>
      </div>
      {approved ? (
        <p className="num mt-3 flex items-center gap-2 text-[13px] font-medium text-forest" role="status"><DrawnCheck />Approved · +{usd(co.price)} is on your invoice. Receipt emailed.</p>
      ) : (
        <>
          <button type="button" onClick={() => confirmAddon(co.id, "link")} className={cx(CTA, "mt-3.5")} data-testid="hub-addon-approve">Approve · Add {usd(co.price)}</button>
          <p className="mt-2 text-center text-xs text-muted">Nothing extra is done until you approve.</p>
        </>
      )}
    </section>
  );
}

export function ClientHub({ id }: { id: string }) {
  const { jobs, quotes, leads, paidIds, hub, crewField, changeOrders } = useStore();
  const addons = changeOrders.filter((c) => c.jobId.toLowerCase() === id.toLowerCase() && (c.status === "customer" || c.status === "approved"));
  const d = useMemo(() => resolveHub(id, { jobs, quotes, leads, paidIds, hub, crewField }), [id, jobs, quotes, leads, paidIds, hub, crewField]);
  /** The stage on screen. Starts where the job really is; the demo bar can walk it anywhere, and signing or paying holds the page on its confirmation. */
  const [picked, setPicked] = useState<HubStage | null>(null);
  const stage = picked ?? d?.natural ?? "proposal";

  return (
    <div className="thin-scroll h-dvh overflow-y-auto bg-canvas">
      <div className="sticky top-0 z-10 border-b border-line bg-canvas">
        {d && (
          <div className="mx-auto grid max-w-[440px] grid-cols-5 gap-0.5 px-3 py-2" role="tablist" aria-label="Stage" data-testid="hub-stages">
            {HUB_STAGES.map((t) => {
              const on = stage === t.key;
              return (
                <button key={t.key} role="tab" aria-selected={on} onClick={() => setPicked(t.key)} className={cx("h-8 min-w-0 whitespace-nowrap rounded-lg px-0.5 text-xs font-semibold tracking-[-0.01em] transition-colors duration-150", on ? "bg-white text-emerald shadow-[0_0_0_1px_var(--color-line-strong)]" : "text-muted hover:text-ink")}>
                  {t.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <main className="mx-auto w-full max-w-[440px] sm:px-4 sm:py-6">
        <div className="overflow-hidden bg-white sm:rounded-xl sm:border sm:border-line" data-testid="client-hub">
          <div className="flex items-center gap-2.5 bg-rail px-5 py-3.5 text-white">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/10 text-sage"><Trees className="size-4" /></span>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-semibold">{COMPANY.name}</p>
              <p className="text-xs text-sage">{COMPANY.town} · Licensed &amp; insured</p>
            </div>
          </div>

          <div className="px-5 pb-6 pt-5">
            {addons.map((co) => <AddonAsk key={co.id} co={co} />)}
            {d ? (
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={stage} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.08 } }} transition={{ duration: 0.22, ease: EASE }}>
                  {stage === "proposal" && <Proposal d={d} hold={() => setPicked("proposal")} />}
                  {stage === "scheduled" && <Scheduled d={d} />}
                  {stage === "enroute" && <OnMyWay d={d} />}
                  {stage === "invoice" && <Invoice d={d} hold={() => setPicked("invoice")} onReview={() => setPicked("review")} />}
                  {stage === "review" && <Review d={d} />}
                </motion.div>
              </AnimatePresence>
            ) : (
              <div className="py-8 text-center">
                <h1 className="text-lg font-semibold tracking-tight">This link isn&apos;t active.</h1>
                <p className="mx-auto mt-1.5 max-w-[300px] text-[13px] leading-relaxed text-muted">We couldn&apos;t find a proposal or job for this link. Call or text the office and we&apos;ll send you a fresh one.</p>
              </div>
            )}
          </div>

          <footer className="flex items-center justify-between gap-3 border-t border-line bg-canvas/60 px-5 py-3.5 text-xs text-muted">
            <span className="num inline-flex items-center gap-1.5 whitespace-nowrap"><Phone className="size-3 text-faint" />Call or text {OFFICE_PHONE}</span>
            <span className="whitespace-nowrap text-faint">Secure link · no login</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
