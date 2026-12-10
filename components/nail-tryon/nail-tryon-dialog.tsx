"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ArrowRight,
  Camera,
  Check,
  Download,
  Focus,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Share2,
  ShoppingBag,
  Sparkles,
  Sun,
  WandSparkles,
  X,
} from "lucide-react";
import type { NailTryOnCopy, NailTryOnErrorKey } from "@/components/nail-tryon/i18n";
import { shadeThumb, type NailTryOnProduct } from "@/components/nail-tryon/types";
import { useCart } from "@/contexts/cart-context";
import { toast } from "@/components/ui/toast";
import { COLOUR_TONE_SECTIONS } from "@/lib/colour-tones";
import { isTryOnColourName } from "@/lib/nail-tryon/eligible";
import { formatPrice } from "@/lib/utils";
import { productPath } from "@/lib/products/paths";

const MAX_CLIENT_EDGE = 1600;
const LOADING_STEP_MS = 3200;
const LOW_REMAINING = 20;

type Photo = { blob: Blob; url: string };

type TryOnPurchase = "ok" | "signin" | "certification";

type TryOnItem = {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  price: number;
  compareAt: number | null;
  outOfStock: boolean;
  purchase: TryOnPurchase;
};

type TryOnContext = {
  shade: TryOnItem;
  similar: TryOnItem[];
  companions: TryOnItem[];
  bundle: TryOnItem | null;
  remainingToday: number;
  limitReason?: "personal_limit" | "daily_limit" | null;
};

type AddState = "adding" | "added";

/** Re-encodes in the browser so phone photos upload fast and HEIC (on Safari) becomes JPEG. */
async function prepareImage(file: File): Promise<Photo> {
  const sourceUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = sourceUrl;
    });
    const scale = Math.min(1, MAX_CLIENT_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
    if (!blob) throw new Error("encode failed");
    return { blob, url: URL.createObjectURL(blob) };
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

async function dataUrlToFile(dataUrl: string, filename: string): Promise<File> {
  const blob = await (await fetch(dataUrl)).blob();
  return new File([blob], filename, { type: blob.type || "image/jpeg" });
}

/** Touch- and mouse-friendly before/after: drag or tap anywhere; the line follows the finger. */
function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  beforeLabel,
  afterLabel,
  sliderLabel,
  split,
  onSplitChange,
  onInteract,
}: {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel: string;
  afterLabel: string;
  sliderLabel: string;
  split: number;
  onSplitChange: (value: number) => void;
  onInteract?: () => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const setFromClientX = useCallback(
    (clientX: number) => {
      const el = frameRef.current;
      if (!el) return;
      const { left, width } = el.getBoundingClientRect();
      if (width <= 0) return;
      onSplitChange(Math.max(0, Math.min(100, ((clientX - left) / width) * 100)));
    },
    [onSplitChange]
  );

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragging.current = true;
    onInteract?.();
    e.currentTarget.setPointerCapture(e.pointerId);
    setFromClientX(e.clientX);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    e.preventDefault();
    setFromClientX(e.clientX);
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    dragging.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div
      ref={frameRef}
      role="slider"
      aria-label={sliderLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(split)}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") onSplitChange(Math.max(0, split - 2));
        if (e.key === "ArrowRight") onSplitChange(Math.min(100, split + 2));
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className="relative w-full touch-none select-none overflow-hidden rounded-2xl bg-gray-100"
      style={{ touchAction: "none", WebkitUserSelect: "none" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={afterUrl} alt={afterLabel} className="pointer-events-none block w-full" draggable={false} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={beforeUrl}
        alt={beforeLabel}
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
      />
      <div
        className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.15)]"
        style={{ left: `${split}%`, transform: "translateX(-50%)" }}
      >
        <span className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/80 bg-white/90 shadow-lg backdrop-blur">
          <span className="flex gap-0.5" aria-hidden>
            <span className="h-3 w-0.5 rounded-full bg-brand-black/70" />
            <span className="h-3 w-0.5 rounded-full bg-brand-black/70" />
          </span>
        </span>
      </div>
      <span className="pointer-events-none absolute left-3 top-3 z-10 rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-brand-black backdrop-blur">
        {beforeLabel}
      </span>
      <span className="pointer-events-none absolute right-3 top-3 z-10 rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-brand-black backdrop-blur">
        {afterLabel}
      </span>
    </div>
  );
}

function LoadingOverlay({ steps, cancelLabel, onCancel }: { steps: string[]; cancelLabel: string; onCancel: () => void }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), LOADING_STEP_MS);
    return () => window.clearInterval(id);
  }, [steps.length]);

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-end overflow-hidden">
      <div className="absolute inset-0 bg-white/25 backdrop-blur-[1px]" />
      <div className="nail-tryon-sweep absolute inset-y-0 -left-1/2 w-1/2" aria-hidden />
      <div className="relative z-10 mb-5 flex flex-col items-center gap-3 rounded-2xl bg-white/90 px-6 py-4 text-center shadow-lg backdrop-blur">
        <Sparkles className="h-5 w-5 animate-pulse text-brand-champagne" aria-hidden />
        <p
          key={step}
          className="nail-tryon-fade text-base font-light tracking-wide text-brand-black"
          aria-live="polite"
        >
          {steps[step]}…
        </p>
        <span className="h-0.5 w-28 overflow-hidden rounded-full bg-gray-200">
          <span className="nail-tryon-bar block h-full w-1/3 rounded-full bg-brand-black" />
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="text-[11px] font-medium uppercase tracking-wider text-gray-500 transition hover:text-brand-black"
        >
          {cancelLabel}
        </button>
      </div>
      <style>{`
        .nail-tryon-sweep { background: linear-gradient(100deg, transparent, rgba(255,255,255,0.55), transparent); animation: nailTryOnSweep 2.2s ease-in-out infinite; }
        .nail-tryon-bar { animation: nailTryOnBar 1.6s ease-in-out infinite; }
        .nail-tryon-fade { animation: nailTryOnFade 0.5s ease-out; }
        @keyframes nailTryOnSweep { from { transform: translateX(0); } to { transform: translateX(300%); } }
        @keyframes nailTryOnBar { 0% { transform: translateX(-100%); } 100% { transform: translateX(300%); } }
        @keyframes nailTryOnFade { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
        @media (prefers-reduced-motion: reduce) { .nail-tryon-sweep, .nail-tryon-bar, .nail-tryon-fade { animation: none; } }
      `}</style>
    </div>
  );
}

function PriceTag({ item, className = "" }: { item: TryOnItem; className?: string }) {
  return (
    <span className={`inline-flex items-baseline gap-1.5 ${className}`}>
      {item.compareAt ? (
        <span className="text-xs text-gray-400 line-through">{formatPrice(item.compareAt)}</span>
      ) : null}
      <span>{formatPrice(item.price)}</span>
    </span>
  );
}

function shortShadeName(name: string): string {
  return name
    .trim()
    .replace(/^(verniz(\s+clássico)?|bio bottle colour|verniz gel|evo)\s*[-–]?\s*/i, "")
    .replace(/^no\.?\s*(\d+)\s*[-–]\s*/i, "$1 ");
}

/** Horizontal shade picker. Same photo, one tap per colour. */
function ShadeRail({
  shades,
  activeSlug,
  triedSlugs,
  disabled,
  onSelect,
  copy,
}: {
  shades: TryOnItem[];
  activeSlug: string;
  triedSlugs: Set<string>;
  disabled: boolean;
  onSelect: (item: TryOnItem) => void;
  copy: NailTryOnCopy;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium text-brand-black">{copy.shadesTitle}</p>
        <p className="text-[11px] font-light text-gray-500">{copy.shadesHint}</p>
      </div>
      <ul className="-mx-5 mt-2 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {shades.map((item) => {
          const active = item.slug === activeSlug;
          const tried = triedSlugs.has(item.slug);
          return (
            <li key={item.slug} className="w-[68px] shrink-0 snap-start">
              <button
                type="button"
                onClick={() => onSelect(item)}
                disabled={disabled && !active}
                aria-pressed={active}
                aria-label={tried ? `${item.name} — ${copy.shadeTried}` : item.name}
                className="group flex w-full flex-col items-center gap-1.5 disabled:opacity-40"
              >
                <span
                  className={`relative block h-14 w-14 overflow-hidden rounded-full bg-gray-100 transition ${
                    active
                      ? "ring-2 ring-brand-black ring-offset-2"
                      : "ring-1 ring-black/10 group-hover:ring-black/40"
                  }`}
                >
                  {item.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                  ) : null}
                  {tried && !active ? (
                    <span className="absolute bottom-0 right-0 flex h-4 w-4 items-center justify-center rounded-full bg-brand-black text-white ring-2 ring-white">
                      <Check className="h-2.5 w-2.5" aria-hidden />
                    </span>
                  ) : null}
                </span>
                <span
                  className={`line-clamp-2 text-center text-[11px] leading-tight ${
                    active ? "font-medium text-brand-black" : "font-light text-gray-600"
                  }`}
                >
                  {shortShadeName(item.name)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function NailTryOnDialog({
  product: initialProduct = null,
  copy,
  onClose,
  browse = false,
}: {
  product?: NailTryOnProduct | null;
  copy: NailTryOnCopy;
  onClose: () => void;
  /** Menu/browse entry: show product search and allow starting without a shade. */
  browse?: boolean;
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const { addItemDetailed } = useCart();

  const [product, setProduct] = useState<NailTryOnProduct | null>(initialProduct);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [results, setResults] = useState<Record<string, string>>({});
  const [activeSlug, setActiveSlug] = useState(initialProduct?.slug || "");
  const [generatingSlug, setGeneratingSlug] = useState<string | null>(null);
  const [error, setError] = useState<{ key: NailTryOnErrorKey; slug: string } | null>(null);
  const [split, setSplit] = useState(50);
  const [showDragHint, setShowDragHint] = useState(true);
  const [ctx, setCtx] = useState<TryOnContext | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [limitReason, setLimitReason] = useState<"personal_limit" | "daily_limit" | null>(null);
  const [addStates, setAddStates] = useState<Record<string, AddState>>({});
  const [canShare, setCanShare] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<NailTryOnProduct[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      abort.current?.abort();
    };
  }, [onClose]);

  useEffect(() => {
    if (!photo) return;
    return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    if (!browse || product) return;
    const id = window.setTimeout(() => searchInputRef.current?.focus(), 50);
    return () => window.clearTimeout(id);
  }, [browse, product]);

  useEffect(() => {
    if (!browse) return;
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }
    let cancelled = false;
    setSearchLoading(true);
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({
        search: q,
        limit: "8",
        showcasingSections: COLOUR_TONE_SECTIONS.join(","),
      });
      fetch(`/api/products?${params.toString()}`, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (cancelled) return;
          const products = (data?.products || []) as Array<{
            id: string;
            slug?: string;
            name: string;
            image: string | null;
            images?: string[];
          }>;
          setSearchResults(
            products
              .filter((item) => item.slug && isTryOnColourName(item.name))
              .map((item) => ({
                id: item.id,
                slug: item.slug,
                name: item.name,
                image: item.image,
                images: item.images,
              }))
          );
        })
        .catch(() => {
          if (!cancelled) setSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearchLoading(false);
        });
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [browse, searchQuery]);

  useEffect(() => {
    if (!product?.slug) {
      setCtx(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/nail-tryon/context?slug=${encodeURIComponent(product.slug)}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: TryOnContext | null) => {
        if (cancelled || !data?.shade) return;
        setCtx(data);
        setRemaining(data.remainingToday);
        if (typeof data.remainingToday === "number" && data.remainingToday <= 0) {
          const reason = data.limitReason === "daily_limit" ? "daily_limit" : "personal_limit";
          setLimitReason(reason);
          setError({ key: reason, slug: data.shade.slug });
        } else {
          setLimitReason(null);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [product?.slug]);

  const shades = useMemo<TryOnItem[]>(() => {
    if (!ctx) return [];
    return [ctx.shade, ...ctx.similar];
  }, [ctx]);

  const activeItem = shades.find((s) => s.slug === activeSlug) ?? null;
  const activeName = activeItem?.name ?? product?.name ?? copy.dialogTitle;
  const activeThumb = activeItem?.image ?? (product ? shadeThumb(product) : null);
  const activeResult = results[activeSlug] ?? null;
  const isGenerating = generatingSlug !== null;
  const activeError = error && error.slug === activeSlug ? error.key : null;
  const triedSlugs = useMemo(() => new Set(Object.keys(results)), [results]);
  const outOfPreviews = remaining === 0;
  // Always surface the daily/personal cap message when they have 0 left.
  const limitErrorKey: NailTryOnErrorKey | null = outOfPreviews
    ? limitReason || "personal_limit"
    : null;
  const displayError = activeError || limitErrorKey;

  const generate = useCallback(
    async (source: Photo, slug: string) => {
      if (!slug) return;
      abort.current?.abort();
      const controller = new AbortController();
      abort.current = controller;
      setGeneratingSlug(slug);
      setError(null);
      try {
        const body = new FormData();
        body.append("photo", source.blob, "nails.jpg");
        body.append("slug", slug);
        const res = await fetch("/api/nail-tryon/generate", { method: "POST", body, signal: controller.signal });
        const data = await res.json().catch(() => ({}));
        if (typeof data.remainingToday === "number") setRemaining(data.remainingToday);
        if (!res.ok || !data.image) {
          const code = data.error as string;
          if (code === "daily_limit" || code === "personal_limit") {
            setRemaining(0);
            setLimitReason(code);
          }
          setError({ key: code && code in copy.errors ? (code as NailTryOnErrorKey) : "generic", slug });
          return;
        }
        setLimitReason(null);
        setResults((prev) => ({ ...prev, [slug]: data.image as string }));
        setSplit(50);
        setShowDragHint(true);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError({ key: "generic", slug });
      } finally {
        if (abort.current === controller) {
          setGeneratingSlug(null);
          abort.current = null;
        }
      }
    },
    [copy.errors]
  );

  async function onFile(file: File | undefined) {
    if (!file || !activeSlug) return;
    setError(null);
    let prepared: Photo;
    try {
      prepared = await prepareImage(file);
    } catch {
      setError({ key: "bad_image", slug: activeSlug });
      return;
    }
    setPhoto(prepared);
    setResults({});
    void generate(prepared, activeSlug);
  }

  function cancel() {
    abort.current?.abort();
    abort.current = null;
    setGeneratingSlug(null);
  }

  function selectProduct(next: NailTryOnProduct) {
    const slug = next.slug || "";
    setProduct(next);
    setActiveSlug(slug);
    setCtx(null);
    setError(null);
    setSearchQuery("");
    setSearchResults([]);
    setSplit(50);
    if (photo && slug && !results[slug]) {
      if (remaining === 0) {
        setError({ key: limitReason || "personal_limit", slug });
        return;
      }
      void generate(photo, slug);
    }
  }

  function selectShade(item: TryOnItem) {
    if (item.slug === activeSlug) return;
    if (isGenerating) return;
    setActiveSlug(item.slug);
    setSplit(50);
    if (photo && !results[item.slug]) {
      if (outOfPreviews) {
        setError({ key: limitReason || "personal_limit", slug: item.slug });
        return;
      }
      setError(null);
      void generate(photo, item.slug);
    } else {
      setError(null);
    }
  }

  const pickCamera = () => cameraInput.current?.click();
  const pickGallery = () => galleryInput.current?.click();

  async function addToCart(item: TryOnItem) {
    if (item.outOfStock) return;
    if (item.purchase === "certification") {
      router.push(productPath({ id: item.id, slug: item.slug }));
      onClose();
      return;
    }
    if (!session || item.purchase === "signin") {
      router.push(`/login?callbackUrl=${encodeURIComponent(productPath({ id: item.id, slug: item.slug }))}`);
      return;
    }
    if (addStates[item.id]) return;
    setAddStates((prev) => ({ ...prev, [item.id]: "adding" }));
    const result = await addItemDetailed(item.id, 1);
    if (result === "ok" || result === "partial") {
      setAddStates((prev) => ({ ...prev, [item.id]: "added" }));
      toast(copy.addedToast, "success", 2500);
    } else {
      setAddStates((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      if (result === "blocked") toast(copy.addFailed, "error");
    }
  }

  function openCart() {
    onClose();
    window.dispatchEvent(new CustomEvent("openCartDrawer"));
  }

  async function share() {
    if (!activeResult) return;
    const filename = `bio-sculpture-${activeSlug}.jpg`;
    try {
      const file = await dataUrlToFile(activeResult, filename);
      const payload: ShareData = { text: copy.shareText(activeName), files: [file] };
      if (navigator.canShare?.(payload)) {
        await navigator.share(payload);
        return;
      }
      await navigator.share({ text: copy.shareText(activeName) });
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      const link = document.createElement("a");
      link.href = activeResult;
      link.download = filename;
      link.click();
    }
  }

  const primaryAddState = activeItem ? addStates[activeItem.id] : undefined;

  const primaryCta = (() => {
    if (!activeItem) return null;
    const base =
      "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-medium transition";
    if (activeItem.outOfStock) {
      return (
        <Link
          href={productPath({ id: activeItem.id, slug: activeItem.slug })}
          onClick={onClose}
          className={`${base} border border-gray-200 bg-gray-50 text-gray-500`}
        >
          {copy.outOfStock} · {copy.viewProduct}
        </Link>
      );
    }
    if (activeItem.purchase === "certification") {
      return (
        <Link
          href={productPath({ id: activeItem.id, slug: activeItem.slug })}
          onClick={onClose}
          className={`${base} border border-brand-black bg-white text-brand-black hover:bg-gray-50`}
        >
          {copy.certification}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      );
    }
    if (primaryAddState === "added") {
      return (
        <button type="button" onClick={openCart} className={`${base} bg-emerald-700 text-white hover:bg-emerald-800`}>
          <Check className="h-4 w-4" aria-hidden />
          {copy.added}
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={() => void addToCart(activeItem)}
        disabled={primaryAddState === "adding"}
        className={`${base} bg-brand-black text-white hover:bg-black/80 disabled:opacity-70`}
      >
        {primaryAddState === "adding" ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        ) : (
          <ShoppingBag className="h-4 w-4" aria-hidden />
        )}
        {primaryAddState === "adding" ? copy.adding : copy.addToCart}
        {primaryAddState !== "adding" ? (
          <>
            <span aria-hidden className="text-white/50">·</span>
            <PriceTag item={activeItem} className="[&>span:first-child]:text-white/50" />
          </>
        ) : null}
      </button>
    );
  })();

  const showComplete = Boolean(activeResult && ctx && (ctx.companions.length > 0 || ctx.bundle));
  const secondaryBtn =
    "inline-flex min-h-10 items-center gap-1.5 rounded-full border border-gray-200 px-3.5 text-xs font-medium text-brand-black transition hover:bg-gray-50 disabled:opacity-40";

  return createPortal(
    <div
      className="fixed inset-0 z-[10050] flex bg-black/50 sm:items-center sm:justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={copy.dialogTitle}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-white sm:h-auto sm:max-h-[92dvh] sm:max-w-lg sm:rounded-3xl sm:shadow-2xl">
        <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <span className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-gray-100 ring-1 ring-black/5">
            {activeThumb && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={activeThumb} alt="" className="h-full w-full object-cover" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-medium uppercase tracking-wider text-gray-500">{copy.dialogTitle}</p>
            {activeItem && product && activeSlug !== product.slug ? (
              <Link
                href={productPath({ id: activeItem.id, slug: activeItem.slug })}
                onClick={onClose}
                className="group flex items-center gap-1 text-sm font-medium text-brand-black"
              >
                <span className="truncate">{activeName}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 transition group-hover:translate-x-0.5" aria-hidden />
              </Link>
            ) : (
              <h2 className="truncate text-sm font-medium text-brand-black">
                {product ? activeName : copy.searchPickHint}
              </h2>
            )}
          </div>
          {activeItem ? (
            <PriceTag item={activeItem} className="shrink-0 text-sm font-medium text-brand-black" />
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="shrink-0 rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-brand-black"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* capture=environment opens the camera on Android; gallery input stays without capture for library. */}
        <input
          ref={cameraInput}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <input
          ref={galleryInput}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {browse ? (
            <div className="space-y-2">
              <label className="relative block">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" aria-hidden />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder={copy.searchPlaceholder}
                  className="h-11 w-full rounded-full border border-gray-200 bg-gray-50 pl-10 pr-4 text-sm text-brand-black outline-none transition focus:border-brand-black focus:bg-white"
                />
              </label>
              {searchQuery.trim().length > 0 ? (
                <div className="overflow-hidden rounded-2xl border border-gray-100">
                  {searchLoading ? (
                    <p className="px-4 py-3 text-sm text-gray-500">{copy.loadingSteps[0]}…</p>
                  ) : searchResults.length === 0 ? (
                    <p className="px-4 py-3 text-sm text-gray-500">
                      {searchQuery.trim().length < 2 ? copy.searchEmpty : copy.searchNoResults}
                    </p>
                  ) : (
                    <ul className="max-h-56 divide-y divide-gray-100 overflow-y-auto">
                      {searchResults.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => selectProduct(item)}
                            className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-gray-50"
                          >
                            <span className="relative size-10 shrink-0 overflow-hidden rounded-full bg-gray-100">
                              {shadeThumb(item) ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={shadeThumb(item)!} alt="" className="h-full w-full object-cover" />
                              ) : null}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-sm text-brand-black">{item.name}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}

          {!product && browse ? (
            <div className="flex flex-col items-center px-2 py-8 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-champagne/15">
                <Search className="h-7 w-7 text-brand-black" aria-hidden />
              </span>
              <h3 className="mt-5 text-xl font-medium tracking-tight text-brand-black">{copy.searchPickHint}</h3>
              <p className="mt-2 max-w-xs text-sm font-light text-gray-600">{copy.searchEmpty}</p>
            </div>
          ) : activeResult && photo ? (
            <div className="space-y-3">
              <BeforeAfterSlider
                beforeUrl={photo.url}
                afterUrl={activeResult}
                beforeLabel={copy.before}
                afterLabel={copy.after}
                sliderLabel={copy.sliderLabel}
                split={split}
                onSplitChange={setSplit}
                onInteract={() => setShowDragHint(false)}
              />
              <div className="flex flex-wrap items-center justify-center gap-2">
                <a href={activeResult} download={`bio-sculpture-${activeSlug}.jpg`} className={secondaryBtn}>
                  <Download className="h-3.5 w-3.5" aria-hidden />
                  {copy.download}
                </a>
                {canShare ? (
                  <button type="button" onClick={() => void share()} className={secondaryBtn}>
                    <Share2 className="h-3.5 w-3.5" aria-hidden />
                    {copy.share}
                  </button>
                ) : null}
                <button type="button" onClick={pickCamera} className={secondaryBtn}>
                  <Camera className="h-3.5 w-3.5" aria-hidden />
                  {copy.newPhoto}
                </button>
                <button
                  type="button"
                  onClick={() => void generate(photo, activeSlug)}
                  disabled={outOfPreviews}
                  className={secondaryBtn}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                  {copy.regenerate}
                </button>
              </div>
              <p
                className={`text-center text-xs font-light text-gray-500 transition-opacity ${showDragHint ? "opacity-100" : "opacity-0"}`}
              >
                {copy.dragHint}
              </p>
            </div>
          ) : photo ? (
            <div className="relative overflow-hidden rounded-2xl bg-gray-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt="" className="block w-full" />
              {generatingSlug === activeSlug && (
                <LoadingOverlay steps={copy.loadingSteps} cancelLabel={copy.cancel} onCancel={cancel} />
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center px-2 pt-4 text-center sm:pt-0">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-champagne/15">
                <Camera className="h-7 w-7 text-brand-black" aria-hidden />
              </span>
              <h3 className="mt-5 text-xl font-medium tracking-tight text-brand-black">{copy.uploadTitle}</h3>
              <p className="mt-2 max-w-xs text-sm font-light text-gray-600">{copy.uploadBody}</p>
              <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5">
                <button
                  type="button"
                  onClick={pickCamera}
                  disabled={outOfPreviews}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-black px-6 text-sm font-medium text-white transition hover:bg-black/80 disabled:opacity-40"
                >
                  <Camera className="h-4 w-4" aria-hidden />
                  {copy.takePhoto}
                </button>
                <button
                  type="button"
                  onClick={pickGallery}
                  disabled={outOfPreviews}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-gray-200 bg-white px-6 text-sm font-medium text-brand-black transition hover:bg-gray-50 disabled:opacity-40"
                >
                  <ImagePlus className="h-4 w-4" aria-hidden />
                  {copy.choosePhoto}
                </button>
              </div>
              <ul className="mt-7 grid w-full grid-cols-3 gap-2">
                {[Sun, Focus, WandSparkles].map((Icon, i) => (
                  <li key={i} className="flex flex-col items-center gap-2 rounded-xl bg-gray-50 px-2 py-3">
                    <Icon className="h-4 w-4 text-brand-champagne" aria-hidden />
                    <span className="text-[11px] font-light leading-tight text-gray-600">{copy.tips[i]}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {displayError && !isGenerating && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3" role="alert">
              <p className="text-sm text-red-700">{copy.errors[displayError]}</p>
              {photo &&
                displayError !== "hourly_limit" &&
                displayError !== "daily_limit" &&
                displayError !== "personal_limit" && (
                <button
                  type="button"
                  onClick={() => void generate(photo, activeSlug)}
                  className="shrink-0 text-xs font-medium uppercase tracking-wider text-red-700 underline-offset-4 hover:underline"
                >
                  {copy.retry}
                </button>
              )}
            </div>
          )}

          {shades.length > 1 ? (
            <ShadeRail
              shades={shades}
              activeSlug={activeSlug}
              triedSlugs={triedSlugs}
              disabled={isGenerating}
              onSelect={selectShade}
              copy={copy}
            />
          ) : null}

          {remaining !== null && remaining > 0 && remaining <= LOW_REMAINING ? (
            <p className="text-center text-[11px] font-light text-gray-500">{copy.remaining(remaining)}</p>
          ) : null}

          {showComplete && ctx ? (
            <section className="rounded-2xl border border-gray-100 p-4">
              <p className="text-sm font-medium text-brand-black">{copy.completeTitle}</p>
              <p className="mt-0.5 text-xs font-light text-gray-500">{copy.completeBody}</p>
              <ul className="mt-3 divide-y divide-gray-100">
                {ctx.companions.map((item) => {
                  const state = addStates[item.id];
                  return (
                    <li key={item.id} className="flex items-center gap-3 py-2.5">
                      <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-gray-100">
                        {item.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                        ) : null}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-brand-black">{item.name}</p>
                        <PriceTag item={item} className="text-xs text-gray-600" />
                      </div>
                      {state === "added" ? (
                        <span className="inline-flex min-h-9 items-center gap-1 rounded-full bg-emerald-50 px-3 text-xs font-medium text-emerald-700">
                          <Check className="h-3.5 w-3.5" aria-hidden />
                          {copy.companionAdded}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void addToCart(item)}
                          disabled={state === "adding"}
                          aria-label={copy.addCompanion(item.name)}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand-black text-brand-black transition hover:bg-brand-black hover:text-white disabled:opacity-50"
                        >
                          {state === "adding" ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                          ) : (
                            <Plus className="h-4 w-4" aria-hidden />
                          )}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
              {ctx.bundle ? (
                <Link
                  href={productPath({ id: ctx.bundle.id, slug: ctx.bundle.slug })}
                  onClick={onClose}
                  className="group mt-2 flex items-center justify-between gap-3 rounded-xl bg-brand-champagne/10 px-3 py-2.5 text-sm text-brand-black transition hover:bg-brand-champagne/20"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{copy.bundleCta}</span>
                    <PriceTag item={ctx.bundle} className="text-xs text-gray-600" />
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 transition group-hover:translate-x-0.5" aria-hidden />
                </Link>
              ) : null}
            </section>
          ) : null}

          <p className="text-center text-[11px] font-light leading-relaxed text-gray-400">{copy.disclaimer}</p>
        </div>

        {photo && !isGenerating && (activeResult || activeError) ? (
          <div className="border-t border-gray-100 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {activeResult ? (
              primaryCta
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={pickCamera}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm text-gray-600 transition hover:bg-gray-100 hover:text-brand-black"
                >
                  <Camera className="h-4 w-4" aria-hidden />
                  {copy.newPhoto}
                </button>
                {activeItem ? <div className="ml-auto w-full max-w-[60%]">{primaryCta}</div> : null}
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  );
}
