"use client";

import { useState, type ReactNode } from "react";
import { Bell, Building2, Check, ChevronDown, Clock, CreditCard, FileText, MapPin, MessageSquareText, Plug, RotateCcw, SquarePlus, Tags, TreePine, Upload, Users, type LucideIcon } from "lucide-react";
import { ADDON_BILL_RATE, ADDON_TIMES, DEFAULT_ADDON_SETTINGS, crewMaySend, officeRequestText, suggestedAddonPrice } from "@/lib/addons";
import { ADDRESS_SOURCE } from "@/lib/address";
import { COMPANY, CREWS, EQUIPMENT, OVERHEAD_RATE, usd } from "@/lib/data";
import { FINANCE_MIN } from "@/lib/hub";
import { NUDGE_CAP, useStore } from "@/lib/store";
import { Avatar, Btn, Card, CardHead, PageHeader, Pill, Toggle, cx } from "./ui";

type Section = "company" | "team" | "locations" | "subscription" | "addons" | "hours" | "pricebook" | "documents" | "notifications" | "integrations";

const NAV: { group: string; items: { key: Section; label: string; icon: LucideIcon }[] }[] = [
  {
    group: "Organization",
    items: [
      { key: "company", label: "Company profile", icon: Building2 },
      { key: "team", label: "Team & roles", icon: Users },
      { key: "locations", label: "Locations", icon: MapPin },
      { key: "subscription", label: "Subscription", icon: CreditCard },
    ],
  },
  {
    group: "Preferences",
    items: [
      { key: "addons", label: "Crew add-ons", icon: SquarePlus },
      { key: "hours", label: "Work hours", icon: Clock },
      { key: "pricebook", label: "Price book", icon: Tags },
      { key: "documents", label: "Estimates & invoices", icon: FileText },
      { key: "notifications", label: "Notifications", icon: Bell },
      { key: "integrations", label: "Integrations", icon: Plug },
    ],
  },
];

const FIELD = "h-10 w-full rounded-lg border border-line-strong bg-white px-3 text-sm text-ink outline-none transition focus:border-emerald focus:ring-2 focus:ring-emerald/20";

function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block min-w-0", className)}>
      <span className="mb-1.5 block text-[13px] font-medium text-ink">{label}</span>
      {children}
    </label>
  );
}

function Select({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: string[]; label: string }) {
  return (
    <span className="relative block">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={cx(FIELD, "appearance-none pr-9")}>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
    </span>
  );
}

/** A labelled setting with its control on the right. */
function Row({ title, body, children }: { title: string; body?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-4 py-4 md:gap-6">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-tight">{title}</p>
        {body && <p className="mt-1 text-[13px] leading-snug text-muted">{body}</p>}
      </div>
      <span className="flex shrink-0 items-center gap-2">{children}</span>
    </div>
  );
}

function Rows({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-line px-4 md:px-5">{children}</div>;
}

const Value = ({ children }: { children: ReactNode }) => <span className="num text-sm font-semibold">{children}</span>;

export function Settings() {
  const { toast } = useStore();
  const [section, setSection] = useState<Section>("company");

  return (
    <div className="space-y-5">
      <PageHeader title="Settings">
        <Btn size="md" onClick={() => toast("Settings saved")}><Check className="size-4" strokeWidth={2} />Save changes</Btn>
      </PageHeader>

      {/* Phone: the sections become one row of chips */}
      <nav aria-label="Settings sections" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:hidden" data-testid="settings-chips">
        {NAV.flatMap((g) => g.items).map(({ key, label, icon: Icon }) => {
          const on = key === section;
          return (
            <button key={key} type="button" aria-current={on ? "page" : undefined} data-settings-chip={key} onClick={() => setSection(key)} className={cx("inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold ring-1 transition-colors", on ? "bg-tint text-emerald ring-emerald/30" : "bg-white text-ink ring-line-strong")}>
              <Icon className={cx("size-4", on ? "text-emerald" : "text-muted")} strokeWidth={1.75} />{label}
            </button>
          );
        })}
      </nav>

      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-[260px_minmax(0,1fr)]">
        <Card label="Settings sections" className="p-3 max-md:hidden">
          <nav aria-label="Settings sections" className="space-y-4">
            {NAV.map((g) => (
              <div key={g.group}>
                <p className="px-3 pb-1.5 pt-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">{g.group}</p>
                <ul className="space-y-0.5">
                  {g.items.map(({ key, label, icon: Icon }) => {
                    const on = key === section;
                    return (
                      <li key={key}>
                        <button type="button" aria-current={on ? "page" : undefined} data-settings={key} onClick={() => setSection(key)} className={cx("flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm transition-colors duration-150", on ? "bg-tint font-semibold text-emerald" : "font-medium text-ink hover:bg-canvas")}>
                          <Icon className={cx("size-[18px] shrink-0", on ? "text-emerald" : "text-muted")} strokeWidth={1.75} />
                          {label}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </Card>

        <div className="min-w-0 space-y-4">
          {section === "company" && <CompanyProfile />}
          {section === "team" && <Team />}
          {section === "locations" && <Locations />}
          {section === "subscription" && <Subscription />}
          {section === "addons" && <CrewAddons />}
          {section === "hours" && <WorkHours />}
          {section === "pricebook" && <PriceBook />}
          {section === "documents" && <Documents />}
          {section === "notifications" && <Notifications />}
          {section === "integrations" && <Integrations />}
        </div>
      </div>
    </div>
  );
}

// ── Organization ─────────────────────────────────────────────

function CompanyProfile() {
  const { toast, resetDemo } = useStore();
  const [name, setName] = useState<string>(COMPANY.name);
  const [type, setType] = useState("Tree service");
  const [city, setCity] = useState("Maryville");
  const [state, setState] = useState("Tennessee");
  const [zip, setZip] = useState("37803");
  const [zone, setZone] = useState("Eastern Time (US & Canada)");
  const [weekStart, setWeekStart] = useState("Monday");
  const [ownersOnly, setOwnersOnly] = useState(true);
  const [checkIron, setCheckIron] = useState(true);

  return (
    <>
      <Card label="Company profile">
        <CardHead title="Company profile" className="border-b border-line" />
        <div className="p-4 md:p-5">
          <div className="flex flex-wrap items-center gap-4">
            <span className="grid size-16 shrink-0 place-items-center rounded-xl bg-rail text-mint"><TreePine className="size-8" strokeWidth={1.5} /></span>
            <div className="min-w-0 flex-1 basis-[160px]">
              <p className="text-base font-semibold leading-tight">{name || COMPANY.name}</p>
              <p className="mt-1 text-[13px] text-muted">This logo appears on estimates and invoices.</p>
            </div>
            <Btn size="md" onClick={() => toast("Logo upload is off in the demo", "info")}><Upload className="size-4" strokeWidth={1.9} />Change logo</Btn>
          </div>
          <div className="mt-5 grid grid-cols-6 gap-4 max-md:[&>label]:col-span-6">
            <Field label="Company name" className="col-span-3"><input className={FIELD} value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Business type" className="col-span-3"><Select label="Business type" value={type} onChange={setType} options={["Tree service", "Tree service & land clearing", "Landscaping", "Arborist consulting"]} /></Field>
            <Field label="City" className="col-span-2"><input className={FIELD} value={city} onChange={(e) => setCity(e.target.value)} /></Field>
            <Field label="State" className="col-span-2"><Select label="State" value={state} onChange={setState} options={["Tennessee", "Georgia", "Kentucky", "North Carolina", "Virginia"]} /></Field>
            <Field label="ZIP" className="col-span-2"><input className={cx(FIELD, "num")} inputMode="numeric" maxLength={5} value={zip} onChange={(e) => setZip(e.target.value.replace(/\D/g, ""))} /></Field>
          </div>
        </div>
      </Card>

      <Card label="Operating defaults">
        <CardHead title="Operating defaults" className="border-b border-line" />
        <div className="grid grid-cols-1 gap-4 px-4 pt-5 md:grid-cols-2 md:px-5">
          <Field label="Time zone"><Select label="Time zone" value={zone} onChange={setZone} options={["Eastern Time (US & Canada)", "Central Time (US & Canada)", "Mountain Time (US & Canada)", "Pacific Time (US & Canada)"]} /></Field>
          <Field label="First day of week"><Select label="First day of week" value={weekStart} onChange={setWeekStart} options={["Monday", "Sunday"]} /></Field>
        </div>
        <div className="mt-2 divide-y divide-line px-4 md:px-5">
          <Row title="Show job margins to owners only" body="Limit access to estimated costs, labor rates and profitability.">
            <Toggle on={ownersOnly} label="Show job margins to owners only" onChange={(on) => { setOwnersOnly(on); toast(on ? "Margins visible to owners only" : "Margins visible to the whole office", on ? "ok" : "info"); }} />
          </Row>
          <Row title="Check equipment availability" body="Flag overlapping machine bookings before dispatch.">
            <Toggle on={checkIron} label="Check equipment availability" onChange={(on) => { setCheckIron(on); toast(on ? "Equipment conflicts flagged before dispatch" : "Equipment conflict checks off", on ? "ok" : "info"); }} />
          </Row>
        </div>
      </Card>

      <Card label="Workspace">
        <CardHead title="Workspace" className="border-b border-line" />
        <Rows>
          <Row title="Reset demo data" body="Restore every client, estimate, job and crew action to the seeded week. This clears changes saved in this browser.">
            <Btn size="md" className="!text-over" data-testid="reset-demo" onClick={() => { resetDemo(); toast("Demo data reset"); }}><RotateCcw className="size-4" strokeWidth={1.9} /><span className="max-md:hidden">Reset demo data</span><span className="md:hidden">Reset</span></Btn>
          </Row>
        </Rows>
      </Card>
    </>
  );
}

function Team() {
  const people = [
    { name: COMPANY.owner, role: "Owner", crew: "Office · estimates", tone: "good" as const },
    ...Object.values(CREWS).flatMap((c) => c.members.map((m) => ({ name: m, role: m === c.foreman ? "Foreman" : "Crew member", crew: `${c.name} · ${c.focus}`, tone: m === c.foreman ? ("info" as const) : ("neutral" as const) }))),
  ];
  return (
    <Card label="Team & roles">
      <CardHead title="Team & roles" meta={<span className="num text-[13px] text-muted">{people.length} people</span>} className="border-b border-line" />
      <ul className="divide-y divide-line px-4 md:px-5">
        {people.map((p) => (
          <li key={p.name} className="flex items-center gap-3.5 py-3">
            <Avatar name={p.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold leading-tight">{p.name}</p>
              <p className="mt-1 truncate text-[13px] leading-tight text-muted">{p.crew}</p>
            </div>
            <Pill tone={p.tone}>{p.role}</Pill>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Locations() {
  return (
    <Card label="Locations">
      <CardHead title="Locations" className="border-b border-line" />
      <Rows>
        <Row title="Maryville shop" body="Dispatch yard and office · Maryville, TN 37803"><Pill tone="good">Primary</Pill></Row>
        <Row title="Service area" body="Maryville, Alcoa, Friendsville, Louisville and Walland"><Value>25 mi radius</Value></Row>
        <Row title="Geofence radius" body="Crew clocks start when a truck arrives inside this distance of the job pin."><Value>300 ft</Value></Row>
      </Rows>
    </Card>
  );
}

function Subscription() {
  const crews = Object.keys(CREWS).length;
  return (
    <Card label="Subscription">
      <CardHead title="Subscription" className="border-b border-line" right={<Pill tone="good">Active</Pill>} />
      <Rows>
        <Row title="ArborFleet Crew plan" body={`${crews} crews, unlimited office seats, client hub and crew view`}><Value>$249 / mo</Value></Row>
        <Row title="Next invoice" body="Visa ending 4417"><Value>Jan 1, 2027</Value></Row>
        <Row title="Crews on this plan" body="Add a crew any time; billing prorates."><Value>{crews} of 3</Value></Row>
      </Rows>
    </Card>
  );
}

// ── Preferences ──────────────────────────────────────────────

/** Who may price extra work found on site, and when the office has to sign off first. Shared live with /crew and Home. */
function CrewAddons() {
  const { addonSettings: s, setAddonSettings, toast } = useStore();
  const [draft, setDraft] = useState(String(s.approvalAbove));
  const commit = () => {
    const n = Math.max(0, Math.min(99999, Number(draft.replace(/[^\d]/g, "")) || 0));
    setDraft(String(n));
    if (n !== s.approvalAbove) {
      setAddonSettings({ approvalAbove: n });
      toast(`Office approval required above ${usd(n)}`);
    }
  };
  const sample = { id: "CO-0", jobId: "WO-0", crew: "A" as const, client: "", desc: "Remove small dogwood by back fence", hours: 1.5, photo: "", suggested: suggestedAddonPrice(1.5), price: suggestedAddonPrice(1.5), status: "office" as const, crewQuoted: true, textedOwner: true, at: "" };

  return (
    <>
      <Card label="Crew add-ons">
        <div data-testid="addon-settings">
          <CardHead title="Crew add-ons" meta={<span className="text-[13px] text-muted max-md:hidden">The + Add to Job button in the crew app</span>} className="border-b border-line" />
          <Rows>
            <Row title="Allow Crew Lead to Quote Add-Ons" body="The foreman sets or confirms the price on site and sends it to the customer. Off: every add-on comes to the office first.">
              <Toggle on={s.crewCanQuote} label="Allow Crew Lead to Quote Add-Ons" testid="setting-crew-quote" onChange={(on) => { setAddonSettings({ crewCanQuote: on }); toast(on ? "Crew leads can quote add-ons" : "Add-ons go to the office for pricing", on ? "ok" : "info"); }} />
            </Row>
            <Row title="Require Office Approval Above ($)" body={s.crewCanQuote ? "Add-ons priced over this amount wait for an office OK before the customer sees them." : "Not used while crew quoting is off: every add-on waits for the office."}>
              <label className={cx("flex h-10 w-[116px] items-center gap-1 rounded-lg border border-line-strong bg-white px-3 transition focus-within:border-emerald focus-within:ring-2 focus-within:ring-emerald/20", !s.crewCanQuote && "opacity-50")}>
                <span className="num text-sm font-semibold text-muted">$</span>
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, "").slice(0, 5))}
                  onBlur={commit}
                  onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  inputMode="numeric"
                  aria-label="Require office approval above, in dollars"
                  data-testid="setting-approval-above"
                  className="num h-full w-full min-w-0 bg-transparent text-sm font-semibold text-ink outline-none"
                />
              </label>
            </Row>
            <Row title="Text Owner Instantly for Add-On Approvals" body={`${COMPANY.owner} gets the request by text the moment a crew sends one that needs the office.`}>
              <Toggle on={s.textOwner} label="Text Owner Instantly for Add-On Approvals" testid="setting-text-owner" onChange={(on) => { setAddonSettings({ textOwner: on }); toast(on ? "Owner is texted for add-on approvals" : "Add-on approvals stay in the app", on ? "ok" : "info"); }} />
            </Row>
          </Rows>
        </div>
      </Card>

      <Card label="How add-ons are priced">
        <CardHead title="How add-ons are priced" meta={<span className="num text-[13px] text-muted">{usd(ADDON_BILL_RATE)}/hr billable</span>} className="border-b border-line" />
        <div className="px-4 py-4 md:px-5">
          <p className="text-[13px] leading-relaxed text-muted">The crew picks the extra time and the suggested price fills itself in: extra time × the billable crew rate, to the nearest $25.</p>
          <ul className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5" data-testid="addon-price-table">
            {ADDON_TIMES.map((t) => {
              const price = suggestedAddonPrice(t.hours);
              const direct = crewMaySend(s, price);
              return (
                <li key={t.label} className="rounded-lg border border-line px-3 py-2.5">
                  <p className="num text-xs font-medium text-muted">{t.label}</p>
                  <p className="num mt-0.5 text-base font-semibold leading-tight">{usd(price)}</p>
                  <p className={cx("mt-1 text-[11px] font-semibold leading-tight", direct ? "text-emerald" : "text-amber-ink")}>{direct ? "Crew sends" : "Office OK first"}</p>
                </li>
              );
            })}
          </ul>
          <p className="num mt-4 flex items-start gap-2.5 rounded-lg bg-canvas px-3.5 py-3 text-[13px] leading-relaxed text-ink">
            <MessageSquareText className="mt-0.5 size-4 shrink-0 text-muted" strokeWidth={1.75} />
            <span><span className="mb-0.5 block text-[11px] font-medium uppercase tracking-[0.07em] text-faint">{s.textOwner ? "What the owner is texted" : "What the office sees"}</span>{officeRequestText(sample)}</span>
          </p>
          {(s.crewCanQuote !== DEFAULT_ADDON_SETTINGS.crewCanQuote || s.approvalAbove !== DEFAULT_ADDON_SETTINGS.approvalAbove || s.textOwner !== DEFAULT_ADDON_SETTINGS.textOwner) && (
            <Btn size="sm" variant="ghost" className="-ml-2 mt-3" onClick={() => { setAddonSettings(DEFAULT_ADDON_SETTINGS); setDraft(String(DEFAULT_ADDON_SETTINGS.approvalAbove)); toast("Add-on settings back to defaults", "info"); }}>Restore defaults</Btn>
          )}
        </div>
      </Card>
    </>
  );
}

function WorkHours() {
  return (
    <Card label="Work hours">
      <CardHead title="Work hours" meta={<span className="num text-[13px] text-muted">40 hrs per crew each week</span>} className="border-b border-line" />
      <Rows>
        {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].map((d) => <Row key={d} title={d}><Value>7:30 AM – 4:30 PM</Value></Row>)}
        {["Saturday", "Sunday"].map((d) => <Row key={d} title={d}><span className="text-sm text-muted">Storm calls only</span></Row>)}
      </Rows>
    </Card>
  );
}

function PriceBook() {
  return (
    <>
      <Card label="Labor and overhead">
        <CardHead title="Labor and overhead" className="border-b border-line" />
        <Rows>
          {Object.values(CREWS).map((c) => <Row key={c.id} title={`${c.name} · ${c.focus}`} body={`${c.members.length} people, led by ${c.foreman}`}><Value>{usd(c.rate)}/hr</Value></Row>)}
          <Row title="Overhead" body="Applied to every job's revenue before net profit."><Value>{Math.round(OVERHEAD_RATE * 100)}%</Value></Row>
        </Rows>
      </Card>
      <Card label="Equipment rates">
        <CardHead title="Equipment rates" className="border-b border-line" />
        <Rows>
          {EQUIPMENT.map((e) => <Row key={e.id} title={e.name} body={<span className="num">{e.code}</span>}><Value>{usd(e.rate)}/hr</Value></Row>)}
        </Rows>
      </Card>
    </>
  );
}

function Documents() {
  return (
    <Card label="Estimates & invoices">
      <CardHead title="Estimates & invoices" className="border-b border-line" />
      <Rows>
        <Row title="Good / Better / Best tiers" body="Every estimate can offer three scopes and optional add-ons."><Pill tone="good">On</Pill></Row>
        <Row title="Pay over time" body="Offered on the homeowner proposal above this total."><Value>Over {usd(FINANCE_MIN)}</Value></Row>
        <Row title="Quote follow-ups" body="One-click nudges on unsigned estimates."><Value>Max {NUDGE_CAP} per quote</Value></Row>
        <Row title="Invoice terms" body="Due date printed on each invoice."><Value>Net 7</Value></Row>
      </Rows>
    </Card>
  );
}

const NOTIFY = [
  { key: "lead", title: "New lead arrives", body: "From the lead form, a missed call or a referral." },
  { key: "signed", title: "Estimate signed", body: "A homeowner approves a proposal in the client hub." },
  { key: "over", title: "Job runs over quoted hours", body: "A crew passes the quoted hours while on site." },
  { key: "iron", title: "Equipment conflict", body: "Two jobs need the same machine on one day." },
  { key: "paid", title: "Invoice paid", body: "A payment lands from the client hub." },
];

function Notifications() {
  const { toast } = useStore();
  const [on, setOn] = useState<Record<string, boolean>>({ lead: true, signed: true, over: true, iron: true, paid: false });
  return (
    <Card label="Notifications">
      <CardHead title="Notifications" meta={<span className="text-[13px] text-muted">Sent to {COMPANY.owner}</span>} className="border-b border-line" />
      <Rows>
        {NOTIFY.map((n) => (
          <Row key={n.key} title={n.title} body={n.body}>
            <Toggle on={!!on[n.key]} label={n.title} onChange={(v) => { setOn((s) => ({ ...s, [n.key]: v })); toast(`${n.title}: alerts ${v ? "on" : "off"}`, v ? "ok" : "info"); }} />
          </Row>
        ))}
      </Rows>
    </Card>
  );
}

function Integrations() {
  const { qbo } = useStore();
  return (
    <Card label="Integrations">
      <CardHead title="Integrations" className="border-b border-line" />
      <Rows>
        <Row title="QuickBooks Online" body={<span className="num">Last sync {qbo.lastSync} · {qbo.syncedIds.length} paid invoices synced. Sync from Jobs &amp; billing.</span>}><Pill tone="good">Connected</Pill></Row>
        <Row title="Address lookup" body={`Autocomplete and map pins use ${ADDRESS_SOURCE}.`}><Pill tone="good">{ADDRESS_SOURCE}</Pill></Row>
        <Row title="Google Business Profile" body="Four and five star ratings are routed to your Google review link."><Pill tone="good">Connected</Pill></Row>
        <Row title="Text messaging" body="Missed-call text back, quote nudges and review requests send from 865-555-0100."><Pill tone="good">Active</Pill></Row>
      </Rows>
    </Card>
  );
}
