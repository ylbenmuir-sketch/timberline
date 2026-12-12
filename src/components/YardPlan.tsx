"use client";

import { PIN_ACTION, PIN_WOOD, type PinAction, type PinWood, type Property } from "@/lib/data";
import { cx } from "./ui";

// Architectural site plan: parcel line, building footprints, fence and gate, overhead power
// and canopy outlines, all drawn from the property record in its 800 × 520 pin space.

const W = 800;
const H = 520;
const INK = "#3A3D3A";
const FAINT = "#8A8A84";
const LABEL = { fontSize: 12.5, fontWeight: 600, letterSpacing: 1.1, fill: FAINT } as const;

export interface PlanPin {
  key: string | number;
  n: number;
  x: number;
  y: number;
  label: string;
  action: PinAction;
  /** The crew has finished this tree: the mark turns to a green tick. */
  done?: boolean;
}

/** A footprint in plan view: poché fill, hip-roof lines, a haloed label. */
function Footprint({ x, y, w, h, name, text }: { x: number; y: number; w: number; h: number; name: string; text: boolean }) {
  const d = Math.min(w, h) / 2;
  const wide = w >= h;
  const a = wide ? { x: x + d, y: y + d } : { x: x + d, y: y + d };
  const b = wide ? { x: x + w - d, y: y + d } : { x: x + d, y: y + h - d };
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#EAE6DA" stroke={INK} strokeWidth={1.75} />
      <g stroke={INK} strokeOpacity={0.22} strokeWidth={1}>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
        <line x1={x} y1={y} x2={a.x} y2={a.y} />
        <line x1={wide ? x : x + w} y1={wide ? y + h : y} x2={a.x} y2={a.y} />
        <line x1={x + w} y1={y + h} x2={b.x} y2={b.y} />
        <line x1={wide ? x + w : x} y1={wide ? y : y + h} x2={b.x} y2={b.y} />
      </g>
      {text && (
        <text x={x + w / 2} y={y + h / 2 + 4.5} textAnchor="middle" {...LABEL} fill={INK} stroke="#EAE6DA" strokeWidth={5} paintOrder="stroke">
          {name}
        </text>
      )}
    </g>
  );
}

function PinMark({ pin, r, selected }: { pin: PlanPin; r: number; selected?: boolean }) {
  const c = PIN_ACTION[pin.action].color;
  const keep = pin.action === "keep";
  if (pin.done)
    return (
      <>
        <circle r={r + 9} fill="#FFFFFF" fillOpacity={0.55} stroke="#27603F" strokeWidth={2.25} strokeOpacity={0.6} />
        <circle r={r} fill="#27603F" stroke="#27603F" strokeWidth={2} />
        <path d={`M${-r * 0.42} ${r * 0.04}l${r * 0.3} ${r * 0.3}l${r * 0.56} -${r * 0.62}`} fill="none" stroke="#FFFFFF" strokeWidth={r * 0.2} strokeLinecap="round" strokeLinejoin="round" />
      </>
    );
  return (
    <>
      {selected && <circle r={r + 16} fill="none" stroke="#101211" strokeWidth={1.5} />}
      <circle r={r + 9} fill="#FFFFFF" fillOpacity={0.55} stroke={c} strokeWidth={2.25} strokeOpacity={keep ? 1 : 0.6} strokeDasharray={keep ? "6 4.5" : undefined} />
      <circle r={r} fill={keep ? "#FFFFFF" : c} stroke={c} strokeWidth={2} />
      <text y={r * 0.36} textAnchor="middle" fontSize={r * 1.08} fontWeight={700} fill={keep ? c : "#FFFFFF"} style={{ fontVariantNumeric: "tabular-nums" }}>
        {pin.n}
      </text>
    </>
  );
}

interface Props {
  property: Property;
  pins: PlanPin[];
  selected?: string | number | null;
  onSelect?: (key: string | number) => void;
  /** Makes the plan a drop target: called with canvas coordinates. */
  onDrop?: (x: number, y: number) => void;
  /** Thumbnail mode: no lettering, larger pins. */
  compact?: boolean;
  label: string;
  className?: string;
}

export function YardPlan({ property: p, pins, selected, onSelect, onDrop, compact, label, className }: Props) {
  const text = !compact;
  const r = compact ? 24 : 15;
  const vertical = p.power.x1 === p.power.x2;
  const drop = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onDrop) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    const y = ((e.clientY - box.top) / box.height) * H;
    onDrop(Math.round(Math.min(W - 44, Math.max(44, x))), Math.round(Math.min(446, Math.max(40, y))));
  };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} onClick={drop} className={cx("block w-full select-none", onDrop && "cursor-crosshair", className)}>
      <defs>
        <pattern id="plan-grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0H0V40" fill="none" stroke="#101211" strokeOpacity="0.045" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="#F1EDE3" />

      {/* Street */}
      <rect y={476} width={W} height={44} fill="#E7E3D7" />
      <line x1={0} y1={498} x2={W} y2={498} stroke="#FFFFFF" strokeWidth={2} strokeDasharray="18 14" />
      {text && (
        <>
          <text x={24} y={514} {...LABEL} stroke="#E7E3D7" strokeWidth={5} paintOrder="stroke">{p.street.toUpperCase()}</text>
          <g stroke={FAINT} strokeWidth={1.25}>
            <line x1={700} y1={509} x2={776} y2={509} />
            <line x1={700} y1={505} x2={700} y2={513} />
            <line x1={776} y1={505} x2={776} y2={513} />
          </g>
          <text x={692} y={514} textAnchor="end" {...LABEL} stroke="#E7E3D7" strokeWidth={5} paintOrder="stroke">20 FT</text>
        </>
      )}

      {/* Parcel */}
      <rect x={14} y={8} width={772} height={462} fill="#FBFAF6" />
      <rect x={14} y={8} width={772} height={462} fill="url(#plan-grid)" />
      <rect x={14} y={8} width={772} height={462} fill="none" stroke="#B4B0A3" strokeWidth={1.5} strokeDasharray="16 5 3 5" />

      <polygon points={p.driveway} fill="#EFEBE0" stroke="#D8D6CC" strokeWidth={1.25} />

      {p.septic && (
        <>
          <ellipse cx={p.septic.x} cy={p.septic.y} rx={p.septic.rx} ry={p.septic.ry} fill="none" stroke={FAINT} strokeWidth={1.25} strokeDasharray="3 5" />
          {text && <text x={p.septic.x} y={p.septic.y + 4.5} textAnchor="middle" {...LABEL}>SEPTIC</text>}
        </>
      )}

      {/* Canopy outlines */}
      {p.canopies.map((c, i) => (
        <g key={i}>
          <circle cx={c.x} cy={c.y} r={c.r} fill="#1F4D35" fillOpacity={0.05} stroke="#1F4D35" strokeOpacity={0.42} strokeWidth={1.25} strokeDasharray="4 4" />
          <path d={`M${c.x - 4} ${c.y}H${c.x + 4}M${c.x} ${c.y - 4}V${c.y + 4}`} stroke="#1F4D35" strokeOpacity={0.5} strokeWidth={1.25} />
        </g>
      ))}

      {/* Fence and gate */}
      {p.fence.map((d) => (
        <g key={d} fill="none" stroke="#8A8A84">
          <path d={d} strokeWidth={1} />
          <path d={d} strokeWidth={4} strokeLinecap="round" strokeDasharray="0.1 15" />
        </g>
      ))}
      <line x1={p.gate.x - 17} y1={p.gate.y} x2={p.gate.x + 17} y2={p.gate.y} stroke="#FBFAF6" strokeWidth={5} />
      <path d={`M${p.gate.x - 17} ${p.gate.y}V${p.gate.y - 34}A34 34 0 0 1 ${p.gate.x + 17} ${p.gate.y}`} fill="none" stroke="#E07A2E" strokeWidth={1.5} />
      {text && <text x={p.gate.x + 6} y={p.gate.y + 19} textAnchor="middle" {...LABEL} fill="#B45309" stroke="#FBFAF6" strokeWidth={5} paintOrder="stroke">{p.gate.label}</text>}

      <Footprint {...p.house} name="HOUSE" text={text} />
      <Footprint {...p.garage} name="GARAGE" text={text} />

      {/* Overhead power */}
      <line x1={p.power.x1} y1={p.power.y1} x2={p.power.x2} y2={p.power.y2} stroke="#B91C1C" strokeOpacity={0.6} strokeWidth={1.75} strokeDasharray="10 7" />
      <circle cx={p.power.x1} cy={p.power.y1} r={3.5} fill="#B91C1C" fillOpacity={0.7} />
      <circle cx={p.power.x2} cy={p.power.y2} r={3.5} fill="#B91C1C" fillOpacity={0.7} />
      {text &&
        (vertical ? (
          <text
            textAnchor="middle"
            transform={`rotate(-90 ${p.power.x1 > W / 2 ? p.power.x1 + 19 : p.power.x1 - 9} 236)`}
            x={p.power.x1 > W / 2 ? p.power.x1 + 19 : p.power.x1 - 9}
            y={236}
            {...LABEL}
            fill="#B91C1C"
          >
            OH {p.power.label}
          </text>
        ) : (
          <text x={p.power.x2 - 14} y={p.power.y1 + 17} textAnchor="end" {...LABEL} fill="#B91C1C">OH {p.power.label}</text>
        ))}

      {/* Tree pins */}
      {pins.map((pin) => {
        const on = selected === pin.key;
        const name = `Pin ${pin.n}: ${pin.label}, ${PIN_ACTION[pin.action].label}${pin.done ? ", done" : ""}`;
        return onSelect ? (
          <g
            key={pin.key}
            transform={`translate(${pin.x} ${pin.y})`}
            role="button"
            tabIndex={0}
            aria-label={name}
            aria-pressed={on}
            className="cursor-pointer outline-none"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(pin.key);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(pin.key);
              }
            }}
          >
            <title>{name}</title>
            <PinMark pin={pin} r={r} selected={on} />
          </g>
        ) : (
          <g key={pin.key} transform={`translate(${pin.x} ${pin.y})`}>
            <PinMark pin={pin} r={r} />
          </g>
        );
      })}
    </svg>
  );
}

/** The numbered dot used beside a pin's name, matching its mark on the plan. */
export function PinBadge({ n, action, className }: { n: number; action: PinAction; className?: string }) {
  const c = PIN_ACTION[action].color;
  return (
    <span
      className={cx("num grid size-[18px] shrink-0 place-items-center rounded-full text-[10.5px] font-bold leading-none", className)}
      style={action === "keep" ? { color: c, border: `1.5px dashed ${c}`, background: "#fff" } : { background: c, color: "#fff" }}
    >
      {n}
    </span>
  );
}

/** `Remove · Haul all`, or `Do Not Touch` on its own. */
export function PinInstruction({ action, wood, className }: { action: PinAction; wood: PinWood; className?: string }) {
  return (
    <span className={cx("whitespace-nowrap", className)}>
      <span className="font-semibold" style={{ color: action === "remove" ? "#B45309" : PIN_ACTION[action].color }}>{PIN_ACTION[action].label}</span>
      {action !== "keep" && <span className="text-muted"> · {PIN_WOOD[wood]}</span>}
    </span>
  );
}
