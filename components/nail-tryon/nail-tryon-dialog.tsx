"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { Camera, Download, Focus, ImagePlus, RefreshCw, Sparkles, Sun, X, WandSparkles } from "lucide-react";
import type { NailTryOnCopy, NailTryOnErrorKey } from "@/components/nail-tryon/i18n";
import { shadeThumb, type NailTryOnProduct } from "@/components/nail-tryon/types";

const MAX_CLIENT_EDGE = 1600;
const LOADING_STEP_MS = 3200;

type Photo = { blob: Blob; url: string };
type Result = { image: string; shadeSlug: string; shadeName: string };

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

export function NailTryOnDialog({
  product,
  copy,
  onClose,
}: {
  product: NailTryOnProduct;
  copy: NailTryOnCopy;
  onClose: () => void;
}) {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<NailTryOnErrorKey | null>(null);
  const [split, setSplit] = useState(50);
  const [showDragHint, setShowDragHint] = useState(true);
  const fileInput = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const thumb = shadeThumb(product);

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

  const generate = useCallback(
    async (source: Photo) => {
      if (!product.slug) return;
      abort.current?.abort();
      const controller = new AbortController();
      abort.current = controller;
      setLoading(true);
      setError(null);
      setResult(null);
      try {
        const body = new FormData();
        body.append("photo", source.blob, "nails.jpg");
        body.append("slug", product.slug);
        const res = await fetch("/api/nail-tryon/generate", { method: "POST", body, signal: controller.signal });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.image) {
          const code = data.error as string;
          setError(code && code in copy.errors ? (code as NailTryOnErrorKey) : "generic");
          return;
        }
        setResult({ image: data.image, shadeSlug: product.slug, shadeName: data.shade?.name || product.name });
        setSplit(50);
        setShowDragHint(true);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError("generic");
      } finally {
        if (abort.current === controller) {
          setLoading(false);
          abort.current = null;
        }
      }
    },
    [copy.errors, product.name, product.slug]
  );

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setResult(null);
    let prepared: Photo;
    try {
      prepared = await prepareImage(file);
    } catch {
      setError("bad_image");
      return;
    }
    setPhoto(prepared);
    void generate(prepared);
  }

  function cancel() {
    abort.current?.abort();
    abort.current = null;
    setLoading(false);
  }

  const pickPhoto = () => fileInput.current?.click();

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
            {thumb && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={thumb} alt="" className="h-full w-full object-cover" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-medium uppercase tracking-wider text-gray-500">{copy.dialogTitle}</p>
            <h2 className="truncate text-sm font-medium text-brand-black">{product.name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="shrink-0 rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-brand-black"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {result && photo ? (
            <div className="space-y-3">
              <BeforeAfterSlider
                beforeUrl={photo.url}
                afterUrl={result.image}
                beforeLabel={copy.before}
                afterLabel={copy.after}
                sliderLabel={copy.sliderLabel}
                split={split}
                onSplitChange={setSplit}
                onInteract={() => setShowDragHint(false)}
              />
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
              {loading && <LoadingOverlay steps={copy.loadingSteps} cancelLabel={copy.cancel} onCancel={cancel} />}
            </div>
          ) : (
            <div className="flex flex-col items-center px-2 pb-2 pt-6 text-center sm:pt-2">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-champagne/15">
                <Camera className="h-7 w-7 text-brand-black" aria-hidden />
              </span>
              <h3 className="mt-5 text-xl font-medium tracking-tight text-brand-black">
                {copy.uploadTitle}
              </h3>
              <p className="mt-2 max-w-xs text-sm font-light text-gray-600">{copy.uploadBody}</p>
              <button
                type="button"
                onClick={pickPhoto}
                className="mt-6 inline-flex min-h-12 w-full max-w-xs items-center justify-center gap-2 rounded-full bg-brand-black px-6 text-sm font-medium text-white transition hover:bg-black/80"
              >
                <ImagePlus className="h-4 w-4" aria-hidden />
                {copy.choosePhoto}
              </button>
              <ul className="mt-8 grid w-full grid-cols-3 gap-2">
                {[Sun, Focus, WandSparkles].map((Icon, i) => (
                  <li key={i} className="flex flex-col items-center gap-2 rounded-xl bg-gray-50 px-2 py-3">
                    <Icon className="h-4 w-4 text-brand-champagne" aria-hidden />
                    <span className="text-[11px] font-light leading-tight text-gray-600">{copy.tips[i]}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {error && !loading && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3" role="alert">
              <p className="text-sm text-red-700">{copy.errors[error]}</p>
              {photo && error !== "hourly_limit" && error !== "daily_limit" && (
                <button
                  type="button"
                  onClick={() => void generate(photo)}
                  className="shrink-0 text-xs font-medium uppercase tracking-wider text-red-700 underline-offset-4 hover:underline"
                >
                  {copy.retry}
                </button>
              )}
            </div>
          )}

          <p className="mt-5 text-center text-[11px] font-light leading-relaxed text-gray-400">{copy.disclaimer}</p>
        </div>

        {photo && !loading && (
          <div className="flex items-center gap-2 border-t border-gray-100 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={pickPhoto}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm text-gray-600 transition hover:bg-gray-100 hover:text-brand-black"
            >
              <Camera className="h-4 w-4" aria-hidden />
              {copy.newPhoto}
            </button>
            <div className="ml-auto flex items-center gap-2">
              {result && (
                <a
                  href={result.image}
                  download={`bio-sculpture-${result.shadeSlug}.jpg`}
                  aria-label={copy.download}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-gray-200 px-4 text-sm text-brand-black transition hover:bg-gray-50"
                >
                  <Download className="h-4 w-4" aria-hidden />
                  <span className="hidden sm:inline">{copy.download}</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => void generate(photo)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-brand-black px-5 text-sm font-medium text-white transition hover:bg-black/80"
              >
                <RefreshCw className="h-4 w-4" aria-hidden />
                {copy.regenerate}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
