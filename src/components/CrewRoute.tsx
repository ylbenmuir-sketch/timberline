"use client";

import { useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Layers, LocateFixed, Navigation } from "lucide-react";
import { crewRoute, fmtH, sentence } from "@/lib/crew";
import { lastName, type CrewId, type Job } from "@/lib/data";
import { useStore } from "@/lib/store";
import { C_PINE, mapsUrl } from "./CrewUI";
import { cx } from "./ui";

// Today's route: a drawn street map of the Maryville side of the county with the stops in the
// order they run, over a sheet that lists them. Drag the map to look around.

const W = 390;
const H = 430;
/** Where each stop sits on the drawn map, in route order. */
const SPOT: [number, number][] = [[118, 104], [236, 318], [84, 344], [296, 150], [200, 52]];
/** The first leg follows the drawn streets; later legs cut straight across. */
const LEG_1 = "M118 104 L108 196 Q104 222 130 214 L176 200 Q214 206 256 220 Q282 230 274 262 L266 296 Q262 318 236 318";
const PAN = 44;

const ROADS = [
  "M-20 140 Q120 150 200 120 T420 60",
  "M150 -20 Q120 80 108 196 T60 450",
  "M-20 250 Q90 240 176 200 Q260 210 420 290",
  "M250 -20 Q262 120 256 220 T262 450",
  "M-20 400 Q140 330 290 318 T420 372",
  "M330 -20 Q340 180 420 220",
  "M176 200 Q190 300 150 450",
  "M-20 60 Q60 70 150 30",
];
const LANES = ["M40 -20 L60 130", "M200 120 L214 204", "M300 60 L292 250", "M-20 320 L100 300", "M190 330 L200 450", "M340 300 L330 450", "M60 200 L20 250", "M214 52 L330 30"];

function RouteMap({ route, labels, onStop }: { route: Job[]; labels: boolean; onStop: (id: string) => void }) {
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  // Outlives the drag, so the click that ends a pan does not open a stop.
  const moved = useRef(false);
  const clamp = (n: number) => Math.max(-PAN, Math.min(PAN, n));
  const stops = route.slice(0, SPOT.length);
  const line = stops.length > 1 ? LEG_1 + stops.slice(2).map((_, i) => ` L${SPOT[i + 2][0]} ${SPOT[i + 2][1]}`).join("") : "";

  return (
    <div
      className="absolute inset-0 cursor-grab touch-none overflow-hidden bg-[#EEF1EE] active:cursor-grabbing"
      data-testid="route-map"
      onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }; moved.current = false; }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 4) moved.current = true;
        setPan({ x: clamp(d.px + e.clientX - d.x), y: clamp(d.py + e.clientY - d.y) });
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerLeave={() => { drag.current = null; }}
    >
      <div className="absolute" style={{ inset: -PAN, transform: `translate(${pan.x}px, ${pan.y}px)` }} data-testid="route-map-layer" data-pan={`${pan.x},${pan.y}`}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full select-none" role="img" aria-label={`Route map: ${stops.map((j, i) => `stop ${i + 1}, ${j.customer.name}`).join("; ")}`}>
          <rect width={W} height={H} fill="#EEF1EE" />
          {/* Park and creek */}
          <path d="M-20 290 L70 280 L86 360 L-20 380Z" fill="#DCEBDD" />
          <path d="M300 -20 L420 -20 L420 40 L340 30Z" fill="#DCEBDD" />
          <path d="M330 450 Q300 380 322 330 T350 230 T420 180" fill="none" stroke="#CFE3EE" strokeWidth={9} strokeLinecap="round" />
          {/* Streets */}
          <g fill="none" stroke="#FFFFFF" strokeLinecap="round">
            {LANES.map((d) => <path key={d} d={d} strokeWidth={5} />)}
            {ROADS.map((d) => <path key={d} d={d} stroke="#E0E5E1" strokeWidth={13} />)}
            {ROADS.map((d) => <path key={d} d={d} strokeWidth={10} />)}
          </g>
          {labels && (
            <g fontSize={9} fill="#86938C" fontWeight={500} data-testid="route-map-labels">
              <text x={152} y={84} fontSize={11} letterSpacing={0.6} fill="#5A6B62">MARYVILLE</text>
              <text x={262} y={94} transform="rotate(-16 262 94)">Broadway Ave</text>
              <text x={84} y={186} transform="rotate(-80 84 186)">Old Niles Ferry Rd</text>
              <text x={196} y={196} transform="rotate(8 196 196)">Montvale Rd</text>
              <text x={186} y={352} transform="rotate(-8 186 352)">Morganton Rd</text>
              <text x={44} y={262} transform="rotate(-6 44 262)">Sandy Springs Rd</text>
              <text x={318} y={292} transform="rotate(-72 318 292)" fill="#7FA6BC">Pistol Creek</text>
              <text x={30} y={318} fill="#6E9A78">West Park</text>
            </g>
          )}
          {line && <path d={line} fill="none" stroke="#0C2B1E" strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" data-testid="route-line" />}
          {stops.map((j, i) => {
            const name = lastName(j.customer.name);
            const w = 46 + name.length * 7.4;
            const done = j.status === "complete";
            return (
              <g key={j.id} transform={`translate(${SPOT[i][0]} ${SPOT[i][1]})`} role="button" tabIndex={0} aria-label={`Stop ${i + 1}: ${j.customer.name}`} data-testid="route-pin" data-job={j.id} className="cursor-pointer outline-none" style={{ filter: "drop-shadow(0 2px 3px rgb(12 43 30 / 0.3))" }} onClick={() => { if (!moved.current) onStop(j.id); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onStop(j.id); } }}>
                <rect x={-16} y={-16} width={w} height={32} rx={16} fill="#0C2B1E" />
                <circle r={11.5} fill={done ? "#1E4634" : "#A3E635"} />
                {done ? <path d="M-4.5 0.5l3 3 6-6.5" fill="none" stroke="#A3E635" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" /> : <text y={4.3} textAnchor="middle" fontSize={12.5} fontWeight={700} fill="#0C2B1E">{i + 1}</text>}
                <text x={20} y={4.6} fontSize={12.5} fontWeight={600} fill="#FFFFFF">{name}</text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

const FLOAT = "grid size-11 place-items-center rounded-full bg-white text-ink shadow-lift transition-colors hover:bg-canvas";

export function CrewRoute({ crew, onBack, openJob }: { crew: CrewId; onBack: () => void; openJob: (id: string) => void }) {
  const { crewView } = useStore();
  const [labels, setLabels] = useState(true);
  // Remounting the map is the recentre: its pan goes back to zero.
  const [centre, setCentre] = useState(0);
  const route = crewRoute(crewView.jobs, crew);
  const total = route.reduce((s, j) => s + j.hours, 0);
  const next = route.find((j) => j.status === "enroute") ?? route.find((j) => j.status === "scheduled");

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white" data-testid="crew-route">
      <div className="relative min-h-[240px] flex-1">
        <RouteMap key={centre} route={route} labels={labels} onStop={openJob} />
        <button type="button" onClick={onBack} aria-label="Back to Today" data-testid="crew-back" className={cx(FLOAT, "absolute left-4 top-[calc(12px+env(safe-area-inset-top))]")}><ChevronLeft className="size-5" /></button>
        <button type="button" onClick={() => setLabels((l) => !l)} aria-pressed={labels} aria-label="Street names" data-testid="route-layers" className={cx(FLOAT, "absolute right-4 top-[calc(12px+env(safe-area-inset-top))]")}><Layers className="size-5" /></button>
        <button type="button" onClick={() => setCentre((n) => n + 1)} aria-label="Recentre the map" data-testid="route-recenter" className={cx(FLOAT, "absolute bottom-10 left-4")}><LocateFixed className="size-5" /></button>
      </div>

      <section className="thin-scroll relative z-10 -mt-6 max-h-[60%] shrink-0 overflow-y-auto rounded-t-3xl bg-white px-5 pb-4 pt-2.5 shadow-[0_-6px_24px_-12px_rgb(12_43_30/0.25)]" aria-label="Today's route" data-testid="route-sheet">
        <span className="mx-auto block h-1 w-9 rounded-full bg-line-strong" />
        <div className="mt-4 flex items-baseline justify-between gap-3">
          <h1 className="text-[26px] font-bold leading-tight tracking-tight">Today&apos;s route</h1>
          <span className="text-[13px] font-semibold text-muted">Crew {crew}</span>
        </div>
        <p className="num mt-1 text-[14px] text-muted" data-testid="route-summary">{route.length} {route.length === 1 ? "stop" : "stops"} · {fmtH(total)} of work</p>

        <ol className="mt-3">
          {route.map((j, i) => (
            <li key={j.id} className="relative">
              {i < route.length - 1 && <span className="absolute bottom-0 left-[13px] top-12 border-l border-dashed border-line-strong" aria-hidden />}
              <button type="button" onClick={() => openJob(j.id)} data-testid="route-stop" data-job={j.id} className="flex w-full items-start gap-3.5 py-3.5 text-left">
                <span className={cx("num mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-[14px] font-bold", j.status === "complete" ? "bg-tint text-forest" : "bg-lime text-rail")}>{j.status === "complete" ? <Check className="size-4" strokeWidth={3.25} /> : i + 1}</span>
                <span className={cx("min-w-0 flex-1 leading-tight", i < route.length - 1 && "border-b border-line pb-3.5")}>
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[18px] font-semibold tracking-tight">{j.customer.name}</span>
                    <span className="num flex shrink-0 items-center gap-2 text-[14px] font-semibold">{fmtH(j.hours)}<ChevronRight className="size-4 text-faint" /></span>
                  </span>
                  <span className="num mt-1 block truncate text-[14px] text-muted">{j.customer.address}</span>
                  <span className="mt-1.5 block truncate text-[14px] font-medium">{sentence(j.title)}</span>
                </span>
              </button>
            </li>
          ))}
          {route.length === 0 && <li className="py-8 text-center text-[14px] text-muted">Nothing on the board for Crew {crew} today.</li>}
        </ol>

        {next ? (
          <a href={mapsUrl(next.customer.address)} target="_blank" rel="noreferrer" data-testid="route-navigate" className={cx(C_PINE, "mt-2 w-full")}><Navigation className="size-5" />Navigate to next stop</a>
        ) : (
          <button type="button" disabled className={cx(C_PINE, "mt-2 w-full")} data-testid="route-navigate">{route.length ? "No more stops today" : "No stops today"}</button>
        )}
      </section>
    </div>
  );
}
