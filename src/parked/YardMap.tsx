"use client";

import { useId, useRef } from "react";
import type { Pin, Property } from "@/lib/data";
import { cx } from "@/components/ui";

// Aerial-style site map. Everything is drawn procedurally (noise-textured turf,
// displaced tree crowns, hip roofs with cast shadows) so it needs no imagery
// service, works offline in the truck, and keeps the same 800 × 520 pin space.

const W = 800;
const H = 520;
const SUN = { dx: 7, dy: 9 }; // shadows fall to the south-east

type TagTone = "ink" | "amber" | "red" | "glass";

function Tag({ x, y, text, tone = "ink" }: { x: number; y: number; text: string; tone?: TagTone }) {
  const w = text.length * 6.05 + 14;
  const s = {
    ink: { fill: "#091A10", stroke: "#244331", color: "#FFFFFF" },
    amber: { fill: "#F5A524", stroke: "#B97A0E", color: "#1B1403" },
    red: { fill: "#C0291C", stroke: "#7F170E", color: "#FFFFFF" },
    glass: { fill: "#091A10", stroke: "#FFFFFF", color: "#E7EDE8" },
  }[tone];
  return (
    <g transform={`translate(${x - w / 2}, ${y - 8.5})`} pointerEvents="none">
      <rect width={w} height={17} rx={3.5} fill={s.fill} fillOpacity={tone === "glass" ? 0.62 : 1} stroke={s.stroke} strokeOpacity={tone === "glass" ? 0.22 : 1} strokeWidth={0.75} />
      <text x={w / 2} y={12} textAnchor="middle" fontSize={9.5} fontWeight={700} letterSpacing={0.55} fill={s.color}>
        {text}
      </text>
    </g>
  );
}

/** A tree crown seen from above: clumped lobes, lit from the north-west. */
function Crown({ r, uid, kind = "leaf", opacity = 1 }: { r: number; uid: string; kind?: "leaf" | "dead" | "pine"; opacity?: number }) {
  const lobes = [
    [0, 0, 0.78],
    [-0.42, -0.3, 0.56],
    [0.4, -0.34, 0.5],
    [0.46, 0.28, 0.54],
    [-0.36, 0.42, 0.52],
    [0.04, -0.58, 0.4],
  ] as const;
  return (
    <g opacity={opacity}>
      <ellipse cx={SUN.dx + r * 0.1} cy={SUN.dy + r * 0.12} rx={r * 1.02} ry={r * 0.98} fill="#020805" opacity={kind === "dead" ? 0.3 : 0.5} filter={`url(#blur-${uid})`} />
      {kind === "dead" ? (
        <g filter={`url(#crown-${uid})`}>
          <circle r={r * 0.9} fill={`url(#dead-${uid})`} opacity="0.55" />
          <g stroke="#B9AF9B" strokeLinecap="round" opacity="0.9">
            {[20, 75, 130, 170, 215, 262, 310, 345].map((a, i) => {
              const rad = (a * Math.PI) / 180;
              const len = r * (0.62 + (i % 3) * 0.14);
              return <line key={a} x1="0" y1="0" x2={Math.cos(rad) * len} y2={Math.sin(rad) * len} strokeWidth={i % 2 ? 1.4 : 2.2} />;
            })}
          </g>
          <circle r="3.4" fill="#6F6655" />
        </g>
      ) : (
        <g filter={`url(#crown-${uid})`}>
          {lobes.map(([lx, ly, lr], i) => (
            <circle key={i} cx={lx * r} cy={ly * r} r={lr * r} fill={`url(#${kind}-${uid})`} />
          ))}
        </g>
      )}
    </g>
  );
}

interface Props {
  property: Property;
  pins: Pin[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  onMove?: (id: string, x: number, y: number) => void;
  addMode?: boolean;
  onAdd?: (x: number, y: number) => void;
  className?: string;
}

export function YardMap({ property: p, pins, selectedId, onSelect, onMove, addMode, onAdd, className }: Props) {
  const uid = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; moved: boolean } | null>(null);

  const toSvg = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return { x: 0, y: 0 };
    const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return { x: Math.min(W - 24, Math.max(24, pt.x)), y: Math.min(H - 70, Math.max(24, pt.y)) };
  };

  const vertical = p.power.x1 === p.power.x2;
  const poles = [0.1, 0.5, 0.9].map((t) => ({
    x: p.power.x1 + (p.power.x2 - p.power.x1) * t,
    y: p.power.y1 + (p.power.y2 - p.power.y1) * t,
  }));

  const { house: h, garage: g } = p;
  const hip = Math.min(h.w, h.h) / 2;
  const ridgeY = h.y + h.h / 2;
  const rx1 = h.x + hip * 0.92;
  const rx2 = h.x + h.w - hip * 0.92;
  const gRidge = g.x + g.w / 2;

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      className={cx("block w-full select-none rounded-md bg-[#1C2A1E]", addMode && "cursor-crosshair", className)}
      role="img"
      aria-label={`Aerial site map of the property on ${p.street} with ${pins.length} tree pins`}
      onClick={(e) => {
        if (!addMode || !onAdd) return;
        const pt = toSvg(e.clientX, e.clientY);
        onAdd(pt.x, pt.y);
      }}
      onPointerMove={(e) => {
        if (!drag.current || !onMove) return;
        drag.current.moved = true;
        const pt = toSvg(e.clientX, e.clientY);
        onMove(drag.current.id, pt.x, pt.y);
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <defs>
        {/* Turf: broad mottling plus fine grain, the way mown grass reads from 400ft */}
        <filter id={`turf-${uid}`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.009 0.014" numOctaves="4" seed="7" result="big" />
          <feColorMatrix in="big" type="matrix" values="0.16 0 0 0 0.09  0.22 0 0 0 0.15  0.10 0 0 0 0.08  0 0 0 0 1" result="base" />
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3" result="fine" />
          <feColorMatrix in="fine" type="matrix" values="0 0 0 0 0  0 0 0 0 0.02  0 0 0 0 0  0 0 0 1.1 -0.42" result="grain" />
          <feComposite in="grain" in2="base" operator="over" />
        </filter>
        {/* Hard surfaces: light speckle so concrete and asphalt are not flat fills */}
        <filter id={`grit-${uid}`} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="9" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.75 -0.3" result="a" />
          <feComposite in="a" in2="SourceGraphic" operator="in" result="speck" />
          <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="speck" /></feMerge>
        </filter>
        {/* Crowns: displace the lobes into ragged edges, then speckle with leaf shadow */}
        <filter id={`crown-${uid}`} x="-35%" y="-35%" width="170%" height="170%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="3" seed="11" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="17" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="0.13" numOctaves="4" seed="5" result="bump" />
          <feDiffuseLighting in="bump" surfaceScale="7" diffuseConstant="1.2" lightingColor="#FFF8E0" result="lit">
            <feDistantLight azimuth="225" elevation="48" />
          </feDiffuseLighting>
          <feComposite in="lit" in2="d" operator="in" result="litIn" />
          <feBlend in="litIn" in2="d" mode="multiply" />
        </filter>
        <filter id={`blur-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <filter id={`blurS-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <filter id={`pin-${uid}`} x="-60%" y="-60%" width="220%" height="220%">
          <feDropShadow dx="0" dy="2" stdDeviation="2.2" floodColor="#000" floodOpacity="0.55" />
        </filter>
        <radialGradient id={`leaf-${uid}`} cx="34%" cy="30%" r="78%">
          <stop offset="0%" stopColor="#8DB464" />
          <stop offset="45%" stopColor="#567F45" />
          <stop offset="100%" stopColor="#213F27" />
        </radialGradient>
        <radialGradient id={`pine-${uid}`} cx="34%" cy="30%" r="78%">
          <stop offset="0%" stopColor="#6E9C78" />
          <stop offset="45%" stopColor="#3D6A52" />
          <stop offset="100%" stopColor="#17382B" />
        </radialGradient>
        <radialGradient id={`dead-${uid}`}>
          <stop offset="0%" stopColor="#8F8672" />
          <stop offset="100%" stopColor="#5B5446" stopOpacity="0.2" />
        </radialGradient>
        <radialGradient id={`vig-${uid}`} cx="50%" cy="46%" r="72%">
          <stop offset="55%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.42" />
        </radialGradient>
        <linearGradient id={`roofN-${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7C7972" /><stop offset="1" stopColor="#6B6862" /></linearGradient>
        <linearGradient id={`roofS-${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4B4945" /><stop offset="1" stopColor="#3E3C39" /></linearGradient>
        <clipPath id={`frame-${uid}`}><rect width={W} height={H} rx="6" /></clipPath>
      </defs>

      <g clipPath={`url(#frame-${uid})`}>
        {/* Turf */}
        <rect width={W} height={H} filter={`url(#turf-${uid})`} />
        {/* Mow stripes, barely there */}
        <g opacity="0.035" stroke="#DFF0C8" strokeWidth="13">
          {Array.from({ length: 16 }).map((_, i) => (
            <line key={i} x1={-120 + i * 62} y1="470" x2={40 + i * 62} y2="0" />
          ))}
        </g>

        {/* Street */}
        <g filter={`url(#grit-${uid})`}>
          <rect x="0" y="470" width={W} height="50" fill="#2C2F2E" />
        </g>
        <rect x="0" y="468" width={W} height="3.5" fill="#8E8C84" opacity="0.85" />
        <line x1="0" y1="496" x2={W} y2="496" stroke="#D9B84A" strokeWidth="1.6" strokeDasharray="20 16" opacity="0.55" />

        {/* Driveway */}
        <g filter={`url(#grit-${uid})`}>
          <polygon points={p.driveway} fill="#8D8A82" />
        </g>
        <polygon points={p.driveway} fill="none" stroke="#5E5C56" strokeWidth="1" opacity="0.7" />

        {/* Parcel boundary, the thin survey line you get on county GIS */}
        <g fill="none" pointerEvents="none">
          <rect x="14" y="12" width={W - 28} height="456" stroke="#F3E7B0" strokeWidth="1.2" strokeOpacity="0.75" strokeDasharray="14 5 2 5" />
          {[[14, 12], [W - 14, 12], [14, 468], [W - 14, 468]].map(([cx0, cy0]) => (
            <circle key={`${cx0}-${cy0}`} cx={cx0} cy={cy0} r="2.6" fill="#F3E7B0" />
          ))}
        </g>

        {/* Septic field */}
        {p.septic && (
          <g>
            <ellipse cx={p.septic.x} cy={p.septic.y} rx={p.septic.rx} ry={p.septic.ry} fill="#F5A524" fillOpacity="0.1" stroke="#F5A524" strokeWidth="1.6" strokeDasharray="6 4" />
            <Tag x={p.septic.x} y={p.septic.y} text="SEPTIC FIELD" tone="amber" />
          </g>
        )}

        {/* Fence: thin rail line with its shadow */}
        {p.fence.map((d, i) => (
          <g key={i} fill="none">
            <path d={d} stroke="#020805" strokeWidth="3" opacity="0.45" transform="translate(2.5,3)" />
            <path d={d} stroke="#B49A78" strokeWidth="1.8" />
            <path d={d} stroke="#E3D2B4" strokeWidth="3.2" strokeDasharray="1.5 16" strokeLinecap="round" opacity="0.9" />
          </g>
        ))}

        {/* Garage: gable roof */}
        <g>
          <rect x={g.x + SUN.dx} y={g.y + SUN.dy} width={g.w} height={g.h} fill="#020805" opacity="0.5" filter={`url(#blurS-${uid})`} />
          <g filter={`url(#grit-${uid})`}>
            <rect x={g.x} y={g.y} width={g.w / 2} height={g.h} fill="#77746D" />
            <rect x={gRidge} y={g.y} width={g.w / 2} height={g.h} fill="#4A4844" />
          </g>
          <line x1={gRidge} y1={g.y} x2={gRidge} y2={g.y + g.h} stroke="#A9A69E" strokeWidth="1" opacity="0.8" />
          <rect x={g.x} y={g.y} width={g.w} height={g.h} fill="none" stroke="#2A2927" strokeWidth="1" />
        </g>

        {/* House: hip roof, four facets */}
        <g>
          <rect x={h.x + SUN.dx} y={h.y + SUN.dy} width={h.w} height={h.h} fill="#020805" opacity="0.55" filter={`url(#blurS-${uid})`} />
          <g filter={`url(#grit-${uid})`}>
            <polygon points={`${h.x},${h.y} ${h.x + h.w},${h.y} ${rx2},${ridgeY} ${rx1},${ridgeY}`} fill={`url(#roofN-${uid})`} />
            <polygon points={`${h.x},${h.y + h.h} ${h.x + h.w},${h.y + h.h} ${rx2},${ridgeY} ${rx1},${ridgeY}`} fill={`url(#roofS-${uid})`} />
            <polygon points={`${h.x},${h.y} ${rx1},${ridgeY} ${h.x},${h.y + h.h}`} fill="#868279" />
            <polygon points={`${h.x + h.w},${h.y} ${rx2},${ridgeY} ${h.x + h.w},${h.y + h.h}`} fill="#3A3835" />
          </g>
          <g stroke="#A9A69E" strokeWidth="1" opacity="0.75" fill="none">
            <line x1={rx1} y1={ridgeY} x2={rx2} y2={ridgeY} />
            <line x1={h.x} y1={h.y} x2={rx1} y2={ridgeY} />
            <line x1={h.x} y1={h.y + h.h} x2={rx1} y2={ridgeY} />
            <line x1={h.x + h.w} y1={h.y} x2={rx2} y2={ridgeY} />
            <line x1={h.x + h.w} y1={h.y + h.h} x2={rx2} y2={ridgeY} />
          </g>
          <rect x={h.x} y={h.y} width={h.w} height={h.h} fill="none" stroke="#2A2927" strokeWidth="1" />
          {/* chimney + vents */}
          <rect x={h.x + h.w * 0.7 + 4} y={h.y + h.h * 0.2 + 5} width="12" height="10" fill="#020805" opacity="0.5" />
          <rect x={h.x + h.w * 0.7} y={h.y + h.h * 0.2} width="12" height="10" fill="#8A5F4A" stroke="#3B2A22" strokeWidth="0.8" />
          <circle cx={h.x + h.w * 0.3} cy={h.y + h.h * 0.72} r="2.2" fill="#B9B6AE" />
          <circle cx={h.x + h.w * 0.42} cy={h.y + h.h * 0.3} r="1.8" fill="#B9B6AE" />
        </g>

        {/* Neighbouring canopy */}
        {p.canopies.map((c, i) => (
          <g key={i} transform={`translate(${c.x}, ${c.y})`} pointerEvents="none">
            <Crown r={c.r * 1.3} uid={uid} kind={i % 3 === 2 ? "pine" : "leaf"} opacity={0.96} />
          </g>
        ))}

        {/* Drop zone */}
        <g pointerEvents="none">
          <rect x={p.drop.x - 34} y={p.drop.y - 22} width="68" height="44" rx="3" fill="#FFFFFF" fillOpacity="0.08" stroke="#FFFFFF" strokeWidth="1.3" strokeDasharray="5 4" />
          <Tag x={p.drop.x} y={p.drop.y} text="DROP ZONE" tone="glass" />
        </g>

        {/* Gate */}
        <g>
          <line x1={p.gate.x - 16} y1={p.gate.y} x2={p.gate.x + 16} y2={p.gate.y} stroke="#E07A2E" strokeWidth="4" strokeLinecap="round" />
          <circle cx={p.gate.x - 16} cy={p.gate.y} r="3" fill="#FFFFFF" stroke="#091A10" strokeWidth="1" />
          <circle cx={p.gate.x + 16} cy={p.gate.y} r="3" fill="#FFFFFF" stroke="#091A10" strokeWidth="1" />
          <Tag x={p.gate.x} y={p.gate.y + 19} text={p.gate.label} tone="amber" />
        </g>

        {/* Tree pins: crown first, marker on top */}
        {pins.map((pin) => {
          const sel = pin.id === selectedId;
          const kind = pin.kind === "ash" ? "dead" : pin.kind === "pine" ? "pine" : "leaf";
          const r = pin.kind === "ash" ? 30 : pin.kind === "limb" ? 34 : 46;
          return (
            <g
              key={pin.id}
              transform={`translate(${pin.x}, ${pin.y})`}
              className={cx("outline-none", onMove ? "cursor-grab active:cursor-grabbing" : onSelect && "cursor-pointer")}
              style={onMove ? { touchAction: "none" } : undefined}
              role="button"
              tabIndex={0}
              aria-label={`Pin ${pin.n}: ${pin.title}`}
              aria-pressed={sel}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect?.(pin.id);
                }
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelect?.(pin.id);
              }}
              onPointerDown={(e) => {
                if (!onMove || addMode) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { id: pin.id, moved: false };
                onSelect?.(pin.id);
              }}
            >
              <circle r={r + 8} fill="transparent" />
              <Crown r={r} uid={uid} kind={kind} />
              {sel && <circle r={r + 5} fill="none" stroke="#E07A2E" strokeWidth="1.6" strokeDasharray="5 4" opacity="0.95" />}
              {sel && <circle r="15" fill="none" stroke="#E07A2E" strokeWidth="2.5" className="animate-halo" />}
              <g filter={`url(#pin-${uid})`}>
                <circle r={sel ? 15 : 12.5} fill={sel ? "#E07A2E" : "#0E2418"} stroke="#FFFFFF" strokeWidth={sel ? 2.4 : 1.8} />
              </g>
              <text y={sel ? 5 : 4.2} textAnchor="middle" fontSize={sel ? 14 : 12} fontWeight="700" fill="#FFFFFF" pointerEvents="none">
                {pin.n}
              </text>
              {sel && (
                <g transform={`translate(0, ${pin.y < 60 ? 30 : -28})`}>
                  <Tag x={0} y={0} text={pin.title.toUpperCase()} />
                </g>
              )}
            </g>
          );
        })}

        {/* Power line */}
        <g pointerEvents="none">
          <line x1={p.power.x1} y1={p.power.y1} x2={p.power.x2} y2={p.power.y2} stroke="#FF5A4A" strokeWidth="1.8" strokeDasharray="9 5" />
          {poles.map((pl, i) => (
            <g key={i}>
              <circle cx={pl.x} cy={pl.y} r="5" fill="#091A10" stroke="#FF5A4A" strokeWidth="1.4" />
              <circle cx={pl.x} cy={pl.y} r="1.6" fill="#FF5A4A" />
            </g>
          ))}
          <g transform={vertical ? `translate(${p.power.x1 < 400 ? p.power.x1 + 15 : p.power.x1 - 15}, ${(p.power.y1 + p.power.y2) / 2 - 60}) rotate(${p.power.x1 < 400 ? 90 : -90})` : `translate(${(p.power.x1 + p.power.x2) / 2 + 150}, ${p.power.y1 + 15})`}>
            <Tag x={0} y={0} text={`⚡ ${p.power.label}`} tone="red" />
          </g>
        </g>

        <rect width={W} height={H} fill={`url(#vig-${uid})`} pointerEvents="none" />

        {/* Map furniture */}
        <g pointerEvents="none">
          <text x="24" y="500" fontSize="9.5" fontWeight="700" letterSpacing="1.3" fill="#FFFFFF" opacity="0.8">
            {p.street.toUpperCase()}
          </text>
          {/* compass */}
          <g transform="translate(36, 38)">
            <circle r="15" fill="#091A10" fillOpacity="0.72" stroke="#FFFFFF" strokeOpacity="0.25" />
            <path d="M0,-10 L4,3 L0,0.5 L-4,3 Z" fill="#E07A2E" />
            <path d="M0,10 L3,2 L0,3.5 L-3,2 Z" fill="#FFFFFF" opacity="0.55" />
            <text y="-17.5" textAnchor="middle" fontSize="8" fontWeight="700" fill="#FFFFFF">N</text>
          </g>
          {/* scale bar */}
          <g transform={`translate(${W - 150}, 492)`}>
            <rect x="-8" y="-12" width="142" height="30" rx="3.5" fill="#091A10" fillOpacity="0.72" />
            <rect x="0" y="2" width="40" height="4" fill="#FFFFFF" />
            <rect x="40" y="2" width="40" height="4" fill="#091A10" stroke="#FFFFFF" strokeWidth="0.8" />
            <g fontSize="7.5" fontWeight="700" fill="#FFFFFF">
              <text x="0" y="-2" textAnchor="middle">0</text>
              <text x="40" y="-2" textAnchor="middle">25</text>
              <text x="80" y="-2" textAnchor="middle">50 ft</text>
              <text x="0" y="14.5" opacity="0.6" fontWeight="500">35.7565°N 83.9705°W</text>
            </g>
          </g>
        </g>

        {addMode && (
          <g pointerEvents="none">
            <rect x="0" y="0" width={W} height={H} fill="#E07A2E" opacity="0.07" />
            <rect x="3" y="3" width={W - 6} height={H - 6} rx="5" fill="none" stroke="#E07A2E" strokeWidth="2" strokeDasharray="8 6" />
            <Tag x={W / 2} y={24} text="CLICK ANYWHERE IN THE YARD TO DROP A PIN" />
          </g>
        )}
      </g>
    </svg>
  );
}
