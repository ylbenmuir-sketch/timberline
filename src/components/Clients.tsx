"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Search } from "lucide-react";
import { usd } from "@/lib/data";
import { useStore, useWork } from "@/lib/store";
import { nextUp, searchClient } from "@/lib/work";
import { Avatar, Card, Pill, ROW, ROWS, Th } from "./ui";

export function SearchInput({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <label className="flex h-9 w-full max-w-[340px] items-center gap-2.5 rounded-lg bg-white px-3.5 text-[13px] ring-1 ring-line transition focus-within:ring-2 focus-within:ring-forest/40">
      <Search className="size-4 shrink-0 text-faint" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} className="h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-faint" />
    </label>
  );
}

export function Clients() {
  const { openClient } = useStore();
  const { clients } = useWork();
  const [query, setQuery] = useState("");
  const q = query.toLowerCase().trim();
  const rows = q ? clients.filter((c) => searchClient(c, q)) : clients;
  const owing = clients.filter((c) => c.balance > 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <SearchInput value={query} onChange={setQuery} placeholder="Name, address, phone, gate…" label="Search clients" />
        <dl className="num flex items-center gap-5 whitespace-nowrap text-[13px]">
          <div className="flex items-baseline gap-1.5"><dd className="font-semibold">{rows.length}</dd><dt className="text-muted">clients</dt></div>
          <div className="flex items-baseline gap-1.5"><dd className="font-semibold">{usd(clients.reduce((s, c) => s + c.lifetime, 0))}</dd><dt className="text-muted">booked &amp; billed</dt></div>
          {owing.length > 0 && <div className="flex items-baseline gap-1.5"><dd className="font-semibold text-over">{usd(owing.reduce((s, c) => s + c.balance, 0))}</dd><dt className="text-muted">owed</dt></div>}
        </dl>
      </div>

      <Card className="overflow-hidden" label="Client directory">
        <table className="w-full text-[13px]">
          <thead>
            <tr>
              <Th className="!px-3 first:!pl-5">Client</Th>
              <Th className="!px-3">Property</Th>
              <Th className="!px-3">Status / Next Up</Th>
              <Th className="!px-3" right>Balance Due</Th>
              <Th className="!px-3" right>Lifetime</Th>
              <Th className="!px-3">Last Activity</Th>
            </tr>
          </thead>
          <motion.tbody key={q} variants={ROWS} initial="hidden" animate="show">
            {rows.map((c) => {
              const next = nextUp(c);
              return (
                <motion.tr
                  key={c.id}
                  variants={ROW}
                  onClick={() => openClient(c.id)}
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && openClient(c.id)}
                  className="cursor-pointer border-t border-line/70 transition-colors duration-150 hover:bg-canvas/70"
                >
                  <td className="whitespace-nowrap px-3 py-2.5 first:pl-5">
                    <div className="flex items-center gap-3">
                      <Avatar name={c.name} />
                      <div>
                        <p className="font-semibold leading-tight">{c.name}</p>
                        <p className="num mt-0.5 text-xs leading-tight text-muted">{c.phone}</p>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-muted">{c.address}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {next.item ? (
                      <span className="flex items-center gap-2">
                        <Pill tone={next.tone} dot={next.live}>{next.label}</Pill>
                        <span className="num max-w-[150px] truncate text-xs text-muted" title={next.detail}>{next.detail}</span>
                      </span>
                    ) : (
                      <span className="text-xs text-faint">{next.detail}</span>
                    )}
                  </td>
                  <td className="num whitespace-nowrap px-3 py-2.5 text-right">
                    {c.balance > 0 ? <span className="font-semibold text-over">{usd(c.balance)}</span> : <span className="text-faint">—</span>}
                  </td>
                  <td className="num whitespace-nowrap px-3 py-2.5 text-right font-medium">
                    {c.lifetime ? usd(c.lifetime) : <span className="font-normal text-faint">—</span>}
                    {c.jobs > 0 && <span className="ml-1.5 text-xs font-normal text-faint">{c.jobs} {c.jobs === 1 ? "job" : "jobs"}</span>}
                  </td>
                  <td className="num whitespace-nowrap px-3 py-2.5 text-muted">{c.lastActivity}</td>
                </motion.tr>
              );
            })}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-5 py-12 text-center text-muted">No match for “{query}”.</td></tr>
            )}
          </motion.tbody>
        </table>
      </Card>
    </div>
  );
}
