"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { MoreVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Hide secondary columns until 2xl.
 * Breakpoints use viewport width; admin sidebar eats ~16rem, so xl is still tight.
 */
export const ADMIN_COL_SECONDARY = "hidden 2xl:table-cell";

/** Extra-wide-only columns */
export const ADMIN_COL_TERTIARY = "hidden 2xl:table-cell";

/** Sticky actions column so ⋮/buttons stay reachable while scrolling horizontally. */
export const ADMIN_COL_ACTIONS =
  "sticky right-0 z-10 bg-white pl-2 shadow-[-6px_0_8px_-6px_rgba(43,38,32,0.12)] dark:bg-[#211f1c]";

export type AdminRowAction = {
  id: string;
  label: string;
  icon?: ReactNode;
  href?: string;
  onClick?: (event: React.MouseEvent) => void;
  variant?: "default" | "outline" | "destructive" | "ghost";
  disabled?: boolean;
  title?: string;
  external?: boolean;
  className?: string;
  /** Prefer icon-only on desktop inline row (label still used in menu) */
  iconOnly?: boolean;
};

type AdminRowActionsProps = {
  actions: Array<AdminRowAction | false | null | undefined>;
  className?: string;
  /** Breakpoint: below this, collapse into ⋮ menu. Default 2xl. */
  collapseBelow?: "sm" | "md" | "lg" | "xl" | "2xl";
  menuLabel?: string;
};

const COLLAPSE_VISIBILITY: Record<
  NonNullable<AdminRowActionsProps["collapseBelow"]>,
  { desktop: string; mobile: string }
> = {
  sm: { desktop: "hidden sm:flex", mobile: "relative sm:hidden" },
  md: { desktop: "hidden md:flex", mobile: "relative md:hidden" },
  lg: { desktop: "hidden lg:flex", mobile: "relative lg:hidden" },
  xl: { desktop: "hidden xl:flex", mobile: "relative xl:hidden" },
  "2xl": { desktop: "hidden 2xl:flex", mobile: "relative 2xl:hidden" },
};

const MENU_MIN_WIDTH = 168;
const MENU_GAP = 4;
const VIEWPORT_PAD = 8;

type MenuCoords = { top: number; left: number };

function clampMenuPosition(
  buttonRect: DOMRect,
  menuWidth: number,
  menuHeight: number
): MenuCoords {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let left = buttonRect.right - menuWidth;
  left = Math.min(left, vw - menuWidth - VIEWPORT_PAD);
  left = Math.max(VIEWPORT_PAD, left);

  const spaceBelow = vh - buttonRect.bottom - VIEWPORT_PAD;
  const spaceAbove = buttonRect.top - VIEWPORT_PAD;
  const openBelow =
    spaceBelow >= menuHeight || spaceBelow >= spaceAbove || spaceAbove < menuHeight;

  let top = openBelow
    ? buttonRect.bottom + MENU_GAP
    : buttonRect.top - menuHeight - MENU_GAP;

  top = Math.min(top, vh - menuHeight - VIEWPORT_PAD);
  top = Math.max(VIEWPORT_PAD, top);

  return { top, left };
}

export function AdminRowActions({
  actions,
  className,
  collapseBelow = "2xl",
  menuLabel = "Actions",
}: AdminRowActionsProps) {
  const items = actions.filter(Boolean) as AdminRowAction[];
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const [mounted, setMounted] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;

    const buttonRect = button.getBoundingClientRect();
    const menuRect = menuRef.current?.getBoundingClientRect();
    const menuWidth = menuRect?.width || MENU_MIN_WIDTH;
    const menuHeight = menuRect?.height || items.length * 40 + 8;

    setCoords(clampMenuPosition(buttonRect, menuWidth, menuHeight));
  }, [items.length]);

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    updatePosition();
  }, [open, updatePosition]);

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
    // Capture scroll from any overflow ancestor (table, page, etc.)
    window.addEventListener("scroll", onReposition, true);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, updatePosition]);

  if (items.length === 0) return null;

  const { desktop: desktopVisibility, mobile: mobileVisibility } =
    COLLAPSE_VISIBILITY[collapseBelow];

  const renderAction = (action: AdminRowAction, mode: "inline" | "menu") => {
    const content =
      mode === "menu" ? (
        <span className="flex items-center gap-2">
          {action.icon}
          <span>{action.label}</span>
        </span>
      ) : action.iconOnly && action.icon ? (
        action.icon
      ) : (
        <>
          {action.icon}
          {(!action.iconOnly || !action.icon) && (
            <span className={action.icon ? "ml-1" : undefined}>{action.label}</span>
          )}
        </>
      );

    const sharedClassName = cn(
      mode === "menu"
        ? cn(
            "flex w-full items-center rounded-md px-3 py-2 text-left text-sm transition-colors",
            action.variant === "destructive"
              ? "text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
              : "text-[#211f1c] hover:bg-brand-sweet-bianca/40 dark:text-white dark:hover:bg-white/10",
            action.disabled && "pointer-events-none opacity-50"
          )
        : "text-xs",
      action.className
    );

    if (action.href) {
      return (
        <Link
          key={action.id}
          href={action.href}
          target={action.external ? "_blank" : undefined}
          rel={action.external ? "noopener noreferrer" : undefined}
          title={action.title || action.label}
          onClick={(event) => {
            event.stopPropagation();
            setOpen(false);
            action.onClick?.(event);
          }}
          className={mode === "menu" ? "block" : undefined}
        >
          {mode === "menu" ? (
            <span className={sharedClassName}>{content}</span>
          ) : (
            <Button
              type="button"
              variant={action.variant === "destructive" ? "destructive" : action.variant || "outline"}
              size="sm"
              className={sharedClassName}
              disabled={action.disabled}
              tabIndex={-1}
            >
              {content}
            </Button>
          )}
        </Link>
      );
    }

    if (mode === "menu") {
      return (
        <button
          key={action.id}
          type="button"
          title={action.title || action.label}
          disabled={action.disabled}
          className={sharedClassName}
          onClick={(event) => {
            event.stopPropagation();
            setOpen(false);
            action.onClick?.(event);
          }}
        >
          {content}
        </button>
      );
    }

    return (
      <Button
        key={action.id}
        type="button"
        variant={action.variant === "destructive" ? "destructive" : action.variant || "outline"}
        size="sm"
        className={sharedClassName}
        disabled={action.disabled}
        title={action.title || action.label}
        onClick={(event) => {
          event.stopPropagation();
          action.onClick?.(event);
        }}
      >
        {content}
      </Button>
    );
  };

  const menu =
    open && mounted
      ? createPortal(
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            style={{
              position: "fixed",
              top: coords?.top ?? -9999,
              left: coords?.left ?? -9999,
              visibility: coords ? "visible" : "hidden",
            }}
            className="z-[200] min-w-[10.5rem] rounded-md border border-brand-champagne/25 bg-white p-1 shadow-[0_20px_55px_rgba(43,38,32,0.18)] dark:border-white/10 dark:bg-[#282521]"
            onClick={(event) => event.stopPropagation()}
          >
            {items.map((action) => renderAction(action, "menu"))}
          </div>,
          document.body
        )
      : null;

  return (
    <div
      ref={rootRef}
      className={cn("admin-row-actions", className)}
      onClick={(event) => event.stopPropagation()}
    >
      <div className={cn("items-center justify-end gap-1 sm:gap-2", desktopVisibility)}>
        {items.map((action) => renderAction(action, "inline"))}
      </div>

      <div className={cn(mobileVisibility, "flex justify-end")}>
        <Button
          ref={buttonRef}
          type="button"
          variant="outline"
          size="sm"
          className="h-8 w-8 px-0 border-brand-champagne/30 dark:border-white/15"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={menuLabel}
          onClick={(event) => {
            event.stopPropagation();
            setOpen((prev) => !prev);
          }}
        >
          <MoreVertical className="h-4 w-4" />
        </Button>
        {menu}
      </div>
    </div>
  );
}
