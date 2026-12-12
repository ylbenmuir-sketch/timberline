"use client";

import { useId } from "react";
import type { PhotoKind } from "@/lib/data";
import { cx } from "@/components/ui";

// Site photography for each tree, with the estimator's markup on top.
//
// The frames are rendered locally (lit foliage, bark, turf, depth-of-field
// backdrop, lens vignette and grain) so the demo needs no image host and never
// shows a broken thumbnail. To use real job photos, map a kind to a file in
// /public in PHOTO_SRC; the markup layer and stamp draw over either source.

const PHOTO_SRC: Partial<Record<PhotoKind | "after", string>> = {};

const VB = { w: 400, h: 260 };

/** Where the subject sits in each frame, and where the callout hangs. */
const MARK: Record<PhotoKind, { cx: number; cy: number; rx: number; ry: number; tx: number; ty: number; hazard: string; tone: "red" | "amber" }> = {
  oak: { cx: 252, cy: 92, rx: 96, ry: 74, tx: 74, ty: 40, hazard: "LEAN → STRUCTURE", tone: "red" },
  ash: { cx: 206, cy: 96, rx: 64, ry: 82, tx: 322, ty: 40, hazard: "DEAD · NO CLIMB", tone: "red" },
  limb: { cx: 168, cy: 108, rx: 84, ry: 30, tx: 96, ty: 40, hazard: "OVER ROOF", tone: "amber" },
  pine: { cx: 206, cy: 100, rx: 56, ry: 88, tx: 322, ty: 44, hazard: "STORM DAMAGE", tone: "red" },
  generic: { cx: 212, cy: 100, rx: 76, ry: 70, tx: 326, ty: 40, hazard: "REMOVE TO GRADE", tone: "amber" },
};

const dbhOf = (species?: string) => {
  const m = species?.match(/(\d+)["″]\s*(DBH|limb)/i);
  return m ? `${m[1]}″ ${m[2].toUpperCase() === "DBH" ? "DBH" : "LIMB"}` : null;
};

function Foliage({ blobs, uid, tone = "leaf" }: { blobs: readonly (readonly [number, number, number])[]; uid: string; tone?: "leaf" | "deep" }) {
  return (
    <g filter={`url(#fol-${uid})`}>
      {blobs.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={`url(#${tone}-${uid})`} />
      ))}
    </g>
  );
}

function Trunk({ d, uid }: { d: string; uid: string }) {
  return <path d={d} fill={`url(#bark-${uid})`} filter={`url(#barkTex-${uid})`} />;
}

/** A plain house wall + roof, kept a touch soft so it sits behind the subject. */
function House({ x, y, w, h, uid, garage }: { x: number; y: number; w: number; h: number; uid: string; garage?: boolean }) {
  return (
    <g filter={`url(#soft-${uid})`}>
      <polygon points={`${x - 10},${y} ${x + w / 2},${y - h * 0.55} ${x + w + 10},${y}`} fill="#3F3D3A" />
      <polygon points={`${x - 10},${y} ${x + w / 2},${y - h * 0.55} ${x + w / 2},${y - h * 0.5} ${x - 2},${y + 3}`} fill="#57544F" />
      <rect x={x} y={y} width={w} height={h} fill={`url(#wall-${uid})`} />
      <g stroke="#000" strokeOpacity="0.09" strokeWidth="0.7">
        {Array.from({ length: Math.floor(h / 6) }).map((_, i) => (
          <line key={i} x1={x} y1={y + 6 + i * 6} x2={x + w} y2={y + 6 + i * 6} />
        ))}
      </g>
      {garage ? (
        <g>
          <rect x={x + w * 0.18} y={y + h * 0.26} width={w * 0.64} height={h * 0.74} fill="#D9D5CB" stroke="#8D897F" strokeWidth="0.8" />
          {[0.25, 0.5, 0.75].map((t) => (
            <line key={t} x1={x + w * 0.18} y1={y + h * (0.26 + 0.74 * t)} x2={x + w * 0.82} y2={y + h * (0.26 + 0.74 * t)} stroke="#A6A297" strokeWidth="0.8" />
          ))}
        </g>
      ) : (
        <g>
          <rect x={x + w * 0.2} y={y + h * 0.24} width={w * 0.22} height={h * 0.42} fill={`url(#glass-${uid})`} stroke="#EDEAE2" strokeWidth="2" />
          <rect x={x + w * 0.6} y={y + h * 0.24} width={w * 0.22} height={h * 0.42} fill={`url(#glass-${uid})`} stroke="#EDEAE2" strokeWidth="2" />
        </g>
      )}
      <rect x={x} y={y} width={w} height="5" fill="#000" opacity="0.22" />
    </g>
  );
}

function Scene({ kind, uid }: { kind: PhotoKind; uid: string }) {
  switch (kind) {
    case "oak":
      return (
        <g>
          <House x={22} y={150} w={150} h={64} uid={uid} garage />
          <ellipse cx="300" cy="222" rx="120" ry="10" fill="#000" opacity="0.35" filter={`url(#soft2-${uid})`} />
          <Trunk uid={uid} d="M246,220 C250,178 240,154 226,124 L242,118 C250,140 258,146 262,112 L278,112 C276,148 284,152 300,126 L314,132 C296,162 282,180 286,220 Z" />
          <Foliage uid={uid} tone="deep" blobs={[[206, 122, 30], [296, 128, 32], [250, 116, 36], [176, 106, 18], [338, 112, 18]]} />
          <Foliage uid={uid} blobs={[[186, 92, 34], [222, 62, 34], [262, 46, 36], [304, 62, 34], [330, 94, 32], [246, 88, 40], [286, 96, 34], [208, 100, 28], [164, 84, 16], [350, 74, 15], [236, 30, 18], [292, 30, 16]]} />
        </g>
      );
    case "ash":
      return (
        <g>
          {/* privacy fence */}
          <g filter={`url(#soft-${uid})`}>
            <rect x="0" y="150" width="400" height="62" fill="#6E5B43" />
            <g stroke="#000" strokeOpacity="0.22" strokeWidth="0.9">
              {Array.from({ length: 34 }).map((_, i) => (
                <line key={i} x1={i * 12 + 3} y1="150" x2={i * 12 + 3} y2="212" />
              ))}
            </g>
            <rect x="0" y="150" width="400" height="4" fill="#9A8263" />
            <rect x="0" y="198" width="400" height="14" fill="#000" opacity="0.2" />
          </g>
          <ellipse cx="230" cy="222" rx="60" ry="6" fill="#000" opacity="0.3" filter={`url(#soft2-${uid})`} />
          {/* dead ash: bare scaffold, bark sloughing */}
          <g stroke={`url(#bark-${uid})`} strokeLinecap="round" fill="none" filter={`url(#barkTex-${uid})`}>
            <path d="M206,222 C204,172 209,120 204,66" strokeWidth="16" />
            <path d="M205,152 C180,130 168,104 158,66" strokeWidth="7.5" />
            <path d="M206,130 C232,108 246,84 254,48" strokeWidth="7.5" />
            <path d="M204,98 C190,76 186,56 190,26" strokeWidth="5" />
            <path d="M205,86 C220,62 223,44 218,18" strokeWidth="4.2" />
            <path d="M168,98 C154,92 144,80 138,60" strokeWidth="3" />
            <path d="M244,80 C258,76 268,62 274,42" strokeWidth="3" />
            <path d="M162,82 C165,62 174,50 176,34" strokeWidth="2.4" />
            <path d="M190,44 C182,36 178,28 176,16" strokeWidth="1.8" />
            <path d="M250,60 C246,48 248,38 244,26" strokeWidth="1.8" />
            <path d="M220,40 C228,32 232,24 236,12" strokeWidth="1.6" />
          </g>
          <path d="M199,196 l7,-20 l5,22 Z" fill="#CFC3AE" opacity="0.8" />
        </g>
      );
    case "limb":
      return (
        <g>
          {/* roof plane in the foreground */}
          <g filter={`url(#soft-${uid})`}>
            <polygon points="0,214 0,158 150,98 262,160 262,214" fill={`url(#wall-${uid})`} />
            <polygon points="-10,160 150,90 274,160 262,168 150,108 0,172" fill="#3B3936" />
            <polygon points="-10,160 150,90 150,96 -6,166" fill="#5A5752" />
            <rect x="62" y="172" width="42" height="42" fill={`url(#glass-${uid})`} stroke="#EDEAE2" strokeWidth="2.5" />
          </g>
          <ellipse cx="340" cy="222" rx="70" ry="7" fill="#000" opacity="0.32" filter={`url(#soft2-${uid})`} />
          <Trunk uid={uid} d="M326,220 C330,182 322,152 316,116 L334,112 C340,148 350,178 348,220 Z" />
          <g stroke={`url(#bark-${uid})`} strokeLinecap="round" fill="none" filter={`url(#barkTex-${uid})`}>
            <path d="M322,128 C270,120 220,116 128,112" strokeWidth="9.5" />
            <path d="M210,116 C196,108 184,104 170,94" strokeWidth="4" />
          </g>
          <Foliage uid={uid} tone="deep" blobs={[[300, 104, 30], [356, 112, 30]]} />
          <Foliage uid={uid} blobs={[[330, 66, 52], [376, 104, 40], [288, 92, 34], [148, 104, 26], [196, 98, 24], [112, 114, 18], [172, 90, 16]]} />
        </g>
      );
    case "pine":
      return (
        <g>
          <ellipse cx="240" cy="222" rx="70" ry="6" fill="#000" opacity="0.3" filter={`url(#soft2-${uid})`} />
          <g filter={`url(#soft-${uid})`} opacity="0.9">
            <rect x="306" y="140" width="7" height="78" fill="#3B2E22" />
            <g filter={`url(#fol-${uid})`}>
              {[[310, 60, 24, 44], [310, 92, 34, 52], [310, 128, 42, 50]].map(([x, y, hw, hh], i) => (
                <polygon key={i} points={`${x},${y} ${x + hw},${y + hh} ${x - hw},${y + hh}`} fill={`url(#deep-${uid})`} />
              ))}
            </g>
          </g>
          <Trunk uid={uid} d="M201,222 L205,40 L213,40 L219,222 Z" />
          <g filter={`url(#fol-${uid})`}>
            {[[209, 8, 26, 44], [209, 36, 40, 50], [209, 72, 54, 54], [209, 110, 66, 58], [209, 150, 72, 46]].map(([x, y, hw, hh], i) => (
              <polygon key={i} points={`${x},${y} ${x + hw},${y + hh} ${x + hw * 0.3},${y + hh - 8} ${x},${y + hh + 4} ${x - hw * 0.3},${y + hh - 8} ${x - hw},${y + hh}`} fill={`url(#${i % 2 ? "deep" : "pineG"}-${uid})`} />
            ))}
          </g>
        </g>
      );
    default:
      return (
        <g>
          <House x={286} y={160} w={96} h={54} uid={uid} />
          <ellipse cx="250" cy="222" rx="90" ry="8" fill="#000" opacity="0.32" filter={`url(#soft2-${uid})`} />
          <Trunk uid={uid} d="M204,220 C207,184 203,162 198,134 L226,134 C223,162 223,184 228,220 Z" />
          <Foliage uid={uid} tone="deep" blobs={[[184, 126, 26], [242, 128, 26], [214, 122, 30]]} />
          <Foliage uid={uid} blobs={[[168, 100, 32], [194, 68, 30], [226, 50, 30], [254, 76, 30], [262, 106, 30], [214, 96, 36], [150, 86, 14], [278, 86, 14], [210, 30, 16]]} />
        </g>
      );
  }
}

export function TreePhoto({
  kind,
  after,
  markup = true,
  className,
  stamp = "Dec 8 · 9:42 AM",
  species,
}: {
  kind: PhotoKind;
  after?: boolean;
  markup?: boolean;
  className?: string;
  stamp?: string;
  /** Used for the DBH tag, e.g. `Northern Red Oak · 34" DBH`. */
  species?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const m = MARK[kind];
  const src = PHOTO_SRC[after ? "after" : kind];
  const ring = m.tone === "red" ? "#FF453A" : "#F5A524";
  const dbh = dbhOf(species);
  const left = m.tx < m.cx;
  // Arrow runs from the tag to the nearest point on the ring.
  const ang = Math.atan2(m.ty + 9 - m.cy, m.tx - m.cx);
  const ex = m.cx + Math.cos(ang) * (m.rx + 5);
  const ey = m.cy + Math.sin(ang) * (m.ry + 5);
  const sx = m.tx + (left ? 6 : -6);
  const sy = m.ty + 14;
  const head = Math.atan2(ey - sy, ex - sx);
  const tagW = (t: string) => t.length * 5.9 + 14;

  return (
    <svg viewBox={`0 0 ${VB.w} ${VB.h}`} className={cx("block w-full rounded-md bg-rail-deep", className)} role="img" aria-label={after ? "After photo of the finished job" : "Site photo with the tree marked up"}>
      <defs>
        <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7E9DB6" />
          <stop offset="55%" stopColor="#B9CBD3" />
          <stop offset="100%" stopColor="#E3E6DC" />
        </linearGradient>
        <linearGradient id={`grass-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6C8648" />
          <stop offset="45%" stopColor="#4E6B36" />
          <stop offset="100%" stopColor="#2E4524" />
        </linearGradient>
        <radialGradient id={`leaf-${uid}`} cx="32%" cy="26%" r="80%">
          <stop offset="0%" stopColor="#B9D47A" />
          <stop offset="42%" stopColor="#7DA452" />
          <stop offset="100%" stopColor="#3B5F34" />
        </radialGradient>
        <radialGradient id={`deep-${uid}`} cx="32%" cy="26%" r="80%">
          <stop offset="0%" stopColor="#5F8A4C" />
          <stop offset="100%" stopColor="#22402A" />
        </radialGradient>
        <radialGradient id={`pineG-${uid}`} cx="34%" cy="22%" r="85%">
          <stop offset="0%" stopColor="#86B07E" />
          <stop offset="45%" stopColor="#4C7A5A" />
          <stop offset="100%" stopColor="#1F4030" />
        </radialGradient>
        <linearGradient id={`bark-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#6B5846" />
          <stop offset="40%" stopColor="#4A3B2D" />
          <stop offset="100%" stopColor="#1F1711" />
        </linearGradient>
        <linearGradient id={`wall-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#CFC9BB" />
          <stop offset="100%" stopColor="#A9A394" />
        </linearGradient>
        <linearGradient id={`glass-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8FA9B8" />
          <stop offset="50%" stopColor="#3C4D57" />
          <stop offset="100%" stopColor="#1E2A31" />
        </linearGradient>
        <radialGradient id={`vig-${uid}`} cx="50%" cy="44%" r="74%">
          <stop offset="55%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.5" />
        </radialGradient>
        <linearGradient id={`sun-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFE2B0" stopOpacity="0.34" />
          <stop offset="55%" stopColor="#FFE2B0" stopOpacity="0" />
        </linearGradient>

        {/* Foliage: ragged silhouette, dappled shade, specular leaf highlights */}
        <filter id={`fol-${uid}`} x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="n1" />
          <feDisplacementMap in="SourceGraphic" in2="n1" scale="26" xChannelSelector="R" yChannelSelector="G" result="d1" />
          <feTurbulence type="fractalNoise" baseFrequency="0.16" numOctaves="2" seed="9" result="n2" />
          <feDisplacementMap in="d1" in2="n2" scale="11" xChannelSelector="G" yChannelSelector="R" result="d" />
          {/* leaf clumps as relief, lit from the upper left */}
          <feTurbulence type="fractalNoise" baseFrequency="0.085" numOctaves="4" seed="8" result="bump" />
          <feDiffuseLighting in="bump" surfaceScale="9" diffuseConstant="1.25" lightingColor="#FFF6DC" result="lit">
            <feDistantLight azimuth="225" elevation="42" />
          </feDiffuseLighting>
          <feComposite in="lit" in2="d" operator="in" result="litIn" />
          <feBlend in="litIn" in2="d" mode="multiply" result="shaded" />
          <feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="2" seed="3" result="t" />
          <feColorMatrix in="t" type="matrix" values="0 0 0 0 0.9  0 0 0 0 1  0 0 0 0 0.62  0 2.6 0 0 -1.62" result="spec" />
          <feComposite in="spec" in2="d" operator="in" result="specIn" />
          <feColorMatrix in="t" type="matrix" values="0 0 0 0 0.01  0 0 0 0 0.04  0 0 0 0 0.02  0 0 2.4 0 -1.42" result="gap" />
          <feComposite in="gap" in2="d" operator="in" result="gapIn" />
          <feMerge><feMergeNode in="shaded" /><feMergeNode in="gapIn" /><feMergeNode in="specIn" /></feMerge>
        </filter>
        {/* Bark: long vertical furrows */}
        <filter id={`barkTex-${uid}`} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.5 0.035" numOctaves="3" seed="6" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 2.2 -0.95" result="a" />
          <feComposite in="a" in2="SourceGraphic" operator="in" result="furrow" />
          <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="furrow" /></feMerge>
        </filter>
        {/* Turf: blades stretch toward the lens */}
        <filter id={`turf-${uid}`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.9 0.22" numOctaves="3" seed="2" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.03  0 0 0 0 0.08  0 0 0 0 0.02  0 0 0 1.5 -0.62" result="a" />
          <feComposite in="a" in2="SourceGraphic" operator="in" result="blades" />
          <feTurbulence type="fractalNoise" baseFrequency="0.02 0.06" numOctaves="2" seed="12" result="p" />
          <feColorMatrix in="p" type="matrix" values="0 0 0 0 0.85  0 0 0 0 0.9  0 0 0 0 0.5  0 0 0 0.9 -0.42" result="patch" />
          <feComposite in="patch" in2="SourceGraphic" operator="in" result="patchIn" />
          <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="patchIn" /><feMergeNode in="blades" /></feMerge>
        </filter>
        <filter id={`far-${uid}`} x="-10%" y="-30%" width="120%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="21" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="14" result="d" />
          <feGaussianBlur in="d" stdDeviation="2.4" />
        </filter>
        <filter id={`cloud-${uid}`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.011 0.03" numOctaves="4" seed="17" />
          <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.5 -0.62" />
          <feGaussianBlur stdDeviation="2" />
        </filter>
        <filter id={`soft-${uid}`}><feGaussianBlur stdDeviation="0.55" /></filter>
        <filter id={`soft2-${uid}`} x="-30%" y="-200%" width="160%" height="500%"><feGaussianBlur stdDeviation="5" /></filter>
        <filter id={`grain-${uid}`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed="31" />
          <feColorMatrix type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.5 -0.14" />
        </filter>
        <filter id={`ink-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="1" stdDeviation="1.4" floodColor="#000" floodOpacity="0.6" />
        </filter>
        <clipPath id={`clip-${uid}`}>
          <rect width={VB.w} height={VB.h} rx="6" />
        </clipPath>
      </defs>

      <g clipPath={`url(#clip-${uid})`}>
        {src ? (
          <image href={src} width={VB.w} height={VB.h} preserveAspectRatio="xMidYMid slice" />
        ) : (
          <g>
            <rect width={VB.w} height={VB.h} fill={`url(#sky-${uid})`} />
            <rect width={VB.w} height="150" filter={`url(#cloud-${uid})`} opacity="0.75" />
            {/* far treeline, out of focus */}
            <g filter={`url(#far-${uid})`}>
              {[10, 58, 104, 152, 204, 252, 300, 348, 396].map((x, i) => (
                <ellipse key={i} cx={x} cy={166 - (i % 3) * 9} rx={34 + (i % 2) * 8} ry={40 + ((i * 7) % 3) * 8} fill={i % 2 ? "#33503A" : "#3D5B40"} />
              ))}
            </g>
            <rect y="120" width={VB.w} height="90" fill="#C9D6D4" opacity="0.2" />
            {/* lawn */}
            <rect y="208" width={VB.w} height="52" fill={`url(#grass-${uid})`} filter={`url(#turf-${uid})`} />
            <rect y="206" width={VB.w} height="5" fill="#22361E" opacity="0.55" filter={`url(#soft-${uid})`} />

            {after ? (
              <g>
                <House x={268} y={150} w={110} h={62} uid={uid} />
                {/* flush-ground stump and a raked ring of chips */}
                <ellipse cx="178" cy="233" rx="66" ry="13" fill="#6B5237" filter={`url(#turf-${uid})`} />
                <ellipse cx="178" cy="232" rx="50" ry="9" fill="#8C6C49" filter={`url(#turf-${uid})`} />
                <ellipse cx="178" cy="231" rx="20" ry="4.5" fill="#B99368" />
                <ellipse cx="178" cy="231" rx="12" ry="2.6" fill="none" stroke="#7A5A3A" strokeWidth="0.8" />
                <g stroke="#9DB57A" strokeWidth="1.2" opacity="0.35">
                  {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                    <line key={i} x1={-10 + i * 64} y1="256" x2={60 + i * 64} y2="244" />
                  ))}
                </g>
              </g>
            ) : (
              <Scene kind={kind} uid={uid} />
            )}

            {/* lens: low sun, vignette, grain */}
            <rect width={VB.w} height={VB.h} fill={`url(#sun-${uid})`} />
            <rect width={VB.w} height={VB.h} filter={`url(#grain-${uid})`} opacity="0.55" />
          </g>
        )}
        <rect width={VB.w} height={VB.h} fill={`url(#vig-${uid})`} />

        {/* Estimator markup */}
        {markup && !after && (
          <g filter={`url(#ink-${uid})`}>
            <ellipse cx={m.cx} cy={m.cy} rx={m.rx} ry={m.ry} fill={ring} fillOpacity="0.06" stroke={ring} strokeWidth="2.6" />
            <ellipse cx={m.cx} cy={m.cy} rx={m.rx + 5} ry={m.ry + 5} fill="none" stroke={ring} strokeWidth="1" strokeDasharray="2 5" opacity="0.8" />
            <line x1={sx} y1={sy} x2={ex} y2={ey} stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
            <polygon
              points={`${ex},${ey} ${ex - Math.cos(head - 0.42) * 9},${ey - Math.sin(head - 0.42) * 9} ${ex - Math.cos(head + 0.42) * 9},${ey - Math.sin(head + 0.42) * 9}`}
              fill="#FFFFFF"
            />
            {/* hazard tag */}
            <g transform={`translate(${m.tx - tagW(m.hazard) / 2}, ${m.ty - 8})`}>
              <rect width={tagW(m.hazard)} height="17" rx="3.5" fill={ring} />
              <text x={tagW(m.hazard) / 2} y="12" textAnchor="middle" fontSize="9.2" fontWeight="700" letterSpacing="0.5" fill={m.tone === "red" ? "#FFFFFF" : "#1B1403"}>{m.hazard}</text>
            </g>
            {/* DBH tag sits on the ring */}
            {dbh && (
              <g transform={`translate(${m.cx - tagW(dbh) / 2}, ${m.cy + m.ry - 8})`}>
                <rect width={tagW(dbh)} height="17" rx="3.5" fill="#091A10" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="0.75" />
                <text x={tagW(dbh) / 2} y="12" textAnchor="middle" fontSize="9.2" fontWeight="700" letterSpacing="0.5" fill="#FFFFFF">{dbh}</text>
              </g>
            )}
          </g>
        )}

        {/* Camera stamp */}
        <g>
          <rect x="8" y="236" width={after ? 58 : stamp.length * 5.6 + 14} height="16" rx="3.5" fill="#091A10" opacity="0.78" />
          <text x="15" y="247.3" fontSize="9" fontWeight="600" fill="#FFFFFF" letterSpacing="0.3">
            {after ? "AFTER ✓" : stamp}
          </text>
        </g>
      </g>
    </svg>
  );
}
