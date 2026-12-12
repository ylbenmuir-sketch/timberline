"use client";

import { Download, RefreshCw } from "lucide-react";
import { TODAY } from "@/lib/data";
import { useStore, useWork } from "@/lib/store";
import { bookkeeperCsv } from "@/lib/work";
import { Btn, CARD, cx } from "./ui";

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
    <section className={cx(CARD, "flex items-center gap-4 py-2 pl-5 pr-3", className)} aria-label="Accounting sync" data-testid="accounting-sync">
      <p className="num flex min-w-0 flex-1 items-baseline gap-2.5 whitespace-nowrap text-[13px]">
        <span className="text-[11px] font-medium uppercase tracking-[0.07em] text-faint">Accounting Sync</span>
        <span className="font-semibold text-ink">QuickBooks Online</span>
        <span className="text-faint">·</span>
        <span className="text-muted">One-way push</span>
        <span className="text-faint">·</span>
        <span className="text-muted" data-testid="qbo-last-sync">Last synced {qbo.lastSync}</span>
        {fresh.length > 0 && <span className="font-medium text-amber-ink" data-testid="qbo-pending">· {fresh.length} newly paid to push</span>}
      </p>
      <Btn size="sm" onClick={sync}><RefreshCw className="size-3.5" />Sync Paid Invoices</Btn>
      <Btn size="sm" onClick={download}><Download className="size-3.5" />Export Bookkeeper CSV</Btn>
    </section>
  );
}
