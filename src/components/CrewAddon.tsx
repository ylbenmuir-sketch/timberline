"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Check, Mail, MessageSquare, Plus, X } from "lucide-react";
import { shrinkImage } from "@/lib/address";
import { ADDON_PHOTOS, ADDON_TIMES, addonBadge, addonTime, crewMaySend, customerEmail, customerSmsText, jobAddons, officeRequestText, suggestedAddonPrice, type ChangeOrder } from "@/lib/addons";
import { COMPANY, usd, type Job } from "@/lib/data";
import { useStore } from "@/lib/store";
import { AddonPhoto } from "./AddonApprovals";
import { DrawnCheck, EASE, cx } from "./ui";

// `+ Add to Job`: the foreman spots extra work, snaps it, picks how long it adds, and the app
// prices it from the crew's billable rate. Under the office's cap it goes straight to the
// customer; over it (or with crew quoting off) it waits on the office first.

const nowClock = () => new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const digits = (s: string) => Number(s.replace(/[^\d]/g, "")) || 0;

const BADGE: Record<ChangeOrder["status"], string> = {
  office: "bg-pill text-ink ring-line-strong",
  customer: "bg-[#FEF3C7] text-[#854D0E] ring-[#FACC15]/70",
  approved: "bg-tint text-forest ring-forest/25",
  declined: "bg-pill text-muted ring-line-strong",
};

type Act = ReturnType<typeof useStore>["crewAct"];

/** The button and the add-on badges that sit on the active job card. */
export function CrewAddons({ job, online, act, done, frame }: { job: Job; online: boolean; act: Act; done: boolean; frame: HTMLElement | null }) {
  const { crewView, approveAddon, confirmAddon, toast } = useStore();
  const [open, setOpen] = useState(false);
  const [handoff, setHandoff] = useState<string | null>(null);
  const orders = jobAddons(crewView.changeOrders, job.id);
  // The driveway handoff follows the add-on by its scope, so it also works for one still queued offline.
  const signing = handoff ? orders.find((c) => c.status === "customer" && (c.id === handoff || c.desc === handoff)) : undefined;

  return (
    <>
      <div className="mt-3" data-testid="crew-addons">
        {orders.length > 0 && (
          <ul className="mb-2.5 space-y-2">
            {orders.map((co) => (
              <li key={co.id} className="rounded-xl border border-line px-3 py-3" data-testid="crew-addon" data-status={co.status}>
                <div className="flex items-start gap-3">
                  <AddonPhoto src={co.photo} className="size-12" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold leading-snug">{co.desc}</p>
                    <p className="num mt-0.5 text-xs text-muted">{addonTime(co.hours)} · {co.status === "office" && !co.crewQuoted ? `suggested ${usd(co.suggested)}` : usd(co.price)} · sent {co.at}</p>
                    <span className={cx("num mt-2 inline-flex min-h-7 items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-bold leading-tight ring-1 ring-inset", BADGE[co.status])} data-testid="crew-addon-badge">
                      {co.status === "approved" ? <Check className="size-3.5 shrink-0" strokeWidth={3} /> : <span className={cx("size-1.5 shrink-0 rounded-full", co.status === "customer" ? "bg-[#CA8A04]" : "bg-muted")} />}
                      {addonBadge(co)}
                    </span>
                  </div>
                </div>

                {co.status === "office" && (
                  <>
                    <p className="num mt-2.5 rounded-lg bg-canvas px-3 py-2 text-[12px] leading-relaxed text-muted" data-testid="crew-addon-office-text">
                      <span className="font-semibold text-ink">{online ? (co.textedOwner ? `Texted to ${COMPANY.owner.split(" ")[0]} + office` : "Sent to the office") : "Queued · sends with signal"}:</span> {officeRequestText(co)}
                    </p>
                    <p className="mt-2.5 flex items-center gap-2 border-t border-line pt-2.5 text-xs text-faint">
                      <span className="mr-auto uppercase tracking-[0.07em]">Demo</span>
                      <button type="button" disabled={!online} data-testid="demo-office-approve" onClick={() => { approveAddon(co.id, co.price); toast(`Office OK'd · approval link texted to ${co.client.split(/[\s&]+/)[0]}`); }} className="h-8 rounded-md px-2.5 font-medium text-muted ring-1 ring-line transition-colors hover:bg-canvas hover:text-ink disabled:opacity-40">Office approves</button>
                    </p>
                  </>
                )}

                {co.status === "customer" && (
                  <>
                    <div className="mt-2.5 space-y-1.5 rounded-lg bg-canvas px-3 py-2.5 text-[12px] leading-relaxed" data-testid="crew-addon-sent">
                      <p className="flex gap-2 text-ink"><MessageSquare className="mt-0.5 size-3.5 shrink-0 text-muted" /><span className="num min-w-0 break-words"><span className="font-semibold">{online ? "Text sent" : "Text queued"} · </span>{customerSmsText(co)}</span></p>
                      <p className="flex gap-2 text-ink"><Mail className="mt-0.5 size-3.5 shrink-0 text-muted" /><span className="num min-w-0 break-words"><span className="font-semibold">Email · </span>{customerEmail(co).subject}</span></p>
                    </div>
                    <button type="button" onClick={() => setHandoff(co.id)} data-testid="crew-addon-handoff" className="mt-2.5 flex h-12 w-full items-center justify-center rounded-xl bg-white text-[14px] font-semibold text-ink ring-1 ring-line-strong transition duration-150 hover:bg-canvas active:scale-[0.99]">Let Customer Approve Right Here</button>
                    <p className="mt-2.5 flex items-center gap-2 border-t border-line pt-2.5 text-xs text-faint">
                      <span className="mr-auto uppercase tracking-[0.07em]">Demo</span>
                      <button type="button" disabled={!online} data-testid="demo-customer-approve" onClick={() => { confirmAddon(co.id, "link"); toast(`${co.client.split(/[\s&]+/)[0]} approved · +${usd(co.price)} added to ${job.id}`); }} className="h-8 rounded-md px-2.5 font-medium text-muted ring-1 ring-line transition-colors hover:bg-canvas hover:text-ink disabled:opacity-40">Customer taps link</button>
                    </p>
                  </>
                )}

                {co.status === "approved" && (
                  <p className="num mt-2.5 text-xs leading-relaxed text-muted" data-testid="crew-addon-approved-note">
                    {co.approvedVia === "driveway" ? `Signed on site by ${co.signedBy || co.client}` : "Approved from the customer's link"} · on the work order and invoice · quoted hours now {job.hours.toFixed(1)}h · receipt emailed.
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
        {!done && (
          <button type="button" onClick={() => setOpen(true)} data-testid="add-to-job" className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white text-[15px] font-semibold text-forest ring-[1.5px] ring-inset ring-forest/40 transition duration-150 hover:bg-tint active:scale-[0.99]">
            <Plus className="size-5" strokeWidth={2.5} />Add to Job
          </button>
        )}
      </div>

      {frame && createPortal(
      <AnimatePresence>
        {open && (
          <AddonSheet
            key="sheet"
            job={job}
            online={online}
            onClose={() => setOpen(false)}
            onSend={(d, here) => {
              act({ type: "addon", jobId: job.id, ...d, at: nowClock() });
              setOpen(false);
              if (here) setHandoff(d.desc);
            }}
          />
        )}
        {signing && (
          <Handoff
            key="handoff"
            co={signing}
            job={job}
            onClose={() => setHandoff(null)}
            onSign={(name) => {
              act({ type: "addonSign", jobId: job.id, id: signing.id, signedBy: name });
              setHandoff(null);
              toast(online ? `Approved on site · +${usd(signing.price)} · ${addonTime(signing.hours)} added to ${job.id}` : "Saved offline · approval syncs when you have signal", online ? "ok" : "info");
            }}
          />
        )}
      </AnimatePresence>,
      frame)}
    </>
  );
}

function AddonSheet({ job, online, onClose, onSend }: { job: Job; online: boolean; onClose: () => void; onSend: (d: { desc: string; hours: number; photo: string; price?: number }, here: boolean) => void }) {
  const { addonSettings: s, toast } = useStore();
  const [photo, setPhoto] = useState("");
  const [desc, setDesc] = useState("");
  const [hours, setHours] = useState<number | null>(null);
  const [priceDraft, setPriceDraft] = useState<string | null>(null);
  const [tried, setTried] = useState(false);

  const suggested = hours ? suggestedAddonPrice(hours) : 0;
  const price = priceDraft === null ? suggested : digits(priceDraft);
  const direct = !!hours && crewMaySend(s, price);
  const missing = !photo ? "Attach a photo" : desc.trim().length < 4 ? "Add a short description" : !hours ? "Pick the extra time" : s.crewCanQuote && price <= 0 ? "Enter a price" : "";
  const first = job.customer.first;

  const send = (here: boolean) => {
    setTried(true);
    if (missing || !hours) return;
    onSend({ desc: desc.trim(), hours, photo, price: s.crewCanQuote ? price : undefined }, here);
    if (!online) toast("Saved offline · add-on sends when you have signal", "info");
    else if (direct) toast(here ? "Office alerted · hand the phone to the customer" : `Sent to ${first} for approval · office alerted`);
    else toast(s.textOwner ? "Sent to office · owner texted for approval" : "Sent to office for approval");
  };

  return (
    <div className="absolute inset-0 z-40 flex items-end" role="dialog" aria-modal="true" aria-label="Add to job">
      <motion.button type="button" aria-label="Cancel" className="absolute inset-0 cursor-default bg-rail-deep/45" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
      <motion.div className="thin-scroll relative max-h-[94%] w-full overflow-y-auto rounded-t-[14px] bg-white px-4 pb-5 pt-4" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%", transition: { duration: 0.18 } }} transition={{ duration: 0.26, ease: EASE }} data-testid="addon-sheet">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold tracking-tight">Add to Job</h2>
            <p className="num mt-0.5 text-[13px] text-muted">{job.id} · {job.customer.name}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-1.5 -mt-1 grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-canvas hover:text-ink"><X className="size-5" /></button>
        </div>

        {/* Photo */}
        <p className="mt-4 text-[13px] font-semibold">Photo</p>
        <div className="mt-2 grid grid-cols-4 gap-2">
          <label className={cx("relative flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-lg text-[11px] font-semibold ring-1 ring-inset transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald", photo.startsWith("data:") ? "text-white ring-2 ring-forest" : "bg-canvas text-muted ring-line-strong hover:text-ink")} style={photo.startsWith("data:") ? { backgroundImage: `linear-gradient(rgb(7 29 20 / 0.35), rgb(7 29 20 / 0.35)), url(${photo})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}>
            <Camera className="size-5" />Camera
            <input
              type="file"
              accept="image/*"
              capture="environment"
              aria-label="Take a photo of the add-on"
              className="sr-only"
              data-testid="addon-photo-input"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) shrinkImage(file).then(setPhoto).catch(() => toast("That file could not be read as a photo", "info"));
              }}
            />
          </label>
          {ADDON_PHOTOS.map((p) => (
            <button key={p.src} type="button" aria-pressed={photo === p.src} aria-label={`Use photo: ${p.label}`} data-addon-photo={p.src} onClick={() => setPhoto(p.src)} className={cx("relative aspect-square overflow-hidden rounded-lg bg-pill bg-cover bg-center ring-inset transition", photo === p.src ? "ring-[3px] ring-forest" : "ring-1 ring-line hover:opacity-90")} style={{ backgroundImage: `url(${p.src})` }}>
              {photo === p.src && <span className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-forest text-white"><Check className="size-3" strokeWidth={3.5} /></span>}
            </button>
          ))}
        </div>

        {/* Scope */}
        <label htmlFor="addon-desc" className="mt-4 block text-[13px] font-semibold">What needs doing</label>
        <input id="addon-desc" data-testid="addon-desc" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={90} placeholder="Remove small dogwood by back fence" className="mt-2 h-12 w-full rounded-xl bg-white px-3.5 text-[15px] text-ink ring-1 ring-inset ring-line-strong placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-forest" />

        {/* Time */}
        <p className="mt-4 text-[13px] font-semibold">Extra time</p>
        <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Estimated extra time">
          {ADDON_TIMES.map((t) => (
            <button key={t.hours} type="button" role="radio" aria-checked={hours === t.hours} data-addon-time={t.hours} onClick={() => { setHours(t.hours); setPriceDraft(null); }} className={cx("num h-11 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold ring-1 ring-inset transition-colors", hours === t.hours ? "bg-rail text-white ring-rail" : "bg-white text-ink ring-line-strong hover:bg-canvas")}>{t.label}</button>
          ))}
        </div>

        {/* Price */}
        {hours && (
          <div className="mt-4 rounded-xl border border-line px-3.5 py-3" data-testid="addon-pricing">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold">{s.crewCanQuote ? "Price to customer" : "Suggested price"}</p>
                <p className="num mt-0.5 text-xs text-muted" data-testid="addon-suggested">{addonTime(hours).slice(1)} at the crew&apos;s billable rate → {usd(suggested)}</p>
              </div>
              {s.crewCanQuote ? (
                <label className="num flex h-12 w-[116px] shrink-0 items-center rounded-xl bg-white pl-3 text-lg font-semibold ring-1 ring-inset ring-line-strong focus-within:ring-2 focus-within:ring-forest">
                  <span className="text-muted">$</span>
                  <input inputMode="numeric" aria-label="Price to customer" data-testid="addon-crew-price" value={priceDraft ?? String(suggested)} onChange={(e) => setPriceDraft(e.target.value.replace(/[^\d]/g, "").slice(0, 5))} className="num h-full w-full min-w-0 bg-transparent pl-1 pr-2 text-lg font-semibold focus:outline-none" />
                </label>
              ) : (
                <span className="num shrink-0 text-xl font-semibold tracking-tight">{usd(suggested)}</span>
              )}
            </div>
            <p className={cx("num mt-2.5 rounded-lg px-3 py-2 text-[12px] font-medium leading-relaxed", direct ? "bg-tint text-forest" : "bg-warn-tint text-amber-ink")} data-testid="addon-route">
              {direct
                ? `At or under the ${usd(s.approvalAbove)} cap · goes straight to ${first}, office gets a heads-up.`
                : s.crewCanQuote
                  ? `Over the ${usd(s.approvalAbove)} cap · the office approves before ${first} sees it.`
                  : `The office sets the price and sends it to ${first}.`}
            </p>
          </div>
        )}

        <p className="mt-3 min-h-4 text-xs font-medium text-over" role="alert">{tried ? missing : ""}</p>

        {direct || !hours ? (
          <>
            <button type="button" onClick={() => send(false)} data-testid="addon-send" className="mt-1 flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald text-[15px] font-semibold text-white transition duration-150 hover:bg-emerald-hover active:scale-[0.99]">
              {hours && direct ? `Send to Customer · ${usd(price)}` : "Send to Customer"}
            </button>
            <button type="button" onClick={() => send(true)} data-testid="addon-here" className="mt-2.5 flex h-14 w-full items-center justify-center rounded-xl bg-white text-[15px] font-semibold text-ink ring-1 ring-line-strong transition duration-150 hover:bg-canvas active:scale-[0.99]">Or Let Customer Approve Right Here</button>
          </>
        ) : (
          <button type="button" onClick={() => send(false)} data-testid="addon-send-office" className="mt-1 flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald text-[15px] font-semibold text-white transition duration-150 hover:bg-emerald-hover active:scale-[0.99]">Send to Office for OK</button>
        )}
      </motion.div>
    </div>
  );
}

/** The phone handed to the homeowner in the driveway: one screen, one tap. */
function Handoff({ co, job, onClose, onSign }: { co: ChangeOrder; job: Job; onClose: () => void; onSign: (name: string) => void }) {
  const [name, setName] = useState(job.customer.name);
  return (
    <motion.div className="thin-scroll absolute inset-0 z-50 flex flex-col overflow-y-auto bg-white" role="dialog" aria-modal="true" aria-label="Customer approval" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.24, ease: EASE }} data-testid="addon-handoff">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-semibold">{COMPANY.name}</p>
          <p className="num text-xs text-muted">Add-on for your approval · {job.id}</p>
        </div>
        <button type="button" onClick={onClose} className="h-10 shrink-0 rounded-lg px-3 text-[13px] font-medium text-muted ring-1 ring-line hover:bg-canvas hover:text-ink">Back to crew</button>
      </div>
      <div className="flex-1 px-4 pb-5 pt-4">
        <AddonPhoto src={co.photo} className="aspect-[3/2] w-full !rounded-xl" label="Photo of the extra work" />
        <p className="mt-4 text-[11px] font-medium uppercase tracking-[0.07em] text-faint">While we&apos;re here</p>
        <h2 className="mt-1 text-xl font-semibold leading-snug tracking-tight" data-testid="handoff-scope">{co.desc}</h2>
        <dl className="num mt-4 divide-y divide-line rounded-xl border border-line text-[14px]">
          <div className="flex items-center justify-between gap-3 px-4 py-3"><dt className="text-muted">Today&apos;s work order</dt><dd className="font-medium">{usd(job.price)}</dd></div>
          <div className="flex items-center justify-between gap-3 px-4 py-3"><dt className="text-muted">This add-on</dt><dd className="text-lg font-semibold" data-testid="handoff-price">+{usd(co.price)}</dd></div>
          <div className="flex items-center justify-between gap-3 px-4 py-3"><dt className="text-muted">New total</dt><dd className="font-semibold">{usd(job.price + co.price)}</dd></div>
        </dl>
        <label htmlFor="handoff-name" className="mt-5 block text-[13px] font-semibold">Sign with your name</label>
        <input id="handoff-name" data-testid="handoff-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" className="mt-2 h-14 w-full rounded-xl bg-canvas px-4 font-serif text-2xl italic text-ink ring-1 ring-inset ring-line-strong focus:outline-none focus:ring-2 focus:ring-forest" />
        <button type="button" disabled={name.trim().length < 2} onClick={() => onSign(name.trim())} data-testid="handoff-approve" className="mt-4 flex h-16 w-full items-center justify-center gap-2.5 rounded-xl bg-emerald text-[16px] font-semibold text-white transition duration-150 hover:bg-emerald-hover active:scale-[0.99] disabled:opacity-40">
          <DrawnCheck className="!bg-white/15 !text-white" />Approve · Add {usd(co.price)}
        </button>
        <p className="mt-3 text-center text-xs leading-relaxed text-muted">Added to today&apos;s invoice. A receipt is emailed to you right away. Nothing else changes.</p>
      </div>
    </motion.div>
  );
}
