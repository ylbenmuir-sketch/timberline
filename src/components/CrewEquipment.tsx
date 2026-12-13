"use client";

import { useState } from "react";
import { Camera, ChevronRight, CircleCheck, ClipboardList, Flag, TriangleAlert, Truck } from "lucide-react";
import { shrinkImage } from "@/lib/address";
import { CREW_EQUIP, crewLoadOut } from "@/lib/crew";
import { CREWS, EQUIPMENT, type CrewId, type EquipId } from "@/lib/data";
import { DEMO_PHOTO, FLAG_ISSUES } from "@/lib/messages";
import { useStore } from "@/lib/store";
import { C_CARD, C_GHOST, C_INPUT, C_PINE, InFrame, Sheet, TopBar } from "./CrewUI";
import { EquipIcon } from "./EquipIcons";
import { cx } from "./ui";

// Morning loadout: the iron on today's route, whether each unit is good to roll, and a
// one-tap flag that lands on the owner's Equipment view and in the office thread.

export function CrewEquipment({ crew, setCrew }: { crew: CrewId; setCrew: (c: CrewId) => void }) {
  const { crewView } = useStore();
  const [flagging, setFlagging] = useState<EquipId | null>(null);
  const [history, setHistory] = useState(false);
  const iron = crewLoadOut(crewView.jobs, crew);
  const open = (id: EquipId) => crewView.equipFlags.filter((f) => f.equip === id && !f.cleared);
  const flagged = iron.filter((e) => open(e.id).length > 0).length;
  const lead = CREWS[crew].foreman.split(" ")[0];

  return (
    <>
      <TopBar crew={crew} setCrew={setCrew} />
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-7 pt-4" data-testid="crew-equipment">
        <p className="text-[14px] text-muted">Morning loadout</p>
        <h1 className="mt-0.5 text-[28px] font-bold leading-tight tracking-tight">Equipment</h1>

        <p className={cx("num mt-4 flex h-14 items-center gap-3 rounded-2xl px-4 text-[16px] font-semibold", flagged ? "bg-warn-tint text-amber-ink" : "bg-tint text-rail")} role="status" data-testid="equip-banner" data-state={flagged ? "flagged" : "ready"}>
          {flagged ? <TriangleAlert className="size-5 shrink-0" /> : <CircleCheck className="size-5 shrink-0 text-forest" />}
          <span className="min-w-0 flex-1">{iron.length === 0 ? "Hand tools only today" : flagged ? `${flagged} of ${iron.length} units flagged` : `All ${iron.length} units ready`}</span>
          <Truck className="size-5 shrink-0 opacity-70" />
        </p>

        <ul className="mt-3 space-y-3">
          {iron.map((e) => {
            const flags = open(e.id);
            return (
              <li key={e.id} className={cx(C_CARD, "flex items-stretch gap-4 p-3")} data-testid="equip-card" data-equip={e.id} data-state={flags.length ? "flagged" : "ready"}>
                <span className="grid w-[112px] shrink-0 place-items-center rounded-xl bg-warm px-2 py-3"><EquipIcon id={e.id} className="w-full" /></span>
                <div className="min-w-0 flex-1 py-0.5">
                  <p className="flex items-center justify-between gap-2">
                    <span className="num text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">{e.code}</span>
                    {flags.length > 0 ? (
                      <span className="flex items-center gap-1 whitespace-nowrap text-[12px] font-semibold text-amber-ink" data-testid="equip-status"><TriangleAlert className="size-3.5" />Issue flagged</span>
                    ) : (
                      <span className="flex items-center gap-1 whitespace-nowrap text-[12px] font-semibold text-forest" data-testid="equip-status"><CircleCheck className="size-3.5" />Ready</span>
                    )}
                  </p>
                  <h2 className="mt-1.5 truncate text-[18px] font-semibold leading-tight tracking-tight">{CREW_EQUIP[e.id].title}</h2>
                  <p className="num mt-1 truncate text-[14px] text-muted" data-testid="equip-detail">{flags.length > 0 ? `${flags[0].issue} · ${flags[0].at}` : CREW_EQUIP[e.id].spec}</p>
                  <button type="button" onClick={() => setFlagging(e.id)} data-testid="flag-issue" className="-ml-1 mt-1.5 flex h-9 items-center gap-2 rounded-lg px-1 text-[14px] font-semibold text-rail hover:text-forest"><Flag className="size-4" />{flags.length > 0 ? "Flag another" : "Flag issue"}</button>
                </div>
              </li>
            );
          })}
          {iron.length === 0 && <li className={cx(C_CARD, "px-4 py-8 text-center text-[14px] text-muted")}>No heavy iron assigned to Crew {crew} today.</li>}
        </ul>

        <button type="button" onClick={() => setHistory(true)} data-testid="inspection-history" className="mt-4 flex w-full items-center gap-3 border-t border-line pt-4 text-left">
          <ClipboardList className="size-5 shrink-0 text-rail" />
          <span className="min-w-0 flex-1 text-[16px] font-semibold">Inspection history</span>
          <ChevronRight className="size-5 shrink-0 text-faint" />
        </button>
      </div>

      <InFrame>
        {flagging && <FlagSheet key="flag" equip={flagging} crew={crew} onClose={() => setFlagging(null)} />}
        {history && (
          <Sheet key="history" title="Inspection history" sub={`Crew ${crew} · last 3 walkarounds`} onClose={() => setHistory(false)} testid="history-sheet">
            <ul className="mt-4 divide-y divide-line">
              {crewView.equipFlags.filter((f) => f.crew === crew).map((f) => (
                <li key={f.id} className="flex items-start gap-3 py-3" data-testid="history-flag">
                  <TriangleAlert className={cx("mt-0.5 size-4 shrink-0", f.cleared ? "text-faint" : "text-amber-ink")} />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block text-[15px] font-semibold">{CREW_EQUIP[f.equip].title} · {f.issue}</span>
                    <span className="num mt-1 block text-[13px] text-muted">Today {f.at} · {f.cleared ? "cleared by the shop" : "open with the shop"}</span>
                  </span>
                </li>
              ))}
              {[{ when: "Today 6:42 AM", who: lead }, { when: "Fri, Dec 11 · 6:38 AM", who: lead }, { when: "Thu, Dec 10 · 6:45 AM", who: lead }].map((r) => (
                <li key={r.when} className="flex items-start gap-3 py-3">
                  <CircleCheck className="mt-0.5 size-4 shrink-0 text-forest" />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block text-[15px] font-semibold">Pre-trip walkaround · passed</span>
                    <span className="num mt-1 block text-[13px] text-muted">{r.when} · {r.who} · {iron.length || EQUIPMENT.length} units</span>
                  </span>
                </li>
              ))}
            </ul>
          </Sheet>
        )}
      </InFrame>
    </>
  );
}

/** Quick-pick what is wrong with a machine. One tap and Send covers the common ones. */
function FlagSheet({ equip, crew, onClose }: { equip: EquipId; crew: CrewId; onClose: () => void }) {
  const { flagEquip, crewOnline: online, toast } = useStore();
  const e = EQUIPMENT.find((x) => x.id === equip)!;
  const [issue, setIssue] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState("");
  const [tried, setTried] = useState(false);
  const ready = !!issue || note.trim().length >= 3;

  const send = () => {
    setTried(true);
    if (!ready) return;
    flagEquip({ equip, crew, issue: issue ?? note.trim(), note: issue && note.trim() ? note.trim() : undefined, photo: photo || undefined });
    toast(online ? `${CREW_EQUIP[equip].title} flagged · office and shop alerted` : "Saved offline · flag sends when you have signal", online ? "ok" : "info");
    onClose();
  };

  return (
    <Sheet title="Flag issue" sub={`${CREW_EQUIP[equip].title} · ${e.code}`} onClose={onClose} testid="flag-sheet">
      <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="What is wrong">
        {FLAG_ISSUES.map((x) => (
          <button key={x} type="button" role="radio" aria-checked={issue === x} data-flag-issue={x} onClick={() => setIssue(issue === x ? null : x)} className={cx("flex h-14 items-center justify-center rounded-2xl px-2 text-[15px] font-semibold ring-1 ring-inset transition-colors active:scale-[0.98]", issue === x ? "bg-rail text-white ring-rail" : "bg-white text-ink ring-line-strong hover:bg-canvas")}>{x}</button>
        ))}
      </div>

      <label htmlFor="flag-note" className="mt-4 block text-[13px] font-semibold">Something else, or a note for the shop</label>
      <input id="flag-note" data-testid="flag-note" value={note} onChange={(ev) => setNote(ev.target.value)} maxLength={90} placeholder="Feed wheel slipping on big wood" autoComplete="off" className={cx(C_INPUT, "mt-2")} />

      <div className="mt-3 flex items-center gap-2">
        <label className={cx(C_GHOST, "!h-12 flex-1 cursor-pointer !text-[14px] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald")}>
          <Camera className="size-4" />Take photo
          <input
            type="file"
            accept="image/*"
            capture="environment"
            aria-label="Take a photo of the problem"
            className="sr-only"
            data-testid="flag-photo-input"
            onChange={(ev) => {
              const file = ev.target.files?.[0];
              ev.target.value = "";
              if (file) shrinkImage(file).then(setPhoto).catch(() => toast("That file could not be read as a photo", "info"));
            }}
          />
        </label>
        <button type="button" onClick={() => setPhoto(photo === DEMO_PHOTO ? "" : DEMO_PHOTO)} data-testid="flag-demo-photo" className={cx(C_GHOST, "!h-12 flex-1 !text-[14px]")}>{photo === DEMO_PHOTO ? "Remove photo" : "Use demo photo"}</button>
        {photo && <span role="img" aria-label="Attached photo" className="size-12 shrink-0 rounded-xl bg-pill bg-cover bg-center ring-2 ring-forest" style={{ backgroundImage: `url(${photo})` }} data-testid="flag-photo-preview" />}
      </div>

      <p className="mt-3 min-h-4 text-xs font-medium text-over" role="alert">{tried && !ready ? "Pick what is wrong, or type a short note" : ""}</p>
      <button type="button" onClick={send} className={cx(C_PINE, "mt-1 w-full")} data-testid="flag-send"><Flag className="size-5" />Send flag to office</button>
    </Sheet>
  );
}
