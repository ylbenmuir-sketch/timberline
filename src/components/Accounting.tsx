"use client";

import { BookOpenCheck, Download, RefreshCw } from "lucide-react";
import { TODAY } from "@/lib/data";
import { useStore, useWork } from "@/lib/store";
import { bookkeeperCsv } from "@/lib/work";
import { Btn, CARD, IconTile, cx } from "./ui";

/**
 * The books: paid invoices are pushed one way into QuickBooks Online, and the bookkeeper can pull
 * a CSV of finished jobs. Nothing is ever read back or overwritten from the accounting side.
 */
export function AccountingSync({ className }: { className?: string }) {
  const { qbo, syncQbo, toast } = useStore();
  const { work } = useWork();
  const fresh = work.filter((w) => w.payment === "paid" && !qbo.syncedIds.includes(w.id));

  const sync = () => {
    syncQbo(fresh.map((w) => w.id));
    toast(fresh.length ? `Pushed ${fresh.length} paid ${fresh.length === 1 ? "invoice" : "invoices"} to QuickBooks Online` : "QuickBooks Online is up to date", fresh.length ? "ok" : "info");
  };
  const download = () => {
    const { csv, rows } = bookkeeperCsv(work);
    const name = `ridgeway-bookkeeper-${TODAY.date.toLowerCase().replace(" ", "-")}.csv`;
    // The BOM keeps Excel from mangling the en dash in "Dec 7 – 11".
    const url = URL.createObjectURL(new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Exported ${rows} finished jobs · ${name}`);
  };

  return (
    <section className={cx(CARD, "flex flex-wrap items-center gap-x-4 gap-y-3 py-3 pl-4 pr-3 md:flex-nowrap md:py-2.5", className)} aria-label="Accounting sync" data-testid="accounting-sync">
      <IconTile tone="green"><BookOpenCheck /></IconTile>
      <div className="min-w-0 flex-1 leading-tight max-md:basis-[calc(100%-52px)]">
        <p className="flex items-center gap-2 whitespace-nowrap text-sm font-semibold">
          Accounting sync
          <span className="inline-flex items-center gap-1.5 rounded-full bg-tint px-2 py-0.5 text-[11px] font-semibold text-emerald"><span className="size-1.5 rounded-full bg-emerald" />QuickBooks Online</span>
        </p>
        <p className="num mt-1 flex flex-wrap items-baseline gap-x-2 text-xs text-muted md:flex-nowrap md:truncate md:whitespace-nowrap">
          <span>One-way push</span>
          <span className="text-faint">·</span>
          <span data-testid="qbo-last-sync">Last synced {qbo.lastSync}</span>
          {fresh.length > 0 && <span className="font-medium text-amber-ink" data-testid="qbo-pending">· {fresh.length} newly paid to push</span>}
        </p>
      </div>
      <Btn size="md" className="max-md:flex-1" onClick={sync}><RefreshCw className="size-4" />Sync paid invoices</Btn>
      <Btn size="md" className="max-md:flex-1" onClick={download}><Download className="size-4" />Export CSV</Btn>
    </section>
  );
}
