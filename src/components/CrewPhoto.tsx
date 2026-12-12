"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { X, ZoomIn, ZoomOut } from "lucide-react";
import type { SitePhoto } from "@/lib/data";
import { EASE, cx } from "./ui";

// The estimator's yard photo as the crew sees it: the same numbered lime circles he dropped in
// the driveway, a legend that reads at arm's length, and a fullscreen view for checking the
// exact tree in bright sun.

/** A yard photo with its numbered tree circles. Marks are placed in percent of a 4:3 frame, as on /sales. */
export function CircledPhoto({ photo, className, big }: { photo: SitePhoto; className?: string; big?: boolean }) {
  return (
    <span role="img" aria-label={`Yard photo, ${photo.marks.length} ${photo.marks.length === 1 ? "spot" : "spots"} circled`} className={cx("relative block aspect-[4/3] overflow-hidden bg-pill bg-cover bg-center", className)} style={{ backgroundImage: `url(${photo.src})` }}>
      {photo.marks.map((k) => (
        <span key={k.n} data-testid="crew-photo-mark" className={cx("absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border-lime shadow-[0_0_0_1.5px_rgb(7_29_20/0.6),inset_0_0_0_1.5px_rgb(7_29_20/0.35)]", big ? "w-[16%] border-[3px]" : "w-11 border-[2.5px]")} style={{ left: `${k.x}%`, top: `${k.y}%` }}>
          <span className={cx("num absolute grid place-items-center rounded-full bg-lime font-bold text-rail shadow-[0_0_0_1.5px_rgb(7_29_20/0.6)]", big ? "-left-2 -top-2 size-7 text-[13px]" : "-left-2 -top-2 size-[22px] text-[12px]")}>{k.n}</span>
        </span>
      ))}
    </span>
  );
}

/** `1 · Leaning pine`, one row per circle. */
export function PhotoLegend({ photo, dark, className }: { photo: SitePhoto; dark?: boolean; className?: string }) {
  if (photo.marks.length === 0) return null;
  return (
    <ul className={cx("space-y-1.5", className)} data-testid="crew-photo-legend">
      {photo.marks.map((k) => (
        <li key={k.n} className={cx("num flex items-center gap-2.5 text-[15px] font-semibold leading-tight", dark ? "text-white" : "text-ink")}>
          <span className={cx("grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-bold", dark ? "bg-lime text-rail" : "bg-rail text-lime")}>{k.n}</span>
          <span className="min-w-0"><span className={dark ? "text-sage" : "text-faint"}>· </span>{k.label || `Tree ${k.n}`}</span>
        </li>
      ))}
    </ul>
  );
}

/** Fullscreen over the whole phone: tap the photo to punch in 2×, drag to pan. */
export function PhotoZoom({ photo, title, onClose }: { photo: SitePhoto; title: string; onClose: () => void }) {
  const [zoomed, setZoomed] = useState(false);
  return (
    <motion.div className="absolute inset-0 z-50 flex flex-col bg-rail-deep text-white" role="dialog" aria-modal="true" aria-label="Yard photo, full screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.2, ease: EASE }} data-testid="photo-zoom">
      <div className="flex shrink-0 items-center gap-3 px-4 pb-3 pt-[calc(12px+env(safe-area-inset-top))]">
        <p className="num min-w-0 flex-1 truncate text-[15px] font-semibold">{title}</p>
        <button type="button" onClick={() => setZoomed((z) => !z)} aria-pressed={zoomed} aria-label={zoomed ? "Zoom out" : "Zoom in"} data-testid="photo-zoom-toggle" className="grid size-12 shrink-0 place-items-center rounded-xl bg-white/10 hover:bg-white/15">{zoomed ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}</button>
        <button type="button" onClick={onClose} aria-label="Close photo" data-testid="photo-zoom-close" className="grid size-12 shrink-0 place-items-center rounded-xl bg-white/10 hover:bg-white/15"><X className="size-5" /></button>
      </div>
      <div className="no-scrollbar flex min-h-0 flex-1 overflow-auto" data-testid="photo-zoom-stage">
        <button type="button" onClick={() => setZoomed((z) => !z)} aria-label={zoomed ? "Zoom out" : "Zoom in"} className={cx("m-auto block shrink-0 transition-[width] duration-200", zoomed ? "w-[220%] cursor-zoom-out" : "w-full cursor-zoom-in")}>
          <CircledPhoto photo={photo} big className="w-full" />
        </button>
      </div>
      <div className="shrink-0 px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3.5">
        <PhotoLegend photo={photo} dark />
        <p className="mt-2.5 text-xs text-sage">Tap the photo to zoom. Drag to look around.</p>
      </div>
    </motion.div>
  );
}
