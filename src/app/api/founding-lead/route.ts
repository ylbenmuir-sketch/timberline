// Founding Spot form on /landing posts here. A submission is never dropped silently:
//   1. It is always written to the server log as `[FOUNDING_LEAD] <json>` (Vercel Runtime Logs).
//   2. With RESEND_API_KEY + FOUNDING_LEAD_EMAIL set, it is emailed at once through Resend.
//      FOUNDING_LEAD_FROM is optional and defaults to Resend's shared test sender.
//   3. With NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY set, it is inserted into `founding_leads`.
//      A missing table only logs a warning. To create it:
//        create table founding_leads (
//          id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
//          name text not null, company text not null, crews text not null, phone text not null, email text not null,
//          plan text not null, growth_addon boolean not null default false, monthly_total integer not null, source text
//        );
//        alter table founding_leads enable row level security;

const PLANS = {
  starter: { label: "Starter $79/mo", price: 79 },
  fleet: { label: "Fleet $139/mo", price: 139 },
} as const;
const GROWTH = { label: "+ ArborFleet Growth $99/mo", price: 99 };
const CREWS = ["1", "2", "3", "4", "5+"];

type Plan = keyof typeof PLANS;
type Lead = { name: string; company: string; crews: string; phone: string; email: string; plan: Plan; growth: boolean };

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function validate(body: Record<string, unknown>): { lead: Lead } | { errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const name = text(body.name, 80);
  const company = text(body.company, 120);
  const crews = text(body.crews, 4);
  const phone = text(body.phone, 30);
  const email = text(body.email, 160).toLowerCase();
  const plan = text(body.plan, 12);
  const growth = body.growth ?? false;

  if (name.length < 2) errors.name = "Enter your name.";
  if (company.length < 2) errors.company = "Enter your company name.";
  if (!CREWS.includes(crews)) errors.crews = "Pick how many crews you run.";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) errors.phone = "Enter a phone number with area code.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = "Enter a valid email address.";
  if (!Object.hasOwn(PLANS, plan)) errors.plan = "Pick Starter or Fleet.";
  if (typeof growth !== "boolean") errors.growth = "Growth add-on must be on or off.";

  if (Object.keys(errors).length) return { errors };
  return { lead: { name, company, crews, phone, email, plan: plan as Plan, growth: growth as boolean } };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

async function sendEmail(lead: Lead, selection: string, total: number): Promise<"sent" | "skipped" | "failed"> {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.FOUNDING_LEAD_EMAIL;
  if (!key || !to) return "skipped";
  const rows: [string, string][] = [
    ["Name", lead.name],
    ["Company", lead.company],
    ["Crews", lead.crews],
    ["Phone", lead.phone],
    ["Email", lead.email],
    ["Selected", selection],
    ["Monthly total", `$${total}/mo`],
  ];
  const html = `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111c16;max-width:520px">
<p style="font-size:12px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#146c43;margin:0 0 6px">ArborFleet · Founding Spot</p>
<h2 style="font-size:20px;margin:0 0 16px">${esc(lead.name)} · ${esc(lead.company)}</h2>
<table style="border-collapse:collapse;width:100%;font-size:14px">${rows.map(([k, v]) => `<tr><td style="padding:8px 12px 8px 0;border-top:1px solid #e6eae7;color:#5a6b62;white-space:nowrap">${k}</td><td style="padding:8px 0;border-top:1px solid #e6eae7;font-weight:600">${esc(v)}</td></tr>`).join("")}</table>
</div>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.FOUNDING_LEAD_FROM || "ArborFleet Leads <onboarding@resend.dev>",
        to: to.split(",").map((s) => s.trim()).filter(Boolean),
        reply_to: lead.email,
        subject: `Founding Spot: ${lead.company} (${selection})`,
        html,
        text: rows.map(([k, v]) => `${k}: ${v}`).join("\n"),
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return "sent";
    console.error(`[FOUNDING_LEAD_EMAIL_FAILED] ${res.status} ${(await res.text()).slice(0, 300)}`);
  } catch (err) {
    console.error(`[FOUNDING_LEAD_EMAIL_FAILED] ${err instanceof Error ? err.message : String(err)}`);
  }
  return "failed";
}

async function saveRow(lead: Lead, total: number): Promise<"saved" | "skipped" | "failed"> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return "skipped";
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/rest/v1/founding_leads`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ name: lead.name, company: lead.company, crews: lead.crews, phone: lead.phone, email: lead.email, plan: lead.plan, growth_addon: lead.growth, monthly_total: total, source: "landing" }),
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return "saved";
    console.warn(`[FOUNDING_LEAD_DB_FAILED] ${res.status} ${(await res.text()).slice(0, 300)}`);
  } catch (err) {
    console.warn(`[FOUNDING_LEAD_DB_FAILED] ${err instanceof Error ? err.message : String(err)}`);
  }
  return "failed";
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Send the form as JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return Response.json({ ok: false, error: "Send the form as JSON." }, { status: 400 });

  const result = validate(body as Record<string, unknown>);
  if ("errors" in result) return Response.json({ ok: false, error: Object.values(result.errors)[0], errors: result.errors }, { status: 400 });

  const { lead } = result;
  const total = PLANS[lead.plan].price + (lead.growth ? GROWTH.price : 0);
  const selection = `${PLANS[lead.plan].label}${lead.growth ? ` ${GROWTH.label}` : ""}`;

  // The log line goes out first, so the lead is on record whatever happens below.
  console.log(`[FOUNDING_LEAD] ${JSON.stringify({ ...lead, selection, monthlyTotal: total, at: new Date().toISOString() })}`);

  const [email, db] = await Promise.all([sendEmail(lead, selection, total), saveRow(lead, total)]);
  if (email !== "skipped" || db !== "skipped") console.log(`[FOUNDING_LEAD_DELIVERY] ${JSON.stringify({ email: lead.email, emailStatus: email, dbStatus: db })}`);

  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
