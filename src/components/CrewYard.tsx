"use client";

import { motion } from "framer-motion";
import { X } from "lucide-react";
import type { Property, YardPin } from "@/lib/data";
import { EASE, cx } from "./ui";

// The work order's yard diagram: the property drawn plainly from its record (house, garage,
// driveway, fence and gate, the overhead line) with the estimator's numbered trees on top.
// Lime circles are work, the dashed red circle is the tree nobody touches.

const W = 800;
const H = 520;
const PINE = "#0C2B1E";
const RED = "#DC2626";

const powerLabel = (s: string) => (/service/i.test(s) ? "Overhead service" : "Overhead primary");

function Building({ x, y, w, h, name }: { x: number; y: number; w: number; h: number; name: string }) {
  const d = Math.min(w, h) / 2;
  const wide = w >= h;
  const a = { x: x + d, y: y + d };
  const b = wide ? { x: x + w - d, y: y + d } : { x: x + d, y: y + h - d };
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={3} fill="#DDE1DE" stroke="#9AA39D" strokeWidth={2} />
      <g stroke="#9AA39D" strokeWidth={1.5} strokeOpacity={0.8}>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
        <line x1={x} y1={y} x2={a.x} y2={a.y} />
        <line x1={wide ? x : x + w} y1={wide ? y + h : y} x2={a.x} y2={a.y} />
        <line x1={x + w} y1={y + h} x2={b.x} y2={b.y} />
        <line x1={wide ? x + w : x} y1={wide ? y : y + h} x2={b.x} y2={b.y} />
      </g>
      <text x={x + w / 2} y={y + h / 2 + 7} textAnchor="middle" fontSize={21} fontWeight={600} fill="#3F4A44" stroke="#DDE1DE" strokeWidth={7} paintOrder="stroke">{name}</text>
    </g>
  );
}

export interface YardMark extends YardPin {
  done?: boolean;
}

export function CrewYardMap({ property: p, pins, street, onToggle, label, className }: { property: Property; pins: YardMark[]; /** The job's own street, when the lot is drawn from a shared plan. */ street?: string; onToggle?: (n: number) => void; label: string; className?: string }) {
  const vertical = p.power.x1 === p.power.x2;
  const mid = { x: (p.power.x1 + p.power.x2) / 2, y: (p.power.y1 + p.power.y2) / 2 };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className={cx("block w-full select-none", className)} data-testid="yard-map">
      <defs>
        <pattern id="crew-yard-grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0H0V40" fill="none" stroke="#146C43" strokeOpacity="0.07" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="#E9F3EA" />
      <rect width={W} height={470} fill="url(#crew-yard-grid)" />

      {/* Street */}
      <rect y={470} width={W} height={50} fill="#D9DDDA" />
      <line x1={0} y1={495} x2={W} y2={495} stroke="#FFFFFF" strokeWidth={3} strokeDasharray="26 18" />
      <text x={W / 2} y={503} textAnchor="middle" fontSize={20} fontWeight={600} fill="#3F4A44" stroke="#D9DDDA" strokeWidth={9} paintOrder="stroke">{street ?? p.street}</text>

      {/* Trees that are just trees */}
      {p.canopies.map((c, i) => (
        <g key={i}>
          <circle cx={c.x} cy={c.y} r={c.r} fill="#146C43" fillOpacity={0.14} />
          <path d={`M${c.x - 7} ${c.y}H${c.x + 7}M${c.x} ${c.y - 7}V${c.y + 7}`} stroke="#146C43" strokeOpacity={0.55} strokeWidth={2} />
        </g>
      ))}

      <polygon points={p.driveway} fill="#D3D7D4" stroke="#BCC3BE" strokeWidth={1.5} />
      {p.septic && <ellipse cx={p.septic.x} cy={p.septic.y} rx={p.septic.rx} ry={p.septic.ry} fill="none" stroke="#86938C" strokeWidth={2} strokeDasharray="5 7" />}

      {/* Fence and gate */}
      {p.fence.map((d) => <path key={d} d={d} fill="none" stroke="#3F4A44" strokeWidth={2.5} strokeLinejoin="round" />)}
      <line x1={p.gate.x - 20} y1={p.gate.y} x2={p.gate.x + 20} y2={p.gate.y} stroke="#E9F3EA" strokeWidth={6} />
      <path d={`M${p.gate.x - 20} ${p.gate.y}V${p.gate.y - 40}A40 40 0 0 1 ${p.gate.x + 20} ${p.gate.y}`} fill="none" stroke="#E07A2E" strokeWidth={2.5} />
      <text x={p.gate.x + 8} y={p.gate.y + 30} textAnchor="middle" fontSize={20} fontWeight={600} fill="#B45309" stroke="#E9F3EA" strokeWidth={7} paintOrder="stroke">{p.gate.label.toLowerCase()}</text>

      <Building {...p.house} name="House" />
      <Building {...p.garage} name="Garage" />

      {/* Overhead line */}
      <line x1={p.power.x1} y1={p.power.y1} x2={p.power.x2} y2={p.power.y2} stroke={RED} strokeWidth={2.5} strokeDasharray="12 8" />
      <g transform={vertical ? `rotate(-90 ${mid.x} ${mid.y})` : undefined}>
        <rect x={mid.x - 96} y={mid.y - 15} width={192} height={30} rx={15} fill="#FFFFFF" />
        <text x={mid.x} y={mid.y + 7} textAnchor="middle" fontSize={20} fontWeight={600} fill="#B91C1C">{powerLabel(p.power.label)}</text>
      </g>

      {/* Numbered trees */}
      {pins.map((pin) => {
        const keep = pin.action === "keep";
        const mark = keep ? (
          <>
            <circle r={34} fill="#FFFFFF" fillOpacity={0.9} stroke={RED} strokeWidth={3.5} strokeDasharray="8 6" />
            <text y={10} textAnchor="middle" fontSize={30} fontWeight={700} fill={RED}>{pin.n}</text>
          </>
        ) : pin.done ? (
          <>
            <circle r={32} fill="#146C43" stroke="#FFFFFF" strokeWidth={4} />
            <path d="M-13 1l9 9 17-19" fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
          </>
        ) : (
          <>
            <circle r={32} fill="#A3E635" stroke={PINE} strokeWidth={3} />
            <text y={10} textAnchor="middle" fontSize={30} fontWeight={700} fill={PINE}>{pin.n}</text>
          </>
        );
        const at = `translate(${pin.x} ${Math.max(60, pin.y)})`;
        return onToggle && !keep ? (
          <g key={pin.n} transform={at} role="button" tabIndex={0} aria-label={`Tree ${pin.n}: ${pin.label}${pin.done ? ", done" : ""}`} aria-pressed={!!pin.done} className="cursor-pointer outline-none" data-map-pin={pin.n} onClick={() => onToggle(pin.n)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onToggle(pin.n); } }}>{mark}</g>
        ) : (
          <g key={pin.n} transform={at} data-map-pin={pin.n} data-keep={keep || undefined}>{mark}</g>
        );
      })}
    </svg>
  );
}

/** The yard diagram over the whole phone, with the tree list under it. */
export function YardZoom({ property, pins, street, title, onClose }: { property: Property; pins: YardMark[]; street?: string; title: string; onClose: () => void }) {
  return (
    <motion.div className="absolute inset-0 z-50 flex flex-col bg-white" role="dialog" aria-modal="true" aria-label="Yard map, full screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.2, ease: EASE }} data-testid="yard-zoom">
      <div className="flex shrink-0 items-center gap-3 px-4 pb-3 pt-[calc(12px+env(safe-area-inset-top))]">
        <p className="num min-w-0 flex-1 truncate text-[16px] font-semibold">{title}</p>
        <button type="button" onClick={onClose} aria-label="Close map" data-testid="yard-zoom-close" className="grid size-10 shrink-0 place-items-center rounded-full bg-warm hover:bg-pill"><X className="size-5" /></button>
      </div>
      <div className="no-scrollbar min-h-0 flex-1 overflow-auto">
        <CrewYardMap property={property} pins={pins} street={street} label={`Yard map, ${title}`} className="w-[190%] max-w-none sm:w-[160%]" />
      </div>
      <ul className="shrink-0 space-y-2 border-t border-line px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-4">
        {pins.map((p) => (
          <li key={p.n} className="num flex items-center gap-3 text-[15px] font-semibold">
            <span className={cx("grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-bold", p.action === "keep" ? "border-2 border-dashed border-[#DC2626] text-[#B91C1C]" : "bg-lime text-rail")}>{p.n}</span>
            <span className={cx("min-w-0 truncate", p.action === "keep" && "text-[#B91C1C]")}>{p.label}{p.action === "keep" && " · do not touch"}</span>
          </li>
        ))}
        <li className="pt-1 text-xs text-muted">Drag to look around the lot.</li>
      </ul>
    </motion.div>
  );
}
