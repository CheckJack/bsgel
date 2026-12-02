"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Plus } from "lucide-react";

type AdminUser = {
  id: string;
  name: string | null;
  email: string;
  image?: string | null;
};

function initials(user: AdminUser) {
  const base = (user.name || user.email || "?").trim();
  const parts = base.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] || ""}${parts[1]![0] || ""}`.toUpperCase();
  }
  return base.slice(0, 2).toUpperCase() || "?";
}

function Avatar({
  user,
  size = "sm",
  className = "",
}: {
  user: AdminUser;
  size?: "sm" | "md";
  className?: string;
}) {
  const dim = size === "sm" ? "h-7 w-7 text-[10px]" : "h-8 w-8 text-[11px]";
  const label = user.name || user.email;
  if (user.image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={user.image}
        alt={label}
        title={label}
        className={`${dim} rounded-full object-cover ring-2 ring-white dark:ring-[#211f1c] ${className}`}
      />
    );
  }
  return (
    <span
      title={label}
      className={`inline-flex ${dim} items-center justify-center rounded-full bg-pink-900/90 font-semibold text-white ring-2 ring-white dark:bg-brand-sweet-bianca/90 dark:text-[#211f1c] dark:ring-[#211f1c] ${className}`}
    >
      {initials(user)}
    </span>
  );
}

const MENU_WIDTH = 224;
const MENU_MAX_HEIGHT = 192;

export function AdminTodosAssigneePicker({
  admins,
  value,
  disabled,
  unassignedLabel,
  onChange,
}: {
  admins: AdminUser[];
  value: string[];
  disabled?: boolean;
  unassignedLabel: string;
  onChange: (ids: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(
    null
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    setMounted(true);
  }, []);

  const selected = value
    .map((id) => admins.find((a) => a.id === id))
    .filter(Boolean) as AdminUser[];

  const updatePosition = useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const menuHeight = menuRef.current?.offsetHeight || MENU_MAX_HEIGHT;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < menuHeight + 8 && rect.top > spaceBelow;
    const top = openUp
      ? Math.max(8, rect.top - menuHeight - 6)
      : Math.min(window.innerHeight - menuHeight - 8, rect.bottom + 6);
    let left = rect.left;
    if (left + MENU_WIDTH > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - MENU_WIDTH - 8);
    }
    setCoords({ top, left });
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    updatePosition();
  }, [open, updatePosition, selected.length, admins.length]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (rootRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    const onReposition = () => updatePosition();

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, updatePosition]);

  const toggle = (id: string) => {
    onChange(
      value.includes(id) ? value.filter((x) => x !== id) : [...value, id]
    );
  };

  const menu =
    mounted &&
    open &&
    coords &&
    createPortal(
      <div
        ref={menuRef}
        id={menuId}
        role="listbox"
        aria-multiselectable
        style={{
          position: "fixed",
          top: coords.top,
          left: coords.left,
          width: MENU_WIDTH,
          zIndex: 80,
        }}
        className="max-h-48 overflow-y-auto rounded-md border border-brand-champagne/25 bg-white p-2 shadow-lg dark:border-white/10 dark:bg-[#211f1c]"
      >
        {admins.length === 0 ? (
          <p className="px-1.5 py-2 text-xs text-brand-champagne">—</p>
        ) : (
          admins.map((a) => {
            const checked = value.includes(a.id);
            return (
              <label
                key={a.id}
                className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1.5 text-xs hover:bg-brand-sweet-bianca/40 dark:hover:bg-white/10"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(a.id)}
                  className="rounded border-brand-champagne/40"
                />
                <Avatar user={a} size="sm" className="!ring-0" />
                <span className="min-w-0 truncate text-[#211f1c] dark:text-white">
                  {a.name || a.email}
                </span>
              </label>
            );
          })
        )}
      </div>,
      document.body
    );

  return (
    <div ref={rootRef} className="flex min-w-0 items-center">
      <div className="flex items-center">
        {selected.length === 0 ? (
          <span className="mr-1 text-[11px] text-brand-champagne">
            {unassignedLabel}
          </span>
        ) : (
          <div className="flex items-center -space-x-2">
            {selected.slice(0, 4).map((user) => (
              <Avatar key={user.id} user={user} />
            ))}
            {selected.length > 4 ? (
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-brand-champagne/20 text-[10px] font-semibold text-[#211f1c] ring-2 ring-white dark:text-white dark:ring-[#211f1c]">
                +{selected.length - 4}
              </span>
            ) : null}
          </div>
        )}
        <button
          ref={buttonRef}
          type="button"
          disabled={disabled}
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          aria-label={unassignedLabel}
          onClick={() => setOpen((o) => !o)}
          className="ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-dashed border-brand-champagne/40 text-brand-champagne transition-colors hover:border-pink-900 hover:text-pink-900 focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 disabled:opacity-50 dark:hover:border-brand-sweet-bianca dark:hover:text-brand-sweet-bianca"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
      {menu}
    </div>
  );
}
