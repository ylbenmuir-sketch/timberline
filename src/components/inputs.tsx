"use client";

import { useEffect, useId, useRef, useState, type InputHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { MapPin } from "lucide-react";
import { ADDRESS_SOURCE, formatPhone, localSuggestions, remoteSuggestions } from "@/lib/address";
import { cx } from "./ui";

type Base = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type">;

/** Every phone field in the app: digits format live as `615-555-0000`. */
export function PhoneInput({ value, onChange, className, placeholder = "615-555-0000", ...rest }: Base & { value: string; onChange: (v: string) => void }) {
  return (
    <input
      {...rest}
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      maxLength={14}
      value={value}
      onChange={(e) => onChange(formatPhone(e.target.value))}
      placeholder={placeholder}
      className={cx("num", className)}
    />
  );
}

interface Box {
  left: number;
  top: number;
  width: number;
}

/**
 * Street-address field with a suggestion list that opens as you type. Local Tennessee streets
 * answer instantly; live geocoding results join them about a quarter second later.
 */
export function AddressAutocomplete({ value, onChange, className, ...rest }: Base & { value: string; onChange: (v: string) => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState<Box | null>(null);
  const [active, setActive] = useState(-1);
  /** Live results, tagged with the text they answer so a slow reply never shows under newer typing. */
  const [remote, setRemote] = useState<{ q: string; items: string[] }>({ q: "", items: [] });

  const q = value.trim();
  const searchable = open && q.length >= 3;

  useEffect(() => {
    if (!searchable) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      remoteSuggestions(q, ctl.signal).then((items) => {
        if (!ctl.signal.aborted) setRemote({ q, items });
      });
    }, 250);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q, searchable]);

  // The list is positioned from the field's place on screen; if the page moves under it, close it.
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  const local = q.length >= 2 ? localSuggestions(q, 5) : [];
  const live = remote.q === q ? remote.items : [];
  const seen = new Set<string>();
  const items = [...local.slice(0, live.length ? 3 : 5), ...live].filter((s) => {
    const k = s.toLowerCase();
    if (seen.has(k) || k === q.toLowerCase()) return false;
    seen.add(k);
    return true;
  }).slice(0, 6);
  const showing = open && items.length > 0 && box !== null;

  const place = () => {
    const r = input.current?.getBoundingClientRect();
    if (r) setBox({ left: r.left, top: r.bottom + 4, width: Math.max(r.width, 300) });
  };
  const pick = (s: string) => {
    onChange(s);
    setOpen(false);
    setActive(-1);
  };

  return (
    <>
      <input
        {...rest}
        ref={input}
        type="text"
        role="combobox"
        aria-expanded={showing}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={showing && active >= 0 ? `${id}-${active}` : undefined}
        autoComplete="off"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
          place();
        }}
        onFocus={() => {
          if (q.length >= 2) {
            setOpen(true);
            place();
          }
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (!showing) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (e.key === "ArrowDown" ? (a + 1) % items.length : a <= 0 ? items.length - 1 : a - 1));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            pick(items[active]);
          } else if (e.key === "Escape") {
            e.stopPropagation();
            setOpen(false);
          }
        }}
        className={className}
      />
      {showing &&
        createPortal(
          <ul
            id={`${id}-list`}
            role="listbox"
            aria-label="Address suggestions"
            data-testid="address-suggestions"
            style={{ left: Math.max(8, Math.min(box.left, window.innerWidth - box.width - 8)), top: box.top, width: box.width }}
            className="fixed z-[80] overflow-hidden rounded-[10px] border border-line bg-white py-1 shadow-pop"
          >
            {items.map((s, i) => {
              const [street, ...area] = s.split(", ");
              return (
                <li
                  key={s}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  // Keep focus in the field so the click lands before the list closes.
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(s)}
                  className={cx("flex cursor-pointer items-center gap-2.5 px-3 py-2 text-[13px] leading-tight", i === active && "bg-canvas")}
                >
                  <MapPin className="size-3.5 shrink-0 text-faint" strokeWidth={2} />
                  <span className="num min-w-0 flex-1 truncate">
                    <span className="font-medium text-ink">{street}</span>
                    {area.length > 0 && <span className="text-muted">, {area.join(", ")}</span>}
                  </span>
                </li>
              );
            })}
            <li aria-hidden className="border-t border-line px-3 pb-0.5 pt-1.5 text-[10.5px] text-faint">Suggestions · {ADDRESS_SOURCE}</li>
          </ul>,
          document.body,
        )}
    </>
  );
}
