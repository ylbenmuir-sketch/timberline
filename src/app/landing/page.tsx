import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";

export const metadata: Metadata = {
  title: "Timberline · Software built for $1M+ tree service companies",
  description: "Run crews without 15 phone calls a day, book heavy iron without double-booking, and see your real net profit every Friday. Built only for tree work. Founding rates from $79/mo.",
};

/* The app shell locks the page and scrolls inside itself. The marketing page scrolls the window, so those locks come off while it is mounted. */
const CSS = `
html:has(#tl-landing[data-live]), html:has(#tl-landing[data-live]) body { height: auto; }
html:has(#tl-landing[data-live]) body { overflow-x: hidden; overflow-y: visible; font-size: 16px; }
.tl-range { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 28px; background: transparent; cursor: pointer; }
.tl-range::-webkit-slider-runnable-track { height: 6px; border-radius: 999px; background: linear-gradient(to right, #146c43 var(--p), #e6ebe8 var(--p)); }
.tl-range::-moz-range-track { height: 6px; border-radius: 999px; background: #e6ebe8; }
.tl-range::-moz-range-progress { height: 6px; border-radius: 999px; background: #146c43; }
.tl-range::-webkit-slider-thumb { -webkit-appearance: none; width: 24px; height: 24px; margin-top: -9px; border-radius: 50%; background: #fff; border: 2px solid #146c43; box-shadow: 0 1px 4px rgb(12 43 30 / 0.25); transition: transform 0.15s, box-shadow 0.15s; }
.tl-range::-moz-range-thumb { width: 20px; height: 20px; border-radius: 50%; background: #fff; border: 2px solid #146c43; box-shadow: 0 1px 4px rgb(12 43 30 / 0.25); }
.tl-range:hover::-webkit-slider-thumb, .tl-range:active::-webkit-slider-thumb { transform: scale(1.12); box-shadow: 0 0 0 6px rgb(20 108 67 / 0.12); }
`;

export default function LandingPage() {
  return (
    <>
      <style>{CSS}</style>
      <Landing />
    </>
  );
}
