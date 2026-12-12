"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { Layers, Maximize2, Minimize2, Minus, Plus } from "lucide-react";
import { cx } from "./ui";

export interface MapPin {
  key: string;
  /** A crew pill (`Crew A`) or a numbered estimate-visit dot. */
  kind: "crew" | "visit";
  label: string;
  color: string;
  lat: number;
  lng: number;
  title: string;
  onClick: () => void;
}

/** Between downtown Maryville and Alcoa. */
const CENTER: [number, number] = [35.762, -83.965];
const ZOOM = 13;
const GOOGLE_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

const HARD_HAT = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 10V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5"/><path d="M14 6a6 6 0 0 1 6 6v3"/><path d="M4 15v-3a6 6 0 0 1 6-6"/><rect x="2" y="15" width="20" height="4" rx="1"/></svg>`;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

/** Pin markup anchored at its own (0, 0): crews are a pill on a short stem over a soft halo, visits a numbered dot. */
function pinHtml(p: MapPin) {
  const font = "font:600 12px/1 var(--font-sans);font-variant-numeric:tabular-nums";
  if (p.kind === "visit")
    return `<div role="button" aria-label="${esc(p.title)}" title="${esc(p.title)}" style="position:absolute;left:-13px;top:-13px;width:26px;height:26px;border-radius:999px;background:${p.color};color:#fff;display:grid;place-items:center;${font};box-shadow:0 0 0 2.5px #fff,0 2px 6px rgb(12 43 30 / .3);cursor:pointer">${esc(p.label)}</div>`;
  return `<div role="button" aria-label="${esc(p.title)}" title="${esc(p.title)}" style="position:absolute;left:0;top:0;cursor:pointer">
    <span style="position:absolute;left:-26px;top:-26px;width:52px;height:52px;border-radius:999px;background:${p.color};opacity:.16"></span>
    <span style="position:absolute;left:-4px;top:-4px;width:8px;height:8px;border-radius:999px;background:${p.color};box-shadow:0 0 0 2px #fff"></span>
    <span style="position:absolute;left:-1px;top:-12px;width:2px;height:9px;background:${p.color}"></span>
    <span style="position:absolute;left:0;top:-11px;transform:translate(-50%,-100%);display:flex;align-items:center;gap:6px;height:30px;padding:0 12px 0 4px;border-radius:999px;background:${p.color};color:#fff;white-space:nowrap;${font};font-size:13px;box-shadow:0 0 0 2.5px #fff,0 3px 10px rgb(12 43 30 / .28)">
      <span style="display:grid;place-items:center;width:22px;height:22px;border-radius:999px;background:rgb(255 255 255 / .2)">${HARD_HAT}</span>${esc(p.label)}
    </span>
  </div>`;
}

/** What the card's own buttons need from whichever map engine is mounted. */
interface Engine {
  zoom: (delta: number) => void;
  satellite: (on: boolean) => void;
  pins: (pins: MapPin[], click: (key: string) => void) => void;
  resize: () => void;
  destroy: () => void;
}

async function leafletEngine(el: HTMLDivElement): Promise<Engine> {
  const mod = await import("leaflet");
  const L = (mod as unknown as { default?: typeof Leaflet }).default ?? mod;
  const map = L.map(el, { center: CENTER, zoom: ZOOM, zoomControl: false, scrollWheelZoom: false });
  map.attributionControl.setPrefix(false);
  const street = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });
  const imagery = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics" });
  const group = L.layerGroup().addTo(map);
  let fitted = "";
  // Tiles are requested only once the day's stops are framed, so nothing loads for a view that is about to change.
  let tiled = false;
  const tiles = () => {
    if (tiled) return;
    tiled = true;
    street.addTo(map);
  };
  return {
    zoom: (d) => map.setZoom(map.getZoom() + d),
    satellite: (on) => {
      tiled = true;
      map.removeLayer(on ? street : imagery);
      (on ? imagery : street).addTo(map);
    },
    pins: (pins, click) => {
      group.clearLayers();
      for (const p of pins) {
        const m = L.marker([p.lat, p.lng], { icon: L.divIcon({ className: "tl-pin", html: pinHtml(p), iconSize: [0, 0] }), keyboard: false, zIndexOffset: p.kind === "crew" ? 500 : 0 });
        m.on("click", () => click(p.key));
        m.addTo(group);
      }
      // Frame the day's stops once per set of pins; the user's own panning is left alone after that.
      const sig = pins.map((p) => `${p.lat},${p.lng}`).join("|");
      if (pins.length > 1 && sig !== fitted) {
        fitted = sig;
        map.fitBounds(L.latLngBounds(pins.map((p) => [p.lat, p.lng] as [number, number])), { paddingTopLeft: [56, 64], paddingBottomRight: [56, 36], maxZoom: ZOOM, animate: false });
      }
      tiles();
    },
    resize: () => map.invalidateSize(),
    destroy: () => map.remove(),
  };
}

// The Google Maps JS API has no bundled types here, and this path only runs when a key is configured.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type G = any;
let googleLoad: Promise<G> | null = null;
function loadGoogle(key: string): Promise<G> {
  googleLoad ??= new Promise<G>((resolve, reject) => {
    const w = window as unknown as { google?: G };
    if (w.google?.maps?.Map) return resolve(w.google);
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly`;
    s.async = true;
    s.onload = () => (w.google?.maps?.Map ? resolve(w.google) : reject(new Error("Google Maps did not initialise")));
    s.onerror = () => reject(new Error("Google Maps failed to load"));
    document.head.appendChild(s);
  });
  return googleLoad;
}

async function googleEngine(el: HTMLDivElement, key: string): Promise<Engine> {
  const g = await loadGoogle(key);
  const map = new g.maps.Map(el, { center: { lat: CENTER[0], lng: CENTER[1] }, zoom: ZOOM, disableDefaultUI: true, gestureHandling: "cooperative", clickableIcons: false, mapTypeId: "roadmap" });
  class Pin extends g.maps.OverlayView {
    div: HTMLDivElement | null = null;
    constructor(private p: MapPin, private click: (key: string) => void) {
      super();
    }
    onAdd() {
      const div = document.createElement("div");
      div.style.position = "absolute";
      div.innerHTML = pinHtml(this.p);
      div.addEventListener("click", () => this.click(this.p.key));
      this.div = div;
      this.getPanes()?.overlayMouseTarget.appendChild(div);
    }
    draw() {
      const pt = this.getProjection()?.fromLatLngToDivPixel(new g.maps.LatLng(this.p.lat, this.p.lng));
      if (!pt || !this.div) return;
      this.div.style.left = `${pt.x}px`;
      this.div.style.top = `${pt.y}px`;
    }
    onRemove() {
      this.div?.remove();
      this.div = null;
    }
  }
  let overlays: G[] = [];
  let fitted = "";
  return {
    zoom: (d) => map.setZoom((map.getZoom() ?? ZOOM) + d),
    satellite: (on) => map.setMapTypeId(on ? "hybrid" : "roadmap"),
    pins: (pins, click) => {
      overlays.forEach((o) => o.setMap(null));
      overlays = pins.map((p) => {
        const o = new Pin(p, click);
        o.setMap(map);
        return o;
      });
      const sig = pins.map((p) => `${p.lat},${p.lng}`).join("|");
      if (pins.length > 1 && sig !== fitted) {
        fitted = sig;
        const b = new g.maps.LatLngBounds();
        pins.forEach((p) => b.extend({ lat: p.lat, lng: p.lng }));
        map.fitBounds(b, { top: 64, right: 56, bottom: 36, left: 56 });
      }
    },
    resize: () => g.maps.event.trigger(map, "resize"),
    destroy: () => {
      overlays.forEach((o) => o.setMap(null));
      el.replaceChildren();
    },
  };
}

const CTRL = "grid size-8 place-items-center bg-white text-ink transition-colors hover:bg-canvas";

/** The live Maryville / Alcoa map: crews on site, today's estimate stops, street or satellite. */
export function MapCard({ pins, className }: { pins: MapPin[]; className?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const latest = useRef(pins);
  const [ready, setReady] = useState(0);
  const [sat, setSat] = useState(false);
  const [tall, setTall] = useState(false);
  const sig = pins.map((p) => `${p.key}:${p.kind}:${p.label}:${p.lat}:${p.lng}`).join("|");

  useEffect(() => {
    latest.current = pins;
  });

  useEffect(() => {
    const node = el.current;
    if (!node) return;
    let dead = false;
    const mount = (e: Engine) => {
      if (dead) return e.destroy();
      engine.current = e;
      setReady((n) => n + 1);
    };
    const leaflet = () => !dead && leafletEngine(node).then(mount).catch(() => undefined);
    if (GOOGLE_KEY)
      googleEngine(node, GOOGLE_KEY).then(mount).catch(() => {
        node.replaceChildren();
        leaflet();
      });
    else leaflet();
    return () => {
      dead = true;
      engine.current?.destroy();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    if (ready) engine.current?.pins(latest.current, (key) => latest.current.find((p) => p.key === key)?.onClick());
  }, [ready, sig]);

  useEffect(() => {
    if (ready) engine.current?.satellite(sat);
  }, [ready, sat]);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => engine.current?.resize(), 230);
    return () => clearTimeout(t);
  }, [ready, tall]);

  return (
    <div className={cx("tl-map relative isolate overflow-hidden bg-[#eef1ee] transition-[height] duration-200", !sat && "tl-street", tall ? "h-[440px]" : "h-[264px]", className)} data-testid="ops-map">
      <div ref={el} className="absolute inset-0" role="application" aria-label="Map of Maryville and Alcoa, Tennessee: crews on site and today's estimate visits" />
      <button type="button" onClick={() => setTall((v) => !v)} aria-label={tall ? "Shrink map" : "Expand map"} aria-pressed={tall} className={cx(CTRL, "absolute right-3 top-3 z-[500] rounded-lg shadow-lift ring-1 ring-line-strong")}>
        {tall ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
      </button>
      <button type="button" onClick={() => setSat((v) => !v)} aria-pressed={sat} aria-label={`Layers: showing ${sat ? "satellite" : "street"}. Switch to ${sat ? "street" : "satellite"}.`} data-testid="map-layers" className="absolute bottom-3 left-3 z-[500] inline-flex h-8 items-center gap-2 rounded-lg bg-white pl-2.5 pr-3 text-xs font-semibold text-ink shadow-lift ring-1 ring-line-strong transition-colors hover:bg-canvas">
        <Layers className="size-4 text-muted" />
        {sat ? "Satellite" : "Layers"}
      </button>
      <div className="absolute bottom-7 right-3 z-[500] flex flex-col divide-y divide-line overflow-hidden rounded-lg shadow-lift ring-1 ring-line-strong">
        <button type="button" onClick={() => engine.current?.zoom(1)} aria-label="Zoom in" className={CTRL}><Plus className="size-4" /></button>
        <button type="button" onClick={() => engine.current?.zoom(-1)} aria-label="Zoom out" className={CTRL}><Minus className="size-4" /></button>
      </div>
    </div>
  );
}
