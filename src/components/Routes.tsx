"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { AREAS, DAYS, ESTIMATE_VISITS, SALES, TIGHT_ROUTE, dayRoute, driveMin, lastName, windshield, type AreaId, type EstimateVisit } from "@/lib/data";
import { useStore } from "@/lib/store";
import { Btn, Drawer, DrawerHead, DrawerSection, DrawnCheck, Eyebrow, cx } from "./ui";

const TIGHT: EstimateVisit[] = ESTIMATE_VISITS.map((v) => ({ ...v, ...TIGHT_ROUTE[v.id] }));

/** One day's stops in driving order, with the minutes between them. */
function DayLine({ visits, day }: { visits: EstimateVisit[]; day: number }) {
  const stops = dayRoute(visits, day);
  if (!stops.length) return null;
  return (
    <li className="flex items-baseline gap-3 px-3.5 py-2.5">
      <span className="num w-8 shrink-0 text-xs font-semibold">{DAYS[day].short}</span>
      <p className="num min-w-0 flex-1 text-[13px] leading-relaxed">
        {stops.map((v, i) => (
          <span key={v.id}>
            {i > 0 && <span className="whitespace-nowrap text-xs text-faint"> → {driveMin(stops[i - 1].id, v.id)}m → </span>}
            <span className="whitespace-nowrap"><span className="font-medium">{lastName(v.client)}</span> <span className="text-muted">{v.time}</span></span>
          </span>
        ))}
      </p>
    </li>
  );
}

/** Wade's week grouped by corridor, with a one-click tighter route to preview and apply. */
export function RouteDrawer({ onClose }: { onClose: () => void }) {
  const { visits, routeTightened, tightenRoute, toast } = useStore();
  const [preview, setPreview] = useState(false);
  const now = windshield(visits);
  const tight = windshield(TIGHT);
  const days = (vs: EstimateVisit[]) => new Set(vs.map((v) => v.day)).size;
  const freed = DAYS.filter((_, d) => visits.some((v) => v.day === d) && !TIGHT.some((v) => v.day === d)).map((d) => d.short);

  return createPortal(
    <Drawer onClose={onClose} label="Route clusters">
      <DrawerHead onClose={onClose} eyebrow={`Estimates · ${SALES.name} · ${SALES.role}`} title="Cluster view" sub={`Dec 14 – 18 · ${visits.length} walkthroughs grouped by corridor`} />
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto pb-3">
        <section className="mx-6 grid grid-cols-3 gap-2">
          {[
            { l: "Windshield time", v: `${now} min total`, id: "windshield" },
            { l: "Days on the road", v: `${days(visits)} of 5` },
            { l: "Corridors", v: String(Object.keys(AREAS).length) },
          ].map((k) => (
            <div key={k.l} className="rounded-lg bg-canvas/70 px-3.5 py-3 ring-1 ring-rail/[0.04]">
              <Eyebrow>{k.l}</Eyebrow>
              <p className="num mt-1 whitespace-nowrap text-lg font-semibold leading-tight tracking-tight" data-testid={k.id}>{k.v}</p>
            </div>
          ))}
        </section>

        <DrawerSection title="Clusters">
          <div className="space-y-2">
            {(Object.keys(AREAS) as AreaId[]).map((area) => {
              const stops = visits.filter((v) => v.area === area).sort((a, b) => a.day - b.day);
              const apart = stops.length > 1 ? driveMin(stops[0].id, stops[1].id) : 0;
              const split = new Set(stops.map((v) => v.day)).size > 1;
              return (
                <div key={area} className="rounded-lg ring-1 ring-rail/[0.07]" data-area={area}>
                  <p className="flex items-baseline justify-between gap-3 px-3.5 pb-1.5 pt-2.5">
                    <span className="text-[13px] font-semibold">{AREAS[area]}</span>
                    <span className="num whitespace-nowrap text-xs text-muted">{stops.length} visits · {apart} min apart</span>
                  </p>
                  <ul className="divide-y divide-line/70 border-t border-line/70">
                    {stops.map((v) => (
                      <li key={v.id} className="flex items-baseline gap-3 px-3.5 py-2">
                        <span className="num w-[84px] shrink-0 whitespace-nowrap text-xs text-muted">{DAYS[v.day].short} {v.time}</span>
                        <span className="min-w-0 flex-1 truncate text-[13px]"><span className="font-medium">{lastName(v.client)}</span><span className="text-muted"> · {v.address}</span></span>
                      </li>
                    ))}
                  </ul>
                  <p className={cx("num border-t border-line/70 px-3.5 py-1.5 text-xs", split ? "font-medium text-amber-ink" : "text-leaf")}>
                    {split ? `Split across ${stops.map((v) => DAYS[v.day].short).join(" and ")} · two trips out for neighbors ${apart} min apart` : `One trip · ${DAYS[stops[0].day].short}`}
                  </p>
                </div>
              );
            })}
          </div>
        </DrawerSection>

        {(preview || routeTightened) && (
          <DrawerSection title={routeTightened ? "Tightened route · live" : "Tightened route · preview"} right={<span className="num text-xs font-medium text-leaf" data-testid="route-saving">{tight} min total · saves {ESTIMATE_PLAN_MIN - tight} min</span>}>
            <ul className="divide-y divide-line/70 rounded-lg ring-1 ring-rail/[0.07]" data-testid="route-preview">
              {DAYS.map((d, day) => <DayLine key={d.short} visits={TIGHT} day={day} />)}
            </ul>
            <p className="num mt-2 text-xs leading-relaxed text-muted">
              Each corridor becomes one trip. {days(TIGHT)} days on the road instead of {days(ESTIMATE_VISITS)}{freed.length ? `, and ${freed.join(" and ")} opens up for another walkthrough` : ""}.
            </p>
          </DrawerSection>
        )}
      </div>

      <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-line/80 bg-white px-6 py-3.5">
        {routeTightened ? (
          <>
            <p className="mr-auto flex items-center gap-2 text-[13px] font-medium text-leaf"><DrawnCheck />Route tightened</p>
            <Btn size="md" onClick={() => { tightenRoute(false); setPreview(false); toast("Original visit times restored", "info"); }}>Undo</Btn>
          </>
        ) : preview ? (
          <>
            <Btn size="md" variant="ghost" className="-ml-2 mr-auto" onClick={() => setPreview(false)}>Keep current</Btn>
            <Btn size="md" variant="dark" onClick={() => { tightenRoute(true); toast(`Route tightened · ${tight} min windshield · new times ready to confirm`); }}>Apply route</Btn>
          </>
        ) : (
          <>
            <p className="num mr-auto text-xs text-muted">Previews first. Nothing moves until you apply.</p>
            <Btn size="md" variant="dark" onClick={() => setPreview(true)}>Tighten route</Btn>
          </>
        )}
      </footer>
    </Drawer>,
    document.body,
  );
}

/** Windshield minutes on the week as first booked: the baseline a tighter route is measured against. */
const ESTIMATE_PLAN_MIN = windshield(ESTIMATE_VISITS);
