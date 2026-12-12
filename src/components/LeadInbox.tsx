"use client";

import { CalendarPlus, Inbox, MessageSquareText, Plus } from "lucide-react";
import { SALES, URGENCY_LABEL, type Lead, type LeadUrgencyKey } from "@/lib/data";
import { leadWorkId } from "@/lib/hub";
import { useNow, useStore } from "@/lib/store";
import { JobPhoto } from "./JobPhoto";
import { Btn, DrawerHead, Tick, cx } from "./ui";

/** Open leads nobody has answered yet: not texted, not booked, not quoted. */
export function useUnanswered() {
  const { leads, quotedLeadIds, leadContact } = useStore();
  const open = leads.filter((l) => !quotedLeadIds.includes(l.id));
  const waiting = open.filter((l) => !leadContact[l.id]);
  return { open, waiting, urgent: waiting.some((l) => l.urgency === "emergency") };
}

/** The header button: `Leads · 3`. The count moves the moment a form lands, in any tab. */
export function LeadInboxButton({ onOpen, expanded }: { onOpen: () => void; expanded: boolean }) {
  const { waiting, urgent } = useUnanswered();
  const n = waiting.length;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-expanded={expanded}
      aria-label={`Incoming leads: ${n} waiting on a reply`}
      data-testid="leads-button"
      className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-white pl-3 pr-2 text-[13px] font-medium text-ink ring-1 ring-line-strong transition duration-150 hover:bg-canvas active:scale-[0.97]"
    >
      <Inbox className="size-4 text-muted" strokeWidth={1.9} />
      Leads
      <span
        data-testid="leads-count"
        className={cx("num grid h-5 min-w-5 place-items-center rounded-md px-1 text-[11px] font-semibold leading-none", n === 0 ? "bg-pill/70 text-muted" : urgent ? "bg-gold text-rail" : "bg-forest text-white")}
      >
        {n}
      </span>
    </button>
  );
}

const URGENCY_MARK: Record<LeadUrgencyKey, { dot: string; text: string }> = {
  emergency: { dot: "bg-conflict", text: "text-over" },
  week: { dot: "bg-gold", text: "text-amber-ink" },
  flexible: { dot: "bg-line-strong", text: "text-muted" },
};

/** `Just now`, `12 min ago`, `2 hrs ago` for a lead that arrived in this browser; the logged wording otherwise. */
function waitText(lead: Lead, nowSec: number) {
  if (!lead.receivedAt || !nowSec) return lead.received;
  const min = Math.floor((nowSec * 1000 - lead.receivedAt) / 60000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  return h < 24 ? `${h} ${h === 1 ? "hr" : "hrs"} ago` : "Yesterday";
}

function Thumb({ lead }: { lead: Lead }) {
  const box = "h-[54px] w-[72px] shrink-0 overflow-hidden rounded-md border border-line";
  if (lead.photoUrl) return <div role="img" aria-label={`Photo from ${lead.customer.name}`} className={cx(box, "bg-cover bg-center")} style={{ backgroundImage: `url(${lead.photoUrl})` }} />;
  if (lead.pin.species.startsWith("No photo")) return <div className={cx(box, "grid place-items-center bg-canvas text-[10.5px] text-faint")}>No photo</div>;
  return <JobPhoto kind={lead.pin.kind} shot="before" plain caption={lead.pin.title} className="h-[54px] w-[72px] shrink-0 !rounded-md" captionClassName="hidden" />;
}

/** Front desk triage: every open lead, newest first, each one click from a reply, a visit or an estimate. */
export function LeadInbox({ onClose }: { onClose: () => void }) {
  const { leadContact, textBackLead, bookVisit, openEstimate, toast } = useStore();
  const { open, waiting } = useUnanswered();
  const now = useNow();

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="lead-inbox">
      <DrawerHead
        onClose={onClose}
        eyebrow="Front Desk"
        title="Incoming Leads"
        sub={<span className="num">{waiting.length ? `${waiting.length} waiting on a first reply` : "Every lead has a reply"} · newest first</span>}
      />
      <ul className="thin-scroll min-h-0 flex-1 overflow-y-auto border-t border-line">
        {open.map((l) => {
          const c = leadContact[l.id];
          const u = l.urgency ?? "week";
          return (
            <li key={l.id} className="border-b border-line px-6 py-4" data-lead={l.id}>
              <div className="flex gap-3.5">
                <Thumb lead={l} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-semibold leading-tight">{l.customer.name}</span>
                    <span className="num shrink-0 whitespace-nowrap text-xs text-muted">{waitText(l, now)}</span>
                  </p>
                  <p className="num mt-1 truncate text-[13px] leading-tight text-ink">{l.customer.address}</p>
                  <p className="num mt-1 truncate text-xs leading-tight text-muted">{l.customer.phone} · {l.source}</p>
                </div>
              </div>

              <p className="num mt-3 flex items-center gap-2 text-xs">
                <span className={cx("size-2 shrink-0 rounded-[2px]", URGENCY_MARK[u].dot)} />
                <span className={cx("font-semibold", URGENCY_MARK[u].text)}>{URGENCY_LABEL[u]}</span>
                <span className="min-w-0 truncate text-muted">· {l.pin.title} · {leadWorkId(l.id)}</span>
              </p>

              {c && (
                <p className="num mt-2 flex items-start gap-2 text-xs leading-snug text-muted" data-testid="lead-status">
                  <Tick className="mt-px" />
                  <span className="min-w-0">
                    <span className="font-medium text-leaf">{c.status === "booked" ? `Visit booked · ${SALES.name} · ${c.visit}` : "Contacted"}</span>
                    {c.text && <span className="line-clamp-2"> · “{c.text}”</span>}
                  </span>
                </p>
              )}

              <div className="mt-3 grid grid-cols-3 gap-2">
                <Btn size="md" disabled={!!c?.text} onClick={() => { textBackLead(l); toast(`Text sent · ${l.customer.name} · marked Contacted`); }}>
                  <MessageSquareText className="size-3.5" />{c?.text ? "Texted" : "Text Back"}
                </Btn>
                <Btn size="md" disabled={c?.status === "booked"} onClick={() => { const slot = bookVisit(l); toast(`Walkthrough booked · ${SALES.name} · ${slot}`); }}>
                  <CalendarPlus className="size-3.5" />{c?.status === "booked" ? "Booked" : "Book Visit"}
                </Btn>
                <Btn size="md" variant="dark" onClick={() => { onClose(); openEstimate({ leadId: l.id }); }}>
                  <Plus className="size-3.5" strokeWidth={2.25} />Create Estimate
                </Btn>
              </div>
            </li>
          );
        })}
        {open.length === 0 && <li className="px-6 py-12 text-center text-[13px] text-muted">Inbox zero. Every lead has an estimate.</li>}
      </ul>
      <p className="num shrink-0 border-t border-line bg-canvas/60 px-6 py-3 text-xs text-muted">Website quote form, missed-call text-backs and Google Business Profile land here.</p>
    </div>
  );
}
