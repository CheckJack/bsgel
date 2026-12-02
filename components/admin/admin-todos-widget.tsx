"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckSquare, Loader2, Plus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";

type Todo = {
  id: string;
  title: string;
  dueAt: string | null;
  priority: "LOW" | "NORMAL" | "HIGH";
  assignee?: { name: string | null; email: string } | null;
  assignees?: Array<{ name: string | null; email: string }>;
};

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function AdminTodosWidget() {
  const { t, language } = useLanguage();
  const [todos, setTodos] = useState<Todo[]>([]);
  const [counts, setCounts] = useState({ open: 0, overdue: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/todos?status=OPEN&sort=due&limit=5");
        const data = await res.json().catch(() => ({}));
        if (!cancelled && res.ok) {
          setTodos(data.todos || []);
          setCounts({
            open: data.counts?.open || 0,
            overdue: data.counts?.overdue || 0,
          });
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const formatDue = (iso: string | null) => {
    if (!iso) return null;
    return new Date(iso).toLocaleDateString(language === "pt" ? "pt-PT" : "en-GB", {
      day: "numeric",
      month: "short",
    });
  };

  return (
    <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
      <CardContent className="p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CheckSquare className="h-4 w-4 text-pink-900 dark:text-brand-sweet-bianca" />
              <h2 className="text-sm font-semibold text-[#211f1c] dark:text-white">
                {t("admin.todos.widgetTitle")}
              </h2>
            </div>
            <p className="mt-1 text-xs text-brand-champagne">
              {t("admin.todos.widgetOpen", { n: String(counts.open) })}
              {counts.overdue > 0
                ? ` · ${t("admin.todos.widgetOverdue", { n: String(counts.overdue) })}`
                : ""}
            </p>
          </div>
          <Link href="/admin/todos">
            <Button
              size="sm"
              className="bg-brand-black text-white hover:bg-pink-900"
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              {t("admin.todos.add")}
            </Button>
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-brand-champagne" />
          </div>
        ) : todos.length === 0 ? (
          <p className="py-6 text-center text-sm text-brand-champagne">
            {t("admin.todos.widgetEmpty")}
          </p>
        ) : (
          <ul className="divide-y divide-brand-champagne/10 dark:divide-white/10">
            {todos.map((todo) => {
              const overdue =
                !!todo.dueAt && new Date(todo.dueAt) < startOfToday();
              return (
                <li key={todo.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#211f1c] dark:text-white">
                      {todo.title}
                    </p>
                    <p className="mt-0.5 text-xs text-brand-champagne">
                      {todo.assignees?.length
                        ? todo.assignees
                            .map((a) => a.name || a.email)
                            .join(", ")
                        : todo.assignee
                          ? todo.assignee.name || todo.assignee.email
                          : t("admin.todos.unassigned")}
                      {todo.dueAt
                        ? ` · ${formatDue(todo.dueAt)}${
                            overdue ? ` (${t("admin.todos.overdueBadge")})` : ""
                          }`
                        : ""}
                    </p>
                  </div>
                  {todo.priority === "HIGH" ? (
                    <span className="shrink-0 rounded bg-pink-900/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-pink-900 dark:bg-pink-900/30 dark:text-brand-sweet-bianca">
                      {t("admin.todos.priorityHigh")}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-3 border-t border-brand-champagne/15 pt-3 dark:border-white/10">
          <Link
            href="/admin/todos"
            className="text-xs font-medium text-pink-900 underline-offset-2 hover:underline dark:text-brand-sweet-bianca"
          >
            {t("admin.todos.viewAll")}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
