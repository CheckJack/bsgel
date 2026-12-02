"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Eye } from "lucide-react";
import type { ShopAiViewAs } from "@/lib/shop-ai/profile";
import type { ShopAiCopy } from "@/components/shop-ai/i18n";
import { cn } from "@/lib/utils";

type ViewAsState = ShopAiViewAs["state"];
const STATES: ViewAsState[] = ["guest", "customer", "pending", "approved", "rejected"];

export function needsCertification(state: ViewAsState) {
  return state === "pending" || state === "approved" || state === "rejected";
}

export function viewAsLabel(viewAs: ShopAiViewAs, copy: ShopAiCopy, certifications: { id: string; name: string }[]) {
  const state = copy.viewAs.states[viewAs.state];
  if (!needsCertification(viewAs.state)) return state;
  const cert = certifications.find((c) => c.id === viewAs.certificationId) ?? certifications[0];
  return cert ? `${state} · ${cert.name}` : state;
}

function Option({
  selected,
  label,
  onSelect,
}: {
  selected: boolean;
  label: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition-colors",
        selected ? "bg-[#f3f0ec] font-medium text-[#211f1c]" : "text-[#4a453f] hover:bg-[#f8f6f3]"
      )}
    >
      <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
        {selected ? <Check className="h-3.5 w-3.5" strokeWidth={2} /> : null}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  );
}

/** Admin-only switch to preview the assistant as another kind of shopper. */
export function ShopAiViewAsMenu({
  copy,
  value,
  certifications,
  onChange,
}: {
  copy: ShopAiCopy;
  value: ShopAiViewAs | null;
  certifications: { id: string; name: string }[];
  onChange: (value: ShopAiViewAs | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  const certificationId = value?.certificationId ?? certifications[0]?.id ?? null;

  const pickState = (state: ViewAsState) =>
    onChange({ state, certificationId: needsCertification(state) ? certificationId : null });

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={copy.viewAs.button}
        aria-haspopup="menu"
        aria-expanded={open}
        title={copy.viewAs.button}
        className={cn(
          "inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors",
          value
            ? "bg-brand-sweet-bianca/70 text-[#211f1c] hover:bg-brand-sweet-bianca"
            : "text-[#6b6358] hover:bg-[#f3f0ec] hover:text-[#211f1c]"
        )}
      >
        <Eye className="h-4 w-4" strokeWidth={1.75} />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-full z-10 mt-1.5 w-64 rounded-xl border border-[#ebe6df] bg-white p-1.5 shadow-[0_16px_40px_rgba(33,31,28,0.16)]"
        >
          <div className="px-2.5 pb-1.5 pt-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-brand-champagne">
              {copy.viewAs.title}
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-[#8a8175]">{copy.viewAs.hint}</p>
          </div>

          <Option selected={!value} label={copy.viewAs.states.admin} onSelect={() => onChange(null)} />
          {STATES.map((state) => (
            <Option
              key={state}
              selected={value?.state === state}
              label={copy.viewAs.states[state]}
              onSelect={() => pickState(state)}
            />
          ))}

          {value && needsCertification(value.state) && certifications.length ? (
            <div className="mt-1.5 border-t border-[#f1ede7] pt-1.5">
              <p className="px-2.5 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#a39a8e]">
                {copy.viewAs.certification}
              </p>
              {certifications.map((cert) => (
                <Option
                  key={cert.id}
                  selected={certificationId === cert.id}
                  label={cert.name}
                  onSelect={() => onChange({ state: value.state, certificationId: cert.id })}
                />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
