"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, Camera, Check, Trees, X } from "lucide-react";
import { COMPANY, type Lead, type PhotoKind } from "@/lib/data";
import { LEAD_NEEDS, LEAD_PHOTOS, LEAD_URGENCY, leadWorkId, type LeadNeed, type LeadUrgency } from "@/lib/hub";
import { shrinkImage } from "@/lib/address";
import { useStore } from "@/lib/store";
import { AddressAutocomplete, PhoneInput } from "./inputs";
import { JobPhoto } from "./JobPhoto";
import { DrawnCheck, EASE, SPRING_SOFT, Scrim, cx } from "./ui";

// The homeowner-facing tree quote request. A submission is a real lead in the office:
// Home, Clients, Jobs & Billing and New Estimate all pick it up from the store.

const FIELD = "h-10 w-full rounded-lg bg-white px-3 text-sm text-ink outline-none ring-1 ring-line-strong transition placeholder:text-faint focus:ring-2 focus:ring-forest/40";
const CHOICE = (on: boolean) => cx("h-9 whitespace-nowrap rounded-lg px-3 text-[13px] font-medium ring-1 transition-colors", on ? "bg-rail text-white ring-rail" : "bg-white text-ink ring-line-strong hover:bg-canvas");
const CTA = "flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-forest text-sm font-semibold text-white transition duration-150 hover:bg-leaf active:scale-[0.99]";
const QUIET = "flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-white text-[13px] font-medium text-ink ring-1 ring-line-strong transition duration-150 hover:bg-canvas active:scale-[0.99]";

function Label({ children }: { children: React.ReactNode }) {
  return <span className="mb-1.5 block text-[13px] font-medium text-ink">{children}</span>;
}

function Brand({ right }: { right?: React.ReactNode }) {
  return (
    <div className="flex shrink-0 items-center gap-2.5 bg-rail px-5 py-3.5 text-white">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/10 text-sage"><Trees className="size-4" /></span>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-sm font-semibold">{COMPANY.name}</p>
        <p className="text-xs text-sage">{COMPANY.town} · Free tree quotes</p>
      </div>
      {right}
    </div>
  );
}

/** `office` adds the "what just happened in the app" line and actions for the person demoing it. */
export function LeadForm({ office, onDone, onEstimate }: { office?: boolean; onDone?: () => void; onEstimate?: () => void }) {
  const { addLead } = useStore();
  const [f, setF] = useState({ name: "", phone: "", address: "" });
  const [need, setNeed] = useState<LeadNeed>("removal");
  const [urgency, setUrgency] = useState<LeadUrgency>("week");
  const [photo, setPhoto] = useState<PhotoKind | null>(null);
  /** The homeowner's own photo, downscaled. Picking a sample clears it and the other way round. */
  const [upload, setUpload] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [sent, setSent] = useState<Lead | null>(null);

  const missing = !f.name.trim() || !f.phone.trim() || !f.address.trim();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (missing) return;
    setSent(addLead({ ...f, need, urgency, photo: upload ? null : photo, photoUrl: upload ?? undefined }));
  };
  const again = () => {
    setF({ name: "", phone: "", address: "" });
    setPhoto(null);
    setUpload(null);
    setTried(false);
    setSent(null);
  };

  if (sent) {
    return (
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: EASE }} className="px-5 pb-6 pt-6" data-testid="lead-sent">
        <p className="flex items-center gap-2.5 text-lg font-semibold tracking-tight"><DrawnCheck className="!size-6" />Got it, {sent.customer.first}.</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">We&apos;ll text <span className="num font-medium text-ink">{sent.customer.phone}</span> shortly to set up a time to look at the tree at {sent.customer.address}.</p>
        {office && (
          <div className="num mt-4 rounded-lg bg-canvas/70 px-4 py-3 text-[13px] leading-relaxed ring-1 ring-line">
            <p className="font-medium text-ink">Lead {leadWorkId(sent.id)} is live in the office</p>
            <p className="text-muted">Home · Clients · Jobs &amp; Billing · New Estimate</p>
          </div>
        )}
        <div className="mt-5 space-y-2">
          {onEstimate && <button type="button" className={CTA} onClick={onEstimate}>Start Estimate for {sent.customer.first}</button>}
          {onDone && <button type="button" className={QUIET} onClick={onDone}>Done</button>}
          <button type="button" className={cx(QUIET, "!ring-0 text-muted")} onClick={again}>Submit another</button>
        </div>
      </motion.div>
    );
  }

  const bad = (v: string) => tried && !v.trim() && "!ring-2 !ring-conflict/60";
  return (
    <form onSubmit={submit} noValidate className="space-y-4 px-5 pb-5 pt-5">
      <div>
        <h1 className="text-xl font-semibold leading-snug tracking-tight">Request a tree quote</h1>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">Tell us where the tree is and send a photo. Most quotes go out the same day.</p>
      </div>

      <label className="block"><Label>Name</Label><input value={f.name} onChange={(e) => setF((x) => ({ ...x, name: e.target.value }))} placeholder="First and last name" autoComplete="name" className={cx(FIELD, bad(f.name))} /></label>
      <div className="grid grid-cols-2 gap-2.5">
        <label className="block"><Label>Phone</Label><PhoneInput value={f.phone} onChange={(phone) => setF((x) => ({ ...x, phone }))} aria-label="Phone" className={cx(FIELD, bad(f.phone))} /></label>
        <label className="block"><Label>Address</Label><AddressAutocomplete value={f.address} onChange={(address) => setF((x) => ({ ...x, address }))} aria-label="Address" placeholder="Start typing your street" className={cx(FIELD, bad(f.address))} /></label>
      </div>

      <fieldset>
        <legend><Label>Tree need</Label></legend>
        <div className="flex flex-wrap gap-1.5">
          {LEAD_NEEDS.map((n) => <button key={n.key} type="button" aria-pressed={need === n.key} onClick={() => setNeed(n.key)} className={CHOICE(need === n.key)}>{n.label}</button>)}
        </div>
      </fieldset>

      <fieldset>
        <legend><Label>Urgency</Label></legend>
        <div className="flex flex-wrap gap-1.5">
          {LEAD_URGENCY.map((u) => <button key={u.key} type="button" aria-pressed={urgency === u.key} onClick={() => setUrgency(u.key)} className={CHOICE(urgency === u.key)}>{u.label}</button>)}
        </div>
        <p className="mt-1.5 text-xs text-muted">{LEAD_URGENCY.find((u) => u.key === urgency)!.note}</p>
      </fieldset>

      <fieldset>
        <legend><Label>Photo of the tree <span className="font-normal text-faint">· tap a sample or upload yours</span></Label></legend>
        <div className="grid grid-cols-[repeat(3,minmax(0,1fr))_60px] gap-1.5">
          {LEAD_PHOTOS.map((p) => {
            const on = photo === p.key && !upload;
            return (
              <button key={p.key} type="button" aria-pressed={on} aria-label={`Attach sample photo: ${p.label}`} onClick={() => { setUpload(null); setPhoto(on ? null : p.key); }} className={cx("relative rounded-lg text-left transition", on ? "ring-2 ring-forest ring-offset-2" : "hover:opacity-90")}>
                <JobPhoto kind={p.key} shot="before" plain caption={p.label} captionClassName="!px-2 text-center" />
                {on && <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-forest text-white"><Check className="size-3" strokeWidth={3} /></span>}
              </button>
            );
          })}
          <label
            className={cx("relative flex cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border border-dashed text-[11px] font-medium text-muted transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-orange hover:bg-canvas hover:text-ink", upload ? "border-forest ring-2 ring-forest ring-offset-2" : "border-line-strong")}
            style={upload ? { backgroundImage: `url(${upload})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
            data-testid="lead-upload"
          >
            <input
              type="file"
              accept="image/*"
              aria-label="Upload your own photo of the tree"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                shrinkImage(file).then((url) => { setUpload(url); setPhoto(null); }).catch(() => setUpload(null));
              }}
            />
            {upload ? (
              <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-forest text-white"><Check className="size-3" strokeWidth={3} /></span>
            ) : (
              <><Camera className="size-4" strokeWidth={1.75} />Upload</>
            )}
          </label>
        </div>
      </fieldset>

      <div>
        <button type="submit" className={CTA}>Request My Quote</button>
        <p className={cx("mt-2 text-center text-xs", tried && missing ? "font-medium text-over" : "text-faint")} role={tried && missing ? "alert" : undefined}>
          {tried && missing ? "Add your name, phone and address so we can reach you." : "No spam. We only text about your trees."}
        </p>
      </div>
    </form>
  );
}

/** The form opened from Growth, over the office. */
export function LeadFormModal({ onClose }: { onClose: () => void }) {
  const { openEstimate } = useStore();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Photo lead form">
      <Scrim onClose={onClose} label="Close lead form" />
      <motion.div
        className="thin-scroll relative flex max-h-full w-[440px] max-w-full flex-col overflow-y-auto rounded-[10px] bg-white shadow-pop ring-1 ring-rail/[0.06]"
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, transition: { duration: 0.15 } }}
        transition={SPRING_SOFT}
      >
        <Brand right={<button type="button" onClick={onClose} aria-label="Close" className="-mr-1.5 grid size-8 shrink-0 place-items-center rounded-lg text-sage transition hover:bg-white/10 hover:text-white"><X className="size-4" /></button>} />
        <LeadForm office onDone={onClose} onEstimate={() => { onClose(); openEstimate(); }} />
      </motion.div>
    </div>
  );
}

/** The same form as a public page: `/lead`. */
export function LeadFormPage() {
  return (
    <div className="thin-scroll h-dvh overflow-y-auto bg-canvas">
      <div className="sticky top-0 z-10 border-b border-line bg-canvas">
        <div className="mx-auto flex h-12 max-w-[1100px] items-center px-4">
          <Link href="/" className="group inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-muted transition-colors hover:text-ink">
            <ArrowLeft className="size-3.5 transition-transform duration-150 group-hover:-translate-x-0.5" />Back to Office
          </Link>
        </div>
      </div>
      <main className="mx-auto w-full max-w-[440px] sm:px-4 sm:py-6">
        <div className="overflow-hidden bg-white sm:rounded-[10px] sm:border sm:border-line">
          <Brand />
          <LeadForm office />
        </div>
      </main>
    </div>
  );
}
