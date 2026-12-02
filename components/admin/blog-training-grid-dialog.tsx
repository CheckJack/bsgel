"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  columnsForTrainingCount,
  MAX_BLOG_TRAINING_GRID_COUNT,
  MIN_BLOG_TRAINING_GRID_COUNT,
} from "@/lib/blog-training-grid";
import type { BlogTrainingSummary } from "@/components/blog/blog-training-grid-cards";
import { useLanguage } from "@/contexts/language-context";

type BlogTrainingGridDialogProps = {
  open: boolean;
  initialTrainingIds?: string[];
  initialColumns?: number;
  onClose: () => void;
  onConfirm: (trainingIds: string[], columns: number) => void;
};

type SlotSelection = {
  trainingId: string;
  training: BlogTrainingSummary;
} | null;

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export function BlogTrainingGridDialog({
  open,
  initialTrainingIds = [],
  initialColumns,
  onClose,
  onConfirm,
}: BlogTrainingGridDialogProps) {
  const { t } = useLanguage();
  const [step, setStep] = useState<"count" | "programs">("count");
  const [programCount, setProgramCount] = useState(
    Math.max(MIN_BLOG_TRAINING_GRID_COUNT, initialTrainingIds.length || 2)
  );
  const [slots, setSlots] = useState<SlotSelection[]>([]);
  const [activeSlot, setActiveSlot] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [allPrograms, setAllPrograms] = useState<BlogTrainingSummary[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);
  const [isLoadingInitial, setIsLoadingInitial] = useState(false);

  const debouncedSearch = useDebouncedValue(searchQuery, 200);

  const countOptions = useMemo(
    () => Array.from({ length: MAX_BLOG_TRAINING_GRID_COUNT }, (_, index) => index + 1),
    []
  );

  const searchResults = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();
    if (query.length < 1) return allPrograms.slice(0, 12);
    return allPrograms
      .filter((program) => program.title.toLowerCase().includes(query))
      .slice(0, 12);
  }, [allPrograms, debouncedSearch]);

  useEffect(() => {
    if (!open) return;

    const count = Math.max(
      MIN_BLOG_TRAINING_GRID_COUNT,
      Math.min(MAX_BLOG_TRAINING_GRID_COUNT, initialTrainingIds.length || 2)
    );
    setProgramCount(count);
    setStep(initialTrainingIds.length > 0 ? "programs" : "count");
    setActiveSlot(0);
    setSearchQuery("");

    let cancelled = false;
    setIsLoadingCatalog(true);

    fetch("/api/trainings")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (cancelled) return;
        const programs = (Array.isArray(data) ? data : []).map((program: any) => ({
          id: program.id,
          title: program.title,
          price: program.price,
          image: program.image ?? null,
          totalHours: program.totalHours ?? null,
        }));
        setAllPrograms(programs);
      })
      .catch(() => {
        if (!cancelled) setAllPrograms([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingCatalog(false);
      });

    if (initialTrainingIds.length === 0) {
      setSlots(Array.from({ length: count }, () => null));
      return () => {
        cancelled = true;
      };
    }

    setIsLoadingInitial(true);

    fetch(`/api/trainings/by-ids?ids=${encodeURIComponent(initialTrainingIds.join(","))}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data: BlogTrainingSummary[]) => {
        if (cancelled) return;
        const byId = new Map(
          (Array.isArray(data) ? data : []).map((training) => [training.id, training])
        );
        setSlots(
          initialTrainingIds.map((id) => {
            const training = byId.get(id);
            return training ? { trainingId: id, training } : null;
          })
        );
        if (initialTrainingIds.length !== count) {
          setProgramCount(initialTrainingIds.length);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSlots(Array.from({ length: count }, () => null));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingInitial(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, initialTrainingIds.join(","), initialColumns]);

  if (!open) return null;

  const handleCountContinue = () => {
    setSlots((current) =>
      Array.from({ length: programCount }, (_, index) => current[index] ?? null)
    );
    setActiveSlot(0);
    setStep("programs");
  };

  const handleSelectTraining = (training: BlogTrainingSummary) => {
    setSlots((current) => {
      const next = [...current];
      next[activeSlot] = { trainingId: training.id, training };
      return next;
    });
    setSearchQuery("");

    const nextEmpty = slots.findIndex((slot, index) => index > activeSlot && !slot);
    if (nextEmpty >= 0) {
      setActiveSlot(nextEmpty);
    } else if (activeSlot < programCount - 1) {
      setActiveSlot(activeSlot + 1);
    }
  };

  const handleConfirm = () => {
    const trainingIds = slots
      .map((slot) => slot?.trainingId)
      .filter((id): id is string => Boolean(id));

    if (trainingIds.length === 0) {
      window.alert(t("admin.blogTrainingGrid.selectAtLeastOne"));
      return;
    }

    onConfirm(trainingIds, columnsForTrainingCount(trainingIds.length));
  };

  const selectedIds = new Set(
    slots.map((slot) => slot?.trainingId).filter(Boolean) as string[]
  );

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="blog-training-grid-title"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-gray-200 bg-white shadow-xl dark:border-gray-700 dark:bg-gray-900"
      >
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-gray-700">
          <div>
            <h2
              id="blog-training-grid-title"
              className="text-lg font-semibold text-gray-900 dark:text-gray-100"
            >
              {step === "count"
                ? t("admin.blogTrainingGrid.addGrid")
                : t("admin.blogTrainingGrid.choosePrograms")}
            </h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {step === "count"
                ? t("admin.blogTrainingGrid.countHint")
                : t("admin.blogTrainingGrid.assignHint")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800"
            aria-label={t("admin.blogTrainingGrid.close")}
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {step === "count" ? (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {countOptions.map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setProgramCount(count)}
                  className={`rounded-lg border px-4 py-6 text-center transition-colors ${
 programCount === count
 ? "border-pink-900 bg-pink-50 text-pink-900 dark:bg-pink-950/30"
 : "border-gray-200 hover:border-gray-300 dark:border-gray-700"
 }`}
                >
                  <span className="block text-2xl font-semibold">{count}</span>
                </button>
              ))}
            </div>
          ) : isLoadingInitial || isLoadingCatalog ? (
            <div className="flex items-center justify-center py-16 text-sm text-gray-500">
              <Loader2 className="mr-2 size-4 animate-spin" />
              {t("admin.blogTrainingGrid.loading")}
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {Array.from({ length: programCount }).map((_, index) => {
                  const slot = slots[index];
                  const isActive = activeSlot === index;
                  return (
                    <button
                      key={index}
                      type="button"
                      onClick={() => {
                        setActiveSlot(index);
                        setSearchQuery("");
                      }}
                      className={`rounded-lg border p-3 text-left transition-colors ${
 isActive
 ? "border-pink-900 ring-1 ring-pink-900"
 : "border-gray-200 hover:border-gray-300 dark:border-gray-700"
 }`}
                    >
                      <p className="text-[10px] font-medium uppercase tracking-wide text-gray-500">
                        Slot {index + 1}
                      </p>
                      {slot ? (
                        <div className="mt-2">
                          {slot.training.image ? (
                            <div className="mb-2 flex h-24 items-center justify-center overflow-hidden rounded bg-gray-50 dark:bg-gray-800">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={slot.training.image}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            </div>
                          ) : null}
                          <p className="line-clamp-2 text-xs font-medium text-gray-900 dark:text-gray-100">
                            {slot.training.title}
                          </p>
                        </div>
                      ) : (
                        <p className="mt-3 text-xs text-gray-400">Tap to add program</p>
                      )}
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Search programs for slot {activeSlot + 1}
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
                  <Input
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder={t("admin.blogTrainingGrid.searchPlaceholder")}
                    className="pl-9"
                    autoFocus
                  />
                </div>
              </div>

              <div className="max-h-56 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-700">
                {searchResults.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-gray-500">
                    No training programs found.
                  </p>
                ) : (
                  <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                    {searchResults.map((training) => {
                      const alreadySelected = selectedIds.has(training.id);
                      return (
                        <li key={training.id}>
                          <button
                            type="button"
                            disabled={
                              alreadySelected &&
                              slots[activeSlot]?.trainingId !== training.id
                            }
                            onClick={() => handleSelectTraining(training)}
                            className="flex w-full items-center gap-3 px-4 py-3 text-left disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-gray-800"
                          >
                            {training.image ? (
                              <div className="size-14 shrink-0 overflow-hidden rounded bg-gray-50 dark:bg-gray-800">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={training.image}
                                  alt=""
                                  className="h-full w-full object-cover"
                                />
                              </div>
                            ) : (
                              <div className="size-14 shrink-0 rounded bg-gray-100 dark:bg-gray-800" />
                            )}
                            <span className="line-clamp-2 text-sm font-medium text-gray-900 dark:text-gray-100">
                              {training.title}
                              {alreadySelected &&
                              slots[activeSlot]?.trainingId !== training.id
                                ? " (already used)"
                                : ""}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 px-5 py-4 dark:border-gray-700">
          <div>
            {step === "programs" && (
              <Button type="button" variant="outline" onClick={() => setStep("count")}>
                {t("admin.blogTrainingGrid.back")}
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            {step === "count" ? (
              <Button type="button" onClick={handleCountContinue}>
                {t("admin.blogTrainingGrid.next")}
              </Button>
            ) : (
              <Button type="button" onClick={handleConfirm}>
                {t("admin.blogTrainingGrid.insert")}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
