"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, ExternalLink, MessageSquareText, Send } from "lucide-react";
import { addonBadge, addonTime, officeRequestText, type ChangeOrder } from "@/lib/addons";
import { COMPANY, CREWS, usd } from "@/lib/data";
import { hubPath } from "@/lib/hub";
import { useStore } from "@/lib/store";
import { Btn, CARD, Callout, EASE, Tick, cx } from "./ui";

/** A change-order photo: one of the site shots, or what the foreman took on his phone. */
export function AddonPhoto({ src, className, label = "Add-on photo from the crew" }: { src: string; className?: string; label?: string }) {
  return <span role="img" aria-label={label} className={cx("block shrink-0 overflow-hidden rounded-lg bg-pill bg-cover bg-center", className)} style={{ backgroundImage: `url(${src})` }} />;
}

const OWNER = COMPANY.owner.split(" ")[0];

/** One add-on waiting on the office: everything needed to say yes without calling the crew. */
function Request({ co }: { co: ChangeOrder }) {
  const { approveAddon, declineAddon, addonSettings, jobs, toast } = useStore();
  const [draft, setDraft] = useState(String(co.price));
  const price = Number(draft.replace(/[^\d]/g, "")) || 0;
  const job = jobs.find((j) => j.id === co.jobId);
  const first = co.client.split(/[\s&]+/)[0];
  const why = co.reason === "quoting-off" ? "Crew quoting is off in Settings" : `Above the ${usd(addonSettings.approvalAbove)} crew limit`;

  return (
    <div className="px-4 py-4 md:px-6 md:py-5" data-testid="addon-request" data-addon={co.id}>
      <div className="flex gap-3.5 md:gap-5">
        <AddonPhoto src={co.photo} className="size-[88px] ring-1 ring-white/15 md:size-[112px]" />
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-semibold leading-snug tracking-tight text-white" data-testid="addon-scope">{co.desc}</p>
          <p className="num mt-1 text-[13px] leading-snug text-mist">
            Crew {co.crew} · {CREWS[co.crew].foreman} · {co.client}
            <span className="text-sage"> · {co.jobId}{job ? ` · ${job.customer.address}` : ""}</span>
          </p>
          <p className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="num inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md bg-white/[0.1] px-2 text-xs font-semibold text-white" data-testid="addon-time"><Clock className="size-3.5 text-sage" />{addonTime(co.hours)}</span>
            {co.textedOwner && (
              <span className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md bg-lime/15 px-2 text-xs font-semibold text-lime" data-testid="addon-sms-badge"><MessageSquareText className="size-3.5" />Texted to Owner</span>
            )}
            <span className="num text-xs text-sage">{why} · {co.at}</span>
          </p>
        </div>
      </div>

      <p className="num mt-3.5 rounded-lg bg-white/[0.06] px-3.5 py-2.5 text-[13px] leading-relaxed text-mist ring-1 ring-white/[0.08]" data-testid="addon-sms-preview">
        <span className="mb-0.5 block text-[11px] font-medium uppercase tracking-[0.07em] text-sage">{co.textedOwner ? `Text to ${OWNER} · 865-555-0100` : "Approval request"}</span>
        {officeRequestText(co)}
      </p>

      <div className="mt-3.5 flex flex-wrap items-end gap-x-4 gap-y-3">
        <label className="block">
          <span className="block text-xs font-medium text-sage">
            {co.crewQuoted && co.price !== co.suggested ? `Crew proposed ${usd(co.price)} · suggested ${usd(co.suggested)}` : `Suggested price · ${addonTime(co.hours).slice(1)} at the billable crew rate`}
          </span>
          <span className="mt-1.5 flex h-11 w-[148px] items-center gap-1 rounded-lg bg-white px-3 ring-1 ring-white/20 focus-within:ring-2 focus-within:ring-lime">
            <span className="num text-lg font-semibold text-muted">$</span>
            <input value={draft} onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, "").slice(0, 6))} inputMode="numeric" aria-label="Price to send to the customer" data-testid="addon-price" className="num h-full w-full min-w-0 bg-transparent text-lg font-semibold tracking-tight text-ink outline-none" />
          </span>
        </label>
        <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
          <Btn variant="onDark" size="lg" onClick={() => { declineAddon(co.id); toast(`Add-on declined · Crew ${co.crew} notified`, "info"); }}>Decline</Btn>
          <Btn
            variant="lime"
            size="lg"
            className="max-md:flex-1"
            disabled={price <= 0}
            data-testid="addon-approve"
            onClick={() => { approveAddon(co.id, price); toast(`Add-on approved · ${usd(price)} sent to ${first} for the OK`); }}
          >
            <Send className="size-4" />Approve &amp; Send to Customer
          </Btn>
        </div>
      </div>
    </div>
  );
}

/**
 * Home's first card whenever a crew has an add-on in motion: requests that need the office on a dark
 * insight card, then the ones already out with the customer or approved today.
 */
export function AddonApprovals() {
  const { changeOrders, jobs } = useStore();
  const waiting = changeOrders.filter((c) => c.status === "office");
  const moving = changeOrders.filter((c) => c.status === "customer" || c.status === "approved");
  if (!waiting.length && !moving.length) return null;

  return (
    <div className="space-y-3" data-testid="addon-approvals">
      <AnimatePresence initial={false}>
        {waiting.length > 0 && (
          <motion.div key="waiting" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.24, ease: EASE }}>
            <Callout label="Pending add-on approval">
              <div className="flex min-h-12 items-center justify-between gap-3 border-b border-white/10 px-4 md:px-6">
                <h2 className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight text-white">
                  <span className="relative flex size-2"><span className="absolute inset-0 animate-beacon rounded-full bg-lime" /><span className="relative size-2 rounded-full bg-lime" /></span>
                  Pending Add-On Approval
                </h2>
                <span className="num text-xs font-medium text-sage">{waiting.length} waiting on the office</span>
              </div>
              <div className="divide-y divide-white/10">
                {waiting.map((co) => <Request key={co.id} co={co} />)}
              </div>
            </Callout>
          </motion.div>
        )}
      </AnimatePresence>

      {moving.length > 0 && (
        <section className={cx(CARD, "overflow-hidden")} aria-label="Add-ons in progress" data-testid="addon-status">
          <ul className="divide-y divide-line">
            {moving.map((co) => {
              const job = jobs.find((j) => j.id === co.jobId);
              const done = co.status === "approved";
              return (
                <li key={co.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 md:flex-nowrap md:gap-3.5 md:px-5" data-addon={co.id}>
                  <AddonPhoto src={co.photo} className="size-11" />
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="text-sm font-semibold max-md:leading-snug md:truncate">{co.desc}</p>
                    <p className="num mt-1 truncate text-xs text-muted">
                      Crew {co.crew} · {co.client} · {co.jobId}
                      {done && job ? ` · quoted hours now ${Number.isInteger(job.hours) ? job.hours : job.hours.toFixed(1)}h · invoice ${usd(job.price)}` : ` · ${usd(co.price)} · sent ${co.at}`}
                    </p>
                  </div>
                  <span className={cx("num inline-flex min-h-6 shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold max-md:order-last max-md:ml-14 max-md:whitespace-nowrap", done ? "bg-tint text-emerald" : "bg-warn-tint text-amber-ink")} data-testid="addon-status-pill">
                    {done && <Tick className="!size-3.5" />}
                    {addonBadge(co)}
                  </span>
                  {!done && (
                    <Link href={hubPath(co.jobId)} aria-label={`Open ${co.client}'s approval link`} className="grid size-8 shrink-0 place-items-center rounded-lg text-muted ring-1 ring-line-strong transition hover:bg-canvas hover:text-ink">
                      <ExternalLink className="size-3.5" />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
