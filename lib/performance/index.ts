export * from "@/lib/performance/constants";
export * from "@/lib/performance/status";
export * from "@/lib/performance/sales";
export * from "@/lib/performance/csv-import";
export * from "@/lib/performance/goal-auto";
export {
  loadExternalPerformance,
  loadSocialPerformance,
  mergeSocialTotals,
  integrationStatuses,
  clearPerformanceCache,
} from "@/lib/performance/integrations";

export const performanceGoalInclude = {
  owner: { select: { id: true, name: true, email: true } },
  createdBy: { select: { id: true, name: true, email: true } },
} as const;
