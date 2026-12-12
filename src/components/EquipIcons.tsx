import type { EquipId } from "@/lib/data";

// Flat fleet illustrations: one emerald, one orange, deep pine for rubber and steel, warm gray for metalwork.
const EM = "#146C43";
const PINE = "#0C2B1E";
const OR = "#E07A2E";
const GRAY = "#C9D1CC";
const PALE = "#EEF2EF";

function Wheel({ cx, cy, r = 7 }: { cx: number; cy: number; r?: number }) {
  return (
    <>
      <circle cx={cx} cy={cy} r={r} fill={PINE} />
      <circle cx={cx} cy={cy} r={r * 0.4} fill={GRAY} />
    </>
  );
}

function Track({ x, y, w, h = 11 }: { x: number; y: number; w: number; h?: number }) {
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={PINE} />
      {[0.2, 0.5, 0.8].map((f) => <circle key={f} cx={x + w * f} cy={y + h / 2} r={h * 0.24} fill={GRAY} />)}
    </>
  );
}

const ART: Record<EquipId, React.ReactNode> = {
  bucket: (
    <>
      {/* boom, folded over the bed, with the bucket at its tip */}
      <path d="M58 30 20 12" stroke={GRAY} strokeWidth={5} strokeLinecap="round" />
      <path d="M58 30 30 22" stroke={EM} strokeWidth={4} strokeLinecap="round" />
      <rect x={10} y={4} width={15} height={14} rx={2} fill="#fff" stroke={PINE} strokeWidth={2} />
      {/* bed and cab */}
      <rect x={6} y={32} width={56} height={15} rx={2} fill={EM} />
      <path d="M62 24h16l10 10v13H62Z" fill="#fff" stroke={PINE} strokeWidth={2} strokeLinejoin="round" />
      <path d="M67 28h9l6 7H67Z" fill={GRAY} />
      <rect x={52} y={26} width={10} height={8} rx={1.5} fill={PINE} />
      <rect x={4} y={46} width={86} height={4} rx={2} fill={PINE} />
      <Wheel cx={20} cy={52} />
      <Wheel cx={36} cy={52} />
      <Wheel cx={76} cy={52} />
    </>
  ),
  spider: (
    <>
      {/* articulated boom */}
      <path d="M36 40 22 14 66 10" fill="none" stroke={OR} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M36 40 26 22" stroke={PINE} strokeWidth={2} strokeLinecap="round" />
      <rect x={62} y={4} width={16} height={14} rx={2} fill="#fff" stroke={PINE} strokeWidth={2} />
      {/* outrigger legs */}
      <path d="M30 42 10 56M58 42 84 56" stroke={PINE} strokeWidth={3} strokeLinecap="round" />
      <path d="M5 57h10M79 57h10" stroke={PINE} strokeWidth={3} strokeLinecap="round" />
      <rect x={26} y={36} width={36} height={11} rx={3} fill={OR} />
      <Track x={24} y={47} w={40} />
    </>
  ),
  chipper: (
    <>
      {/* discharge chute */}
      <path d="M50 30V12h-22v7h14v11Z" fill={EM} />
      <path d="M28 12h-5l2 7h3Z" fill={PINE} />
      {/* body and infeed hopper */}
      <rect x={30} y={28} width={34} height={20} rx={3} fill={EM} />
      <path d="M64 30h14l8 -5v22l-8 -4H64Z" fill={PINE} />
      <rect x={36} y={33} width={12} height={6} rx={1.5} fill={PALE} />
      {/* tongue and hitch */}
      <path d="M30 44H10" stroke={PINE} strokeWidth={3} strokeLinecap="round" />
      <circle cx={8} cy={44} r={3} fill={GRAY} stroke={PINE} strokeWidth={2} />
      <Wheel cx={50} cy={51} r={8} />
    </>
  ),
  skid: (
    <>
      {/* cab cage */}
      <path d="M40 16h22l6 20H36Z" fill="#fff" stroke={PINE} strokeWidth={2} strokeLinejoin="round" />
      <path d="M44 20h15l3.5 12H41.5Z" fill={GRAY} />
      {/* body, lift arm, bucket */}
      <rect x={30} y={34} width={44} height={13} rx={3} fill={OR} />
      <path d="M62 22 28 34" stroke={OR} strokeWidth={5} strokeLinecap="round" />
      <path d="M8 34h18l4 14H14Z" fill={PINE} />
      <path d="M8 34 4 46h10" fill="none" stroke={PINE} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      <Track x={28} y={46} w={48} />
    </>
  ),
  grinder: (
    <>
      {/* handle bar */}
      <path d="M62 30 84 14h6" fill="none" stroke={PINE} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      {/* engine body */}
      <rect x={34} y={26} width={32} height={20} rx={3} fill={EM} />
      <rect x={40} y={20} width={14} height={7} rx={1.5} fill={PINE} />
      <rect x={52} y={31} width={9} height={6} rx={1.5} fill={PALE} />
      {/* cutter arm and toothed wheel */}
      <path d="M36 36 20 42" stroke={EM} strokeWidth={6} strokeLinecap="round" />
      <circle cx={17} cy={44} r={11} fill={PINE} />
      <circle cx={17} cy={44} r={11} fill="none" stroke={GRAY} strokeWidth={3} strokeDasharray="3 4.68" />
      <circle cx={17} cy={44} r={3.5} fill={OR} />
      <Wheel cx={46} cy={52} />
      <Wheel cx={62} cy={52} />
    </>
  ),
};

/** `mini` crops in on the machine so it still reads in an 18px row glyph. */
export function EquipIcon({ id, className, mini }: { id: EquipId; className?: string; mini?: boolean }) {
  return (
    <svg viewBox={mini ? "2 0 92 62" : "0 0 96 64"} className={className} aria-hidden fill="none">
      {!mini && <path d="M2 60.5h92" stroke={GRAY} strokeWidth={1.5} strokeLinecap="round" />}
      {ART[id]}
    </svg>
  );
}
