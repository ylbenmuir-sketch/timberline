"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, ChevronLeft, WifiOff, X } from "lucide-react";
import { COMPANY, CREWS, type CrewId } from "@/lib/data";
import { useStore } from "@/lib/store";
import { EASE, cx } from "./ui";

// The crew phone's shared kit: the two top bars, the bottom sheet, and the handful of button
// shapes every screen uses. Daylight palette: white hairline cards on a near-white canvas,
// deep pine for the action that matters, lime for the one thing that is live.

export const C_CARD = "rounded-2xl border border-line bg-white";
const BTN = "flex h-14 items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-4 text-[16px] font-semibold leading-none transition duration-150 active:scale-[0.985]";
export const C_PINE = cx(BTN, "bg-rail text-white hover:bg-pine disabled:bg-pill disabled:text-faint disabled:active:scale-100");
export const C_LIME = cx(BTN, "bg-lime text-rail hover:bg-[#B2EC52]");
export const C_GHOST = cx(BTN, "border border-line-strong bg-white text-ink hover:bg-canvas disabled:text-faint disabled:active:scale-100");
export const ICON_BTN = "grid size-10 shrink-0 place-items-center rounded-full bg-warm text-ink transition-colors hover:bg-pill";
export const C_INPUT = "h-12 w-full rounded-xl bg-white px-3.5 text-[16px] text-ink ring-1 ring-inset ring-line-strong placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-forest";

export const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
export const mapsUrl = (address: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${address}, ${COMPANY.town}`)}`;
export const nowClock = () => new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/** The phone frame. Sheets, menus and fullscreen viewers portal here so they cover the tab bar too. */
export const CrewFrame = createContext<HTMLElement | null>(null);

/** Render over the whole phone, with exit animations. Give each child a `key`. */
export function InFrame({ children }: { children: ReactNode }) {
  const frame = useContext(CrewFrame);
  return frame ? createPortal(<AnimatePresence>{children}</AnimatePresence>, frame) : null;
}

export function PineMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 28" className={className} aria-hidden fill="currentColor">
      <path d="M12 0.8 6.6 8.6h2.7L4.4 15.4h3.2L2 23h8.2v4.2h3.6V23H22l-5.6-7.6h3.2l-4.9-6.8h2.7Z" />
    </svg>
  );
}

/** White top bar on Today and Equipment. The logo is the discreet way back to the office. */
export function TopBar({ crew, setCrew }: { crew: CrewId; setCrew: (c: CrewId) => void }) {
  const { crewOnline, setCrewOnline, toast } = useStore();
  const [menu, setMenu] = useState(false);
  const initials = CREWS[crew].foreman.split(" ").map((w) => w[0]).join("");

  const signal = () => {
    setMenu(false);
    const on = !crewOnline;
    const n = setCrewOnline(on);
    if (on) toast(n ? `Synced ${n} field ${n === 1 ? "update" : "updates"} to office` : "Back online · nothing waiting to sync");
    else toast("No signal · updates save on this phone", "info");
  };

  return (
    <header className="relative z-20 flex shrink-0 items-center justify-between gap-3 bg-white px-5 pb-2.5 pt-[calc(10px+env(safe-area-inset-top))]" data-testid="crew-header">
      <Link href="/" aria-label="ArborFleet · switch to the office view" data-testid="crew-logo" className="flex items-center gap-2 rounded-lg">
        <PineMark className="h-7 w-6 text-rail" />
        <span className="text-[21px] font-bold tracking-tight text-rail">ArborFleet</span>
      </Link>
      <div className="flex items-center gap-2">
        <button type="button" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)} data-testid="crew-pill" className="flex h-9 items-center gap-1 rounded-full pl-3 pr-2 text-[14px] font-semibold text-ink transition-colors hover:bg-warm">
          Crew {crew}
          <ChevronDown className={cx("size-4 transition-transform duration-150", menu && "rotate-180")} />
        </button>
        <span className="relative grid size-9 shrink-0 place-items-center rounded-full bg-rail text-[12px] font-bold text-lime" role="img" aria-label={`${CREWS[crew].foreman}, ${crewOnline ? "online" : "offline"}`} data-testid="crew-avatar">
          {initials}
          <span className={cx("absolute -bottom-0.5 -right-0.5 size-3 rounded-full ring-2 ring-white", crewOnline ? "bg-[#22C55E]" : "bg-gold")} />
        </span>
      </div>
      {menu && (
        <>
          <button type="button" aria-label="Close menu" className="fixed inset-0 z-10 cursor-default" onClick={() => setMenu(false)} />
          <div role="menu" className="absolute right-4 top-full z-20 w-60 overflow-hidden rounded-2xl border border-line bg-white py-1.5 shadow-pop" data-testid="crew-menu">
            {(["A", "B"] as CrewId[]).map((c) => (
              <button key={c} type="button" role="menuitemradio" aria-checked={c === crew} data-crew={c} onClick={() => { setMenu(false); setCrew(c); }} className="flex h-12 w-full items-center gap-3 px-4 text-left text-[15px] hover:bg-canvas">
                <span className="min-w-0 flex-1 truncate"><span className="font-semibold">Crew {c}</span><span className="text-muted"> · {CREWS[c].foreman}</span></span>
                {c === crew && <Check className="size-4 shrink-0 text-forest" strokeWidth={3} />}
              </button>
            ))}
            <div className="my-1.5 border-t border-line" />
            <button type="button" role="menuitemcheckbox" aria-checked={!crewOnline} onClick={signal} data-testid="signal-toggle" className="flex h-12 w-full items-center gap-3 px-4 text-left text-[15px] hover:bg-canvas">
              <WifiOff className="size-4 shrink-0 text-muted" />
              <span className="min-w-0 flex-1">{crewOnline ? "Simulate no signal" : "Reconnect and sync"}</span>
            </button>
          </div>
        </>
      )}
    </header>
  );
}

/** Top bar on the job screens: back, who and which work order, and one trailing action. */
export function JobBar({ title, sub, onBack, right }: { title: string; sub?: string; onBack: () => void; right?: ReactNode }) {
  return (
    <header className="relative z-20 flex shrink-0 items-center gap-3 bg-white px-4 pb-2 pt-[calc(10px+env(safe-area-inset-top))]" data-testid="job-bar">
      <button type="button" onClick={onBack} aria-label="Back" data-testid="crew-back" className={ICON_BTN}><ChevronLeft className="size-5" /></button>
      <div className="min-w-0 flex-1 text-center leading-tight">
        <p className="truncate text-[17px] font-semibold tracking-tight">{title}</p>
        {sub && <p className="num mt-0.5 truncate text-[12px] text-muted">{sub}</p>}
      </div>
      {right ?? <span className="size-10 shrink-0" />}
    </header>
  );
}

/** A bottom sheet over the whole phone. Use inside <InFrame> with a `key`. */
export function Sheet({ title, sub, onClose, children, testid }: { title: string; sub?: ReactNode; onClose: () => void; children: ReactNode; testid?: string }) {
  return (
    <div className="absolute inset-0 z-40 flex items-end" role="dialog" aria-modal="true" aria-label={title}>
      <motion.button type="button" aria-label="Cancel" className="absolute inset-0 cursor-default bg-rail-deep/45" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
      <motion.div className="thin-scroll relative max-h-[92%] w-full overflow-y-auto rounded-t-3xl bg-white px-5 pb-[calc(20px+env(safe-area-inset-bottom))] pt-2.5" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%", transition: { duration: 0.18 } }} transition={{ duration: 0.26, ease: EASE }} data-testid={testid}>
        <span className="mx-auto block h-1 w-9 rounded-full bg-line-strong" />
        <div className="mt-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[20px] font-bold tracking-tight">{title}</h2>
            {sub && <p className="num mt-0.5 text-[13px] text-muted">{sub}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className={cx(ICON_BTN, "-mr-1")}><X className="size-5" /></button>
        </div>
        {children}
      </motion.div>
    </div>
  );
}

/** A small anchored menu under a top-bar button. */
export function Menu({ onClose, children, testid }: { onClose: () => void; children: ReactNode; testid?: string }) {
  return (
    <>
      <button type="button" aria-label="Close menu" className="fixed inset-0 z-10 cursor-default" onClick={onClose} />
      <div role="menu" className="absolute right-4 top-full z-20 w-60 overflow-hidden rounded-2xl border border-line bg-white py-1.5 shadow-pop" data-testid={testid}>{children}</div>
    </>
  );
}
export const MENU_ITEM = "flex h-12 w-full items-center gap-3 px-4 text-left text-[15px] font-medium text-ink hover:bg-canvas disabled:text-faint";
