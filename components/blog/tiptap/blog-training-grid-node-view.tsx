"use client";

import { useEffect, useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { GraduationCap, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BlogTrainingGridCards } from "@/components/blog/blog-training-grid-cards";
import { BlogTrainingGridDialog } from "@/components/admin/blog-training-grid-dialog";
import type { BlogTrainingSummary } from "@/components/blog/blog-training-grid-cards";
import { useLanguage } from "@/contexts/language-context";

export function BlogTrainingGridNodeView({
  node,
  deleteNode,
  editor,
  updateAttributes,
}: NodeViewProps) {
  const { t } = useLanguage();
  const trainingIds = (node.attrs.trainingIds as string[]) ?? [];
  const columns = (node.attrs.columns as number) ?? 2;
  const [trainings, setTrainings] = useState<BlogTrainingSummary[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);

  const trainingIdsKey = trainingIds.join(",");

  useEffect(() => {
    if (trainingIds.length === 0) {
      setTrainings([]);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    fetch(`/api/trainings/by-ids?ids=${encodeURIComponent(trainingIdsKey)}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!cancelled) {
          setTrainings(Array.isArray(data) ? data : []);
        }
      })
      .catch(() => {
        if (!cancelled) setTrainings([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [trainingIds, trainingIdsKey]);

  return (
    <NodeViewWrapper className="blog-training-grid-node my-6" data-drag-handle>
      <div className="overflow-hidden rounded-lg border border-gray-200 bg-gray-50 dark:border-gray-600 dark:bg-gray-900/40">
        <div className="flex items-center justify-between gap-2 border-b border-gray-200 bg-white px-3 py-2 dark:border-gray-600 dark:bg-gray-800">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-gray-600 dark:text-gray-300">
            <GraduationCap className="size-3.5" aria-hidden />
            {t("admin.blogTrainingGrid.nodeLabel")} ({trainingIds.length})
          </div>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2"
              onClick={() => setShowEditDialog(true)}
            >
              <Pencil className="size-3.5" />
              <span className="sr-only">Edit training grid</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-red-600 hover:text-red-700"
              onClick={deleteNode}
            >
              <Trash2 className="size-3.5" />
              <span className="sr-only">Remove training grid</span>
            </Button>
          </div>
        </div>

        <div className="p-3">
          {isLoading ? (
            <p className="py-8 text-center text-sm text-gray-500">
              {t("admin.blogTrainingGrid.loading")}
            </p>
          ) : trainingIds.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-500">
              {t("admin.blogTrainingGrid.empty")}
            </p>
          ) : (
            <BlogTrainingGridCards trainings={trainings} columns={columns} preview />
          )}
        </div>
      </div>

      <BlogTrainingGridDialog
        open={showEditDialog}
        initialTrainingIds={trainingIds}
        initialColumns={columns}
        onClose={() => setShowEditDialog(false)}
        onConfirm={(nextTrainingIds, nextColumns) => {
          updateAttributes({
            trainingIds: nextTrainingIds,
            columns: nextColumns,
          });
          setShowEditDialog(false);
          editor.commands.focus();
        }}
      />
    </NodeViewWrapper>
  );
}
