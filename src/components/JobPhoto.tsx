import type { PhotoKind } from "@/lib/data";
import { cx } from "./ui";

// Job photo cards in the same drafting language as the site plan: ink line on warm paper,
// a dashed canopy outline, one stamped caption. Before shows the tree; after shows what the crew left.

const INK = "#3A3D3A";
const FAINT = "#8A8A84";
const FOREST = "#1F4D35";
const GROUND = 150;

function House() {
  return (
    <g fill="#EAE6DA" stroke={INK} strokeWidth={1.5} strokeLinejoin="round">
      <path d={`M22 ${GROUND}V96H128V${GROUND}Z`} />
      <path d="M14 98L75 60L136 98Z" />
      <g fill="#FBFAF6" strokeWidth={1.1}>
        <rect x={40} y={112} width={20} height={22} />
        <rect x={90} y={112} width={20} height={38} />
      </g>
    </g>
  );
}

/** The standing tree, drawn for its kind. Pruned jobs keep the tree and lose the limb. */
function Tree({ kind, ghost, pruned }: { kind: PhotoKind; ghost?: boolean; pruned?: boolean }) {
  const stroke = ghost ? FAINT : FOREST;
  const dash = ghost ? "3 5" : undefined;
  const fill = ghost ? "none" : FOREST;
  const fillOpacity = ghost ? 0 : 0.08;
  const x = kind === "limb" ? 168 : 214;
  return (
    <g stroke={stroke} strokeWidth={ghost ? 1.1 : 1.5} strokeDasharray={dash} strokeLinecap="round" strokeLinejoin="round" fill="none">
      {!ghost && <path d={`M${x - 5} ${GROUND}L${x - 3} 96M${x + 5} ${GROUND}L${x + 3} 96`} stroke={INK} />}
      {kind === "pine" ? (
        <path d={`M${x} 22L${x - 22} 62H${x - 12}L${x - 30} 96H${x + 30}L${x + 12} 62H${x + 22}Z`} fill={fill} fillOpacity={fillOpacity} />
      ) : kind === "ash" ? (
        <>
          <path d={`M${x} 96V40M${x} 78L${x - 26} 50M${x} 70L${x + 28} 44M${x} 56L${x - 16} 30M${x} 50L${x + 14} 26`} stroke={ghost ? FAINT : INK} />
          <circle cx={x} cy={56} r={44} strokeDasharray="3 5" stroke={ghost ? FAINT : FOREST} strokeWidth={1.1} />
        </>
      ) : (
        <>
          <circle cx={x} cy={62} r={kind === "oak" ? 48 : 42} fill={fill} fillOpacity={fillOpacity} />
          <path d={`M${x} 96V70M${x} 84L${x - 18} 64M${x} 78L${x + 18} 58`} stroke={ghost ? FAINT : INK} strokeWidth={1.1} />
          {kind === "limb" && !pruned && <path d={`M${x - 30} 74Q${x - 62} 60 ${x - 92} 70`} stroke={ghost ? FAINT : INK} strokeWidth={ghost ? 1.1 : 2.25} />}
        </>
      )}
    </g>
  );
}

/** `plain` drops the BEFORE / AFTER stamp, for a photo that is not half of a pair. */
export function JobPhoto({ kind, shot, caption, className, plain, captionClassName }: { kind: PhotoKind; shot: "before" | "after"; caption: string; className?: string; plain?: boolean; captionClassName?: string }) {
  const prune = kind === "limb";
  const x = prune ? 168 : 214;
  return (
    <figure className={cx("overflow-hidden rounded-lg border border-line bg-[#F1EDE3]", className)}>
      <svg viewBox="0 0 300 190" role="img" aria-label={plain ? `Photo: ${caption}` : `${shot === "before" ? "Before" : "After"} photo: ${caption}`} className="block w-full">
        <rect width={300} height={190} fill="#FBFAF6" />
        <rect y={GROUND} width={300} height={40} fill="#F1EDE3" />
        <line x1={0} y1={GROUND} x2={300} y2={GROUND} stroke={INK} strokeWidth={1.25} />
        <House />
        {shot === "before" ? (
          <Tree kind={kind} />
        ) : prune ? (
          <>
            <Tree kind={kind} pruned />
            <path d={`M${x - 30} 74Q${x - 62} 60 ${x - 92} 70`} fill="none" stroke={FAINT} strokeWidth={1.1} strokeDasharray="3 5" />
          </>
        ) : (
          <>
            <Tree kind={kind} ghost />
            {/* Flush stump and a raked chip bed */}
            <rect x={x - 7} y={GROUND - 4} width={14} height={4} fill="#EAE6DA" stroke={INK} strokeWidth={1.25} />
            <path d={`M${x - 34} ${GROUND + 9}h68M${x - 26} ${GROUND + 16}h52`} stroke={FAINT} strokeWidth={1} strokeDasharray="2 4" />
          </>
        )}
        {!plain && (
        <g>
          <rect x={10} y={10} width={shot === "before" ? 58 : 48} height={18} rx={3} fill={shot === "before" ? "#FBFAF6" : FOREST} stroke={shot === "before" ? INK : FOREST} strokeWidth={1} />
          <text x={shot === "before" ? 39 : 34} y={22.5} textAnchor="middle" fontSize={9.5} fontWeight={700} letterSpacing={1.1} fill={shot === "before" ? INK : "#FFFFFF"}>
            {shot === "before" ? "BEFORE" : "AFTER"}
          </text>
        </g>
        )}
      </svg>
      <figcaption className={cx("num truncate border-t border-line bg-white px-2.5 py-1.5 text-[11px] text-muted", captionClassName)}>{caption}</figcaption>
    </figure>
  );
}
