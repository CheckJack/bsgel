"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CheckSquare,
  Clock,
  ExternalLink,
  FileText,
  Library,
  Loader2,
  Paperclip,
  Play,
  Plus,
  Search,
  Square,
  StopCircle,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { useLanguage } from "@/contexts/language-context";
import {
  AdminRowActions,
  ADMIN_COL_ACTIONS,
} from "@/components/admin/admin-row-actions";
import { AdminTodosAssigneePicker } from "@/components/admin/admin-todos-assignee-picker";
import {
  AdminTodosHoverPreview,
  formatDueDisplay,
} from "@/components/admin/admin-todos-hover-preview";
import { refreshAdminNavBadges } from "@/lib/admin-nav-badges";

type Priority = "LOW" | "NORMAL" | "HIGH";
type StatusFilter = "OPEN" | "DONE" | "ALL" | "MINE" | "OVERDUE";
type PageTab = "tasks" | "automation" | "performance";

type AdminUser = {
  id: string;
  name: string | null;
  email: string;
  image?: string | null;
};

type TodoResource = {
  id: string;
  name: string;
  type: string;
  url: string;
  resourceId: string | null;
};

type Todo = {
  id: string;
  title: string;
  notes: string | null;
  status: "OPEN" | "DONE" | "ARCHIVED";
  priority: Priority;
  dueAt: string | null;
  completedAt: string | null;
  assigneeId: string | null;
  assigneeIds?: string[];
  createdAt: string;
  updatedAt?: string;
  sourceType?: string | null;
  sourceId?: string | null;
  assignee: AdminUser | null;
  assignees?: AdminUser[];
  createdBy: AdminUser | null;
  resources?: TodoResource[];
  minutesLogged?: number;
  activeTimer?: { id: string; userId: string; startedAt: string } | null;
};

type AutoRule = {
  id: string;
  event: "NEW_ORDER" | "NEW_MESSAGE" | "CERT_REVIEW";
  enabled: boolean;
  titleTemplate: string;
  priority: Priority;
  assigneeIds: string[];
};

type PerfRow = {
  user: AdminUser;
  open: number;
  overdue: number;
  done: number;
  minutes: number;
};

type LibraryResource = {
  id: string;
  name: string;
  type: string;
  url: string | null;
};

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function isOverdue(todo: Todo) {
  if (todo.status !== "OPEN" || !todo.dueAt) return false;
  return new Date(todo.dueAt) < startOfToday();
}

function toDateInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function stripHtml(html: string | null | undefined) {
  if (!html) return "";
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatMinutes(n: number) {
  const h = Math.floor(n / 60);
  const m = n % 60;
  if (h <= 0) return `${m}m`;
  return `${h}h ${m}m`;
}

function todoAssigneeIds(todo: Todo) {
  if (todo.assigneeIds?.length) return todo.assigneeIds;
  if (todo.assignees?.length) return todo.assignees.map((a) => a.id);
  if (todo.assigneeId) return [todo.assigneeId];
  return [];
}

const prioritySelectClass =
  "max-w-[5.5rem] cursor-pointer appearance-none border-0 bg-transparent py-0.5 pr-1 text-xs font-medium text-[#211f1c] focus:outline-none focus:ring-0 dark:text-white";

const dueInputClass =
  "max-w-[8.5rem] cursor-pointer border-0 bg-transparent py-0.5 text-xs text-[#211f1c] focus:outline-none focus:ring-0 dark:text-white dark:[color-scheme:dark]";

/** Prefer Priority + Assignees on small screens; hide Time until md. */
const ADMIN_TODO_COL_TIME = "hidden md:table-cell";

export default function AdminTodosPage() {
  const { t } = useLanguage();
  const [tab, setTab] = useState<PageTab>("tasks");
  const [todos, setTodos] = useState<Todo[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [counts, setCounts] = useState({ open: 0, overdue: 0, mine: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [patchingId, setPatchingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("MINE");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [sort, setSort] = useState("due");
  const [quickTitle, setQuickTitle] = useState("");
  const [quickSaving, setQuickSaving] = useState(false);
  const quickInputRef = useRef<HTMLInputElement>(null);
  const tasksLoadedOnce = useRef(false);

  const [detailTodo, setDetailTodo] = useState<Todo | null>(null);
  const [notesDraft, setNotesDraft] = useState("");
  const [notesSaving, setNotesSaving] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [resourceSearch, setResourceSearch] = useState("");
  const [libraryHits, setLibraryHits] = useState<LibraryResource[]>([]);
  const [resourceBusy, setResourceBusy] = useState(false);
  const [manualMinutes, setManualMinutes] = useState("");
  const [timeBusy, setTimeBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [rules, setRules] = useState<AutoRule[]>([]);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [rulesSaving, setRulesSaving] = useState<string | null>(null);

  const [perfDays, setPerfDays] = useState(30);
  const [perfRows, setPerfRows] = useState<PerfRow[]>([]);
  const [perfTotals, setPerfTotals] = useState({
    open: 0,
    overdue: 0,
    done: 0,
    minutes: 0,
  });
  const [perfLoading, setPerfLoading] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const priorityLabel = useMemo(
    () => ({
      LOW: t("admin.todos.priorityLow"),
      NORMAL: t("admin.todos.priorityNormal"),
      HIGH: t("admin.todos.priorityHigh"),
    }),
    [t]
  );

  const eventLabel = useMemo(
    () => ({
      NEW_ORDER: t("admin.todos.eventNewOrder"),
      NEW_MESSAGE: t("admin.todos.eventNewMessage"),
      CERT_REVIEW: t("admin.todos.eventCertReview"),
    }),
    [t]
  );

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!opts?.silent) setIsLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("status", statusFilter);
        if (search.trim()) params.set("q", search.trim());
        if (assigneeFilter) params.set("assignee", assigneeFilter);
        params.set("sort", sort);
        const res = await fetch(`/api/admin/todos?${params.toString()}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast(data.error || t("admin.todos.loadFailed"), "error");
          setTodos([]);
          return;
        }
        setTodos(data.todos || []);
        setCounts(data.counts || { open: 0, overdue: 0, mine: 0 });
        setAdmins(data.admins || []);
      } catch {
        toast(t("admin.todos.loadFailed"), "error");
        setTodos([]);
      } finally {
        if (!opts?.silent) setIsLoading(false);
      }
    },
    [statusFilter, search, assigneeFilter, sort, t]
  );

  const loadRules = useCallback(async () => {
    setRulesLoading(true);
    try {
      const res = await fetch("/api/admin/todos/rules");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.todos.rulesLoadFailed"), "error");
        return;
      }
      setRules(data.rules || []);
      if (data.admins?.length) setAdmins(data.admins);
    } catch {
      toast(t("admin.todos.rulesLoadFailed"), "error");
    } finally {
      setRulesLoading(false);
    }
  }, [t]);

  const loadPerformance = useCallback(async () => {
    setPerfLoading(true);
    try {
      const res = await fetch(`/api/admin/todos/performance?days=${perfDays}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.todos.perfLoadFailed"), "error");
        return;
      }
      setPerfRows(data.rows || []);
      setPerfTotals(data.totals || { open: 0, overdue: 0, done: 0, minutes: 0 });
    } catch {
      toast(t("admin.todos.perfLoadFailed"), "error");
    } finally {
      setPerfLoading(false);
    }
  }, [perfDays, t]);

  useEffect(() => {
    if (tab !== "tasks") return;
    const silent = tasksLoadedOnce.current;
    const timer = setTimeout(() => {
      void load({ silent }).then(() => {
        tasksLoadedOnce.current = true;
      });
    }, 200);
    return () => clearTimeout(timer);
  }, [load, tab]);

  useEffect(() => {
    if (tab === "automation") void loadRules();
  }, [tab, loadRules]);

  useEffect(() => {
    if (tab === "performance") void loadPerformance();
  }, [tab, loadPerformance]);

  const patchTodo = async (id: string, payload: Record<string, unknown>) => {
    setPatchingId(id);
    try {
      const res = await fetch(`/api/admin/todos/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.todos.saveFailed"), "error");
        await load({ silent: true });
        return null;
      }
      const updated = data.todo as Todo;
      setTodos((prev) => prev.map((todo) => (todo.id === id ? updated : todo)));
      if (detailTodo?.id === id) setDetailTodo(updated);
      return updated;
    } catch {
      toast(t("admin.todos.saveFailed"), "error");
      await load({ silent: true });
      return null;
    } finally {
      setPatchingId(null);
    }
  };

  const quickAdd = async () => {
    const title = quickTitle.trim();
    if (!title || quickSaving) return;
    setQuickSaving(true);
    try {
      const res = await fetch("/api/admin/todos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, priority: "NORMAL" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.todos.saveFailed"), "error");
        return;
      }
      const created = data.todo as Todo | undefined;
      setQuickTitle("");

      // New tasks are OPEN + unassigned — leave filters that would hide them.
      if (statusFilter !== "OPEN" && statusFilter !== "ALL") {
        setStatusFilter("OPEN");
      }
      if (assigneeFilter) setAssigneeFilter("");
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (!title.toLowerCase().includes(q)) setSearch("");
      }

      if (created?.id) {
        setTodos((prev) =>
          prev.some((todo) => todo.id === created.id)
            ? prev
            : [created, ...prev]
        );
        setCounts((c) => ({ ...c, open: c.open + 1 }));
      } else {
        await load({ silent: true });
      }
      refreshAdminNavBadges();
      quickInputRef.current?.focus();
    } catch {
      toast(t("admin.todos.saveFailed"), "error");
    } finally {
      setQuickSaving(false);
    }
  };

  const toggleDone = async (todo: Todo) => {
    const markingDone = todo.status !== "DONE";
    setTogglingId(todo.id);
    // Keep the row visible while on All (default); only Open/Overdue/Mine hide it after refresh.
    setTodos((prev) =>
      prev.map((row) =>
        row.id === todo.id
          ? {
              ...row,
              status: markingDone ? "DONE" : "OPEN",
              completedAt: markingDone ? new Date().toISOString() : null,
            }
          : row
      )
    );
    try {
      const res = await fetch(`/api/admin/todos/${todo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ done: markingDone }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.todos.saveFailed"), "error");
        await load({ silent: true });
        return;
      }
      if (statusFilter === "ALL" || statusFilter === "DONE") {
        if (data.todo) {
          setTodos((prev) =>
            prev.map((row) =>
              row.id === todo.id ? { ...row, ...data.todo } : row
            )
          );
        }
        setCounts((c) => ({
          ...c,
          open: Math.max(0, c.open + (markingDone ? -1 : 1)),
        }));
      } else {
        await load({ silent: true });
      }
      refreshAdminNavBadges();
    } catch {
      toast(t("admin.todos.saveFailed"), "error");
      await load({ silent: true });
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (todo: Todo) => {
    if (!confirm(t("admin.todos.deleteConfirm", { title: todo.title }))) return;
    try {
      const res = await fetch(`/api/admin/todos/${todo.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.todos.deleteFailed"), "error");
        return;
      }
      toast(t("admin.todos.deleted"), "success");
      if (detailTodo?.id === todo.id) {
        setDetailTodo(null);
        setNotesDraft("");
      }
      await load({ silent: true });
      refreshAdminNavBadges();
    } catch {
      toast(t("admin.todos.deleteFailed"), "error");
    }
  };

  const openDetail = async (todo: Todo) => {
    setDetailTodo(todo);
    setNotesDraft(todo.notes || "");
    setResourceSearch("");
    setLibraryHits([]);
    setManualMinutes("");
    try {
      const res = await fetch(`/api/admin/todos/${todo.id}`);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.todo) {
        setDetailTodo(data.todo);
        setNotesDraft(data.todo.notes || "");
      }
    } catch {
      // keep list copy
    }
  };

  const closeDetail = () => {
    setDetailTodo(null);
    setNotesDraft("");
  };

  const saveNotes = async () => {
    if (!detailTodo) return;
    setNotesSaving(true);
    try {
      const plain = stripHtml(notesDraft);
      const updated = await patchTodo(detailTodo.id, {
        notes: plain ? notesDraft : null,
      });
      if (updated) toast(t("admin.todos.notesSaved"), "success");
    } finally {
      setNotesSaving(false);
    }
  };

  const searchLibrary = async (q: string) => {
    setResourceSearch(q);
    if (q.trim().length < 2) {
      setLibraryHits([]);
      return;
    }
    try {
      const res = await fetch(
        `/api/admin/resources?search=${encodeURIComponent(q.trim())}`
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok) setLibraryHits((data.resources || []).slice(0, 8));
    } catch {
      // ignore
    }
  };

  const attachLibrary = async (resourceId: string) => {
    if (!detailTodo) return;
    setResourceBusy(true);
    try {
      const res = await fetch(`/api/admin/todos/${detailTodo.id}/resources`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resourceId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.todos.resourceFailed"), "error");
        return;
      }
      setDetailTodo(data.todo);
      setTodos((prev) =>
        prev.map((x) => (x.id === data.todo.id ? data.todo : x))
      );
      setResourceSearch("");
      setLibraryHits([]);
      toast(t("admin.todos.resourceAdded"), "success");
    } catch {
      toast(t("admin.todos.resourceFailed"), "error");
    } finally {
      setResourceBusy(false);
    }
  };

  const uploadFile = async (file: File) => {
    if (!detailTodo) return;
    setResourceBusy(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("type", "FILE");
      const res = await fetch(`/api/admin/todos/${detailTodo.id}/resources`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.todos.resourceFailed"), "error");
        return;
      }
      setDetailTodo(data.todo);
      toast(t("admin.todos.resourceAdded"), "success");
    } catch {
      toast(t("admin.todos.resourceFailed"), "error");
    } finally {
      setResourceBusy(false);
    }
  };

  const removeResource = async (resourceRowId: string) => {
    if (!detailTodo) return;
    try {
      const res = await fetch(
        `/api/admin/todos/${detailTodo.id}/resources/${resourceRowId}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.todos.resourceRemoveFailed"), "error");
        return;
      }
      setDetailTodo(data.todo);
    } catch {
      toast(t("admin.todos.resourceRemoveFailed"), "error");
    }
  };

  const timeAction = async (action: "start" | "stop" | "manual") => {
    if (!detailTodo) return;
    setTimeBusy(true);
    try {
      const body: Record<string, unknown> = { action };
      if (action === "manual") {
        body.minutes = Number(manualMinutes);
      }
      const res = await fetch(`/api/admin/todos/${detailTodo.id}/time`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.todos.timeFailed"), "error");
        return;
      }
      setDetailTodo(data.todo);
      setTodos((prev) =>
        prev.map((x) => (x.id === data.todo.id ? data.todo : x))
      );
      if (action === "manual") setManualMinutes("");
      toast(t("admin.todos.timeSaved"), "success");
    } catch {
      toast(t("admin.todos.timeFailed"), "error");
    } finally {
      setTimeBusy(false);
    }
  };

  const saveRule = async (rule: AutoRule, patch: Partial<AutoRule>) => {
    setRulesSaving(rule.event);
    try {
      const res = await fetch("/api/admin/todos/rules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: rule.event, ...patch }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.todos.rulesSaveFailed"), "error");
        return;
      }
      setRules((prev) =>
        prev.map((r) => (r.event === data.rule.event ? data.rule : r))
      );
      toast(t("admin.todos.rulesSaved"), "success");
    } catch {
      toast(t("admin.todos.rulesSaveFailed"), "error");
    } finally {
      setRulesSaving(null);
    }
  };

  const statusChips: Array<{ id: StatusFilter; label: string; count?: number }> = [
    { id: "ALL", label: t("admin.todos.filterAll") },
    { id: "OPEN", label: t("admin.todos.filterOpen"), count: counts.open },
    { id: "OVERDUE", label: t("admin.todos.filterOverdue"), count: counts.overdue },
    { id: "MINE", label: t("admin.todos.filterMine"), count: counts.mine },
    { id: "DONE", label: t("admin.todos.filterDone") },
  ];

  const pageTabs: Array<{ id: PageTab; label: string }> = [
    { id: "tasks", label: t("admin.todos.tabTasks") },
    { id: "automation", label: t("admin.todos.tabAutomation") },
    { id: "performance", label: t("admin.todos.tabPerformance") },
  ];

  const detailModal =
    mounted &&
    detailTodo &&
    createPortal(
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <button
          type="button"
          className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          aria-label={t("common.cancel")}
          onClick={closeDetail}
        />
        <div className="relative z-10 flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-md border border-brand-champagne/25 bg-white shadow-[0_20px_55px_rgba(43,38,32,0.18)] dark:border-white/10 dark:bg-[#211f1c]">
          <div className="flex items-center justify-between border-b border-brand-champagne/15 px-5 py-4 dark:border-white/10">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-brand-champagne">
                {t("admin.todos.taskDetails")}
              </p>
              <h2 className="whitespace-pre-wrap break-words text-lg font-semibold leading-snug text-[#211f1c] dark:text-white">
                {detailTodo.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={closeDetail}
              className="rounded-full p-1.5 text-brand-champagne transition-colors hover:bg-brand-sweet-bianca/50 hover:text-brand-black dark:hover:bg-white/10 dark:hover:text-white"
              aria-label={t("common.cancel")}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto px-5 py-4">
            <div>
              <h3 className="mb-2 text-sm font-semibold text-[#211f1c] dark:text-white">
                {t("admin.todos.fieldNotes")}
              </h3>
              <RichTextEditor
                content={notesDraft}
                toolbar="notes"
                onChange={setNotesDraft}
                placeholder={t("admin.todos.notesPlaceholder")}
              />
              <div className="mt-2 flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  disabled={notesSaving}
                  onClick={() => void saveNotes()}
                  className="bg-brand-black text-white hover:bg-pink-900"
                >
                  {notesSaving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  {t("admin.todos.saveNotes")}
                </Button>
              </div>
            </div>

            <div className="border-t border-brand-champagne/15 pt-4 dark:border-white/10">
              <h3 className="mb-2 text-sm font-semibold text-[#211f1c] dark:text-white">
                {t("admin.todos.resources")}
              </h3>
              <div className="mb-2 flex flex-wrap gap-2">
                <div className="relative min-w-[14rem] flex-1">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-brand-champagne" />
                  <input
                    value={resourceSearch}
                    onChange={(e) => void searchLibrary(e.target.value)}
                    placeholder={t("admin.todos.searchResources")}
                    className="w-full rounded-md border border-brand-champagne/25 bg-white py-1.5 pl-8 pr-2 text-sm dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                  />
                  {libraryHits.length > 0 ? (
                    <ul className="absolute z-20 mt-1 max-h-40 w-full overflow-y-auto rounded-md border border-brand-champagne/25 bg-white shadow-lg dark:border-white/10 dark:bg-[#211f1c]">
                      {libraryHits.map((r) => (
                        <li key={r.id}>
                          <button
                            type="button"
                            disabled={resourceBusy}
                            onClick={() => void attachLibrary(r.id)}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-brand-sweet-bianca/40 dark:hover:bg-white/10"
                          >
                            <Library className="h-3.5 w-3.5 text-brand-champagne" />
                            <span className="truncate text-[#211f1c] dark:text-white">
                              {r.name}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={resourceBusy}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="mr-1.5 h-3.5 w-3.5" />
                  {t("admin.todos.uploadResource")}
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) void uploadFile(file);
                  }}
                />
              </div>
              {!detailTodo.resources?.length ? (
                <p className="text-sm text-brand-champagne">
                  {t("admin.todos.noResources")}
                </p>
              ) : (
                <ul className="divide-y divide-brand-champagne/10 dark:divide-white/10">
                  {detailTodo.resources.map((r) => (
                    <li
                      key={r.id}
                      className="flex items-center gap-2 py-2 text-sm text-[#211f1c] dark:text-white"
                    >
                      <Paperclip className="h-3.5 w-3.5 text-brand-champagne" />
                      <span className="min-w-0 flex-1 truncate">{r.name}</span>
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-pink-900 underline-offset-2 hover:underline dark:text-brand-sweet-bianca"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => void removeResource(r.id)}
                        className="rounded border border-red-200 p-1 text-red-600 dark:border-red-900/40 dark:text-red-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border-t border-brand-champagne/15 pt-4 dark:border-white/10">
              <h3 className="mb-2 text-sm font-semibold text-[#211f1c] dark:text-white">
                {t("admin.todos.timeTracking")}
              </h3>
              <p className="mb-3 text-xs text-brand-champagne">
                {t("admin.todos.timeLogged", {
                  time: formatMinutes(detailTodo.minutesLogged || 0),
                })}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {detailTodo.activeTimer ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={timeBusy}
                    onClick={() => void timeAction("stop")}
                    className="bg-brand-black text-white hover:bg-pink-900"
                  >
                    <StopCircle className="mr-1.5 h-3.5 w-3.5" />
                    {t("admin.todos.stopTimer")}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={timeBusy}
                    onClick={() => void timeAction("start")}
                  >
                    <Play className="mr-1.5 h-3.5 w-3.5" />
                    {t("admin.todos.startTimer")}
                  </Button>
                )}
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={manualMinutes}
                  onChange={(e) => setManualMinutes(e.target.value)}
                  placeholder={t("admin.todos.manualMinutes")}
                  className="w-28 rounded-md border border-brand-champagne/25 px-2 py-1.5 text-sm dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={timeBusy || !manualMinutes}
                  onClick={() => void timeAction("manual")}
                >
                  <Clock className="mr-1.5 h-3.5 w-3.5" />
                  {t("admin.todos.addMinutes")}
                </Button>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-brand-champagne/15 px-5 py-4 dark:border-white/10">
            <Button type="button" variant="outline" onClick={closeDetail}>
              {t("common.close")}
            </Button>
          </div>
        </div>
      </div>,
      document.body
    );

  return (
    <div>
      <div className="mb-6 border-b border-brand-champagne/15 pb-5 dark:border-white/10">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
          Bio Sculpture
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
          {t("admin.todos.title")}
        </h1>
        <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
          {t("admin.todos.subtitle")}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {pageTabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={
                tab === item.id
                  ? "rounded-md border border-pink-900 bg-brand-sweet-bianca/70 px-3 py-1.5 text-xs font-medium text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca"
                  : "rounded-md border border-brand-champagne/25 px-3 py-1.5 text-xs font-medium text-[#211f1c] dark:border-white/10 dark:text-white/80"
              }
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "tasks" ? (
        <>
          <Card className="mb-6 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
            <CardContent className="space-y-4 p-5">
              <div className="flex flex-wrap gap-2">
                {statusChips.map((chip) => {
                  const active = statusFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setStatusFilter(chip.id)}
                      className={
                        active
                          ? "rounded-md border border-pink-900 bg-brand-sweet-bianca/70 px-3 py-1.5 text-xs font-medium text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca"
                          : "rounded-md border border-brand-champagne/25 px-3 py-1.5 text-xs font-medium text-[#211f1c] dark:border-white/10 dark:text-white/80"
                      }
                    >
                      {chip.label}
                      {typeof chip.count === "number" ? (
                        <span className="ml-1.5 opacity-70">{chip.count}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative min-w-0 flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-champagne dark:text-white/40" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t("admin.todos.searchPlaceholder")}
                    className="w-full rounded-lg border border-brand-champagne/25 bg-white py-2 pl-10 pr-4 text-sm text-[#211f1c] placeholder:text-brand-champagne focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white dark:placeholder:text-brand-champagne"
                  />
                </div>
                <select
                  value={assigneeFilter}
                  onChange={(e) => setAssigneeFilter(e.target.value)}
                  className="rounded-lg border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                >
                  <option value="">{t("admin.todos.allAssignees")}</option>
                  <option value="unassigned">{t("admin.todos.unassigned")}</option>
                  {admins.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name || a.email}
                    </option>
                  ))}
                </select>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="rounded-lg border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                >
                  <option value="due">{t("admin.todos.sortDue")}</option>
                  <option value="priority">{t("admin.todos.sortPriority")}</option>
                  <option value="created">{t("admin.todos.sortCreated")}</option>
                  <option value="title">{t("admin.todos.sortTitle")}</option>
                </select>
              </div>
            </CardContent>
          </Card>

          <Card className="overflow-hidden border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
            <CardContent className="p-0">
              {isLoading ? (
                <div className="flex min-h-[280px] items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
                </div>
              ) : todos.length === 0 ? null : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-brand-champagne/15 bg-[#f7f5f2]/80 dark:border-white/10 dark:bg-white/[0.03]">
                        <th className="w-12 px-4 py-4 text-left text-xs font-semibold uppercase tracking-wider text-brand-champagne dark:text-white/55" />
                        <th className="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wider text-brand-champagne dark:text-white/55 sm:px-6">
                          {t("admin.todos.fieldTitle")}
                        </th>
                        <th className="px-3 py-4 text-left text-xs font-semibold uppercase tracking-wider text-brand-champagne dark:text-white/55">
                          {t("admin.todos.fieldPriority")}
                        </th>
                        <th className="px-3 py-4 text-left text-xs font-semibold uppercase tracking-wider text-brand-champagne dark:text-white/55">
                          {t("admin.todos.fieldDue")}
                        </th>
                        <th className="px-3 py-4 text-left text-xs font-semibold uppercase tracking-wider text-brand-champagne dark:text-white/55">
                          {t("admin.todos.fieldAssignees")}
                        </th>
                        <th
                          className={`${ADMIN_TODO_COL_TIME} px-4 py-4 text-left text-xs font-semibold uppercase tracking-wider text-brand-champagne dark:text-white/55`}
                        >
                          {t("admin.todos.fieldTime")}
                        </th>
                        <th className="px-4 py-4 text-right text-xs font-semibold uppercase tracking-wider text-brand-champagne dark:text-white/55 sm:px-6">
                          {t("admin.todos.actions")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-champagne/10 dark:divide-white/10">
                      {todos.map((todo) => {
                        const overdue = isOverdue(todo);
                        const done = todo.status === "DONE";
                        const notesPreview = stripHtml(todo.notes);
                        const busy = patchingId === todo.id;
                        const ids = todoAssigneeIds(todo);
                        return (
                          <tr key={todo.id}>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => void toggleDone(todo)}
                                disabled={togglingId === todo.id}
                                className="text-[#211f1c] dark:text-white"
                                aria-label={
                                  done
                                    ? t("admin.todos.reopen")
                                    : t("admin.todos.complete")
                                }
                              >
                                {togglingId === todo.id ? (
                                  <Loader2 className="h-5 w-5 animate-spin text-brand-champagne" />
                                ) : done ? (
                                  <CheckSquare className="h-5 w-5 text-pink-900 dark:text-brand-sweet-bianca" />
                                ) : (
                                  <Square className="h-5 w-5 text-brand-champagne" />
                                )}
                              </button>
                            </td>
                            <td className="px-4 py-3 sm:px-6">
                              <AdminTodosHoverPreview
                                todo={{
                                  id: todo.id,
                                  title: todo.title,
                                  notesPlain: notesPreview,
                                  status: todo.status,
                                  priorityLabel: priorityLabel[todo.priority],
                                  dueLabel: formatDueDisplay(todo.dueAt),
                                  overdue,
                                  assignees:
                                    todo.assignees?.length
                                      ? todo.assignees
                                      : todo.assignee
                                        ? [todo.assignee]
                                        : ids
                                            .map((id) =>
                                              admins.find((a) => a.id === id)
                                            )
                                            .filter(Boolean) as AdminUser[],
                                  unassignedLabel: t("admin.todos.unassigned"),
                                  timeLabel: formatMinutes(
                                    todo.minutesLogged || 0
                                  ),
                                  sourceType: todo.sourceType,
                                }}
                                statusOpenLabel={t("admin.todos.filterOpen")}
                                statusDoneLabel={t("admin.todos.filterDone")}
                                overdueLabel={t("admin.todos.overdueBadge")}
                                priorityFieldLabel={t(
                                  "admin.todos.fieldPriority"
                                )}
                                dueFieldLabel={t("admin.todos.fieldDue")}
                                assigneesFieldLabel={t(
                                  "admin.todos.fieldAssignees"
                                )}
                                timeFieldLabel={t("admin.todos.fieldTime")}
                                notesFieldLabel={t("admin.todos.fieldNotes")}
                              >
                                <input
                                  defaultValue={todo.title}
                                  key={`${todo.id}-${todo.updatedAt || todo.createdAt}-${todo.title}`}
                                  disabled={busy || done}
                                  onBlur={(e) => {
                                    const next = e.target.value.trim();
                                    if (!next) {
                                      e.target.value = todo.title;
                                      return;
                                    }
                                    if (next !== todo.title) {
                                      void patchTodo(todo.id, { title: next });
                                    }
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      (e.target as HTMLInputElement).blur();
                                    }
                                  }}
                                  className={`w-full min-w-[12rem] bg-transparent text-sm font-medium focus:outline-none focus:ring-0 ${
                                    done
                                      ? "text-brand-champagne line-through"
                                      : "text-[#211f1c] dark:text-white"
                                  }`}
                                />
                                {notesPreview ? (
                                  <button
                                    type="button"
                                    onClick={() => void openDetail(todo)}
                                    className="mt-0.5 line-clamp-1 max-w-md text-left text-xs text-brand-champagne hover:text-pink-900 dark:hover:text-brand-sweet-bianca"
                                  >
                                    {notesPreview}
                                  </button>
                                ) : null}
                                {todo.sourceType ? (
                                  <span className="mt-0.5 inline-block text-[10px] uppercase tracking-wide text-brand-champagne">
                                    {todo.sourceType}
                                  </span>
                                ) : null}
                              </AdminTodosHoverPreview>
                            </td>
                            <td className="px-3 py-3">
                              <select
                                value={todo.priority}
                                disabled={busy}
                                onChange={(e) =>
                                  void patchTodo(todo.id, {
                                    priority: e.target.value as Priority,
                                  })
                                }
                                className={`${prioritySelectClass} ${
                                  todo.priority === "HIGH"
                                    ? "text-pink-900 dark:text-brand-sweet-bianca"
                                    : todo.priority === "LOW"
                                      ? "text-brand-champagne"
                                      : ""
                                }`}
                              >
                                <option value="LOW">{priorityLabel.LOW}</option>
                                <option value="NORMAL">{priorityLabel.NORMAL}</option>
                                <option value="HIGH">{priorityLabel.HIGH}</option>
                              </select>
                            </td>
                            <td className="px-3 py-3">
                              <input
                                type="date"
                                value={toDateInput(todo.dueAt)}
                                disabled={busy}
                                onChange={(e) =>
                                  void patchTodo(todo.id, {
                                    dueAt: e.target.value || null,
                                  })
                                }
                                className={`${dueInputClass} ${
                                  overdue
                                    ? "font-medium text-pink-900 dark:text-brand-sweet-bianca"
                                    : "text-brand-champagne dark:text-white/70"
                                }`}
                              />
                            </td>
                            <td className="px-3 py-3">
                              <AdminTodosAssigneePicker
                                admins={admins}
                                value={ids}
                                disabled={busy}
                                unassignedLabel={t("admin.todos.unassigned")}
                                onChange={(next) =>
                                  void patchTodo(todo.id, { assigneeIds: next })
                                }
                              />
                            </td>
                            <td
                              className={`${ADMIN_TODO_COL_TIME} px-4 py-3 text-xs text-brand-champagne`}
                            >
                              {formatMinutes(todo.minutesLogged || 0)}
                              {todo.activeTimer ? (
                                <span className="ml-1 text-pink-900 dark:text-brand-sweet-bianca">
                                  ●
                                </span>
                              ) : null}
                            </td>
                            <td
                              className={`${ADMIN_COL_ACTIONS} whitespace-nowrap px-4 py-3 text-right sm:px-6`}
                            >
                              <AdminRowActions
                                menuLabel={t("admin.todos.actions")}
                                actions={[
                                  {
                                    id: "details",
                                    label: t("admin.todos.taskDetails"),
                                    icon: <FileText className="h-3.5 w-3.5" />,
                                    onClick: () => void openDetail(todo),
                                  },
                                  {
                                    id: "delete",
                                    label: t("common.delete"),
                                    icon: <Trash2 className="h-3.5 w-3.5" />,
                                    variant: "outline",
                                    className:
                                      "border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-900/40 dark:text-red-400 dark:hover:bg-red-950/40",
                                    onClick: () => handleDelete(todo),
                                  },
                                ]}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {!isLoading && (
                <div className="border-t border-brand-champagne/15 px-4 py-4 dark:border-white/10 sm:px-6">
                  <div className="flex items-center gap-3">
                    <Plus className="h-5 w-5 shrink-0 text-brand-champagne" />
                    <input
                      ref={quickInputRef}
                      value={quickTitle}
                      onChange={(e) => setQuickTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void quickAdd();
                        }
                        if (e.key === "Escape") setQuickTitle("");
                      }}
                      disabled={quickSaving}
                      placeholder={t("admin.todos.quickAddPlaceholder")}
                      className="min-w-0 flex-1 bg-transparent text-sm text-[#211f1c] placeholder:text-brand-champagne focus:outline-none dark:text-white dark:placeholder:text-brand-champagne"
                    />
                    {quickSaving ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand-champagne" />
                    ) : null}
                  </div>
                  <p className="mt-2 pl-8 text-[11px] text-brand-champagne">
                    {t("admin.todos.quickAddHint")}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}

      {tab === "automation" ? (
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardContent className="space-y-4 p-5">
            <p className="text-sm text-brand-champagne">
              {t("admin.todos.automationHint")}
            </p>
            {rulesLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-brand-champagne" />
              </div>
            ) : (
              <ul className="space-y-4">
                {rules.map((rule) => (
                  <li
                    key={rule.event}
                    className="rounded-md border border-brand-champagne/20 p-4 dark:border-white/10"
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#211f1c] dark:text-white">
                          {eventLabel[rule.event]}
                        </p>
                        <p className="text-xs text-brand-champagne">{rule.event}</p>
                      </div>
                      <label className="flex items-center gap-2 text-xs text-[#211f1c] dark:text-white">
                        <input
                          type="checkbox"
                          checked={rule.enabled}
                          disabled={rulesSaving === rule.event}
                          onChange={(e) =>
                            void saveRule(rule, { enabled: e.target.checked })
                          }
                        />
                        {t("admin.todos.ruleEnabled")}
                      </label>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] uppercase tracking-wide text-brand-champagne">
                          {t("admin.todos.ruleTitle")}
                        </label>
                        <input
                          defaultValue={rule.titleTemplate}
                          key={`${rule.event}-${rule.titleTemplate}`}
                          onBlur={(e) => {
                            const next = e.target.value.trim();
                            if (next && next !== rule.titleTemplate) {
                              void saveRule(rule, { titleTemplate: next });
                            }
                          }}
                          className="w-full rounded-md border border-brand-champagne/25 px-2 py-1.5 text-sm dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] uppercase tracking-wide text-brand-champagne">
                          {t("admin.todos.fieldPriority")}
                        </label>
                        <select
                          value={rule.priority}
                          disabled={rulesSaving === rule.event}
                          onChange={(e) =>
                            void saveRule(rule, {
                              priority: e.target.value as Priority,
                            })
                          }
                          className="w-full rounded-md border border-brand-champagne/25 px-2 py-1.5 text-sm dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                        >
                          <option value="LOW">{priorityLabel.LOW}</option>
                          <option value="NORMAL">{priorityLabel.NORMAL}</option>
                          <option value="HIGH">{priorityLabel.HIGH}</option>
                        </select>
                      </div>
                    </div>
                    <div className="mt-3">
                      <label className="mb-1 block text-[11px] uppercase tracking-wide text-brand-champagne">
                        {t("admin.todos.ruleAssignees")}
                      </label>
                      <AdminTodosAssigneePicker
                        admins={admins}
                        value={rule.assigneeIds || []}
                        disabled={rulesSaving === rule.event}
                        unassignedLabel={t("admin.todos.unassigned")}
                        onChange={(ids) =>
                          void saveRule(rule, { assigneeIds: ids } as any)
                        }
                      />
                      <p className="mt-1 text-[11px] text-brand-champagne">
                        {t("admin.todos.ruleAssigneesHint")}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : null}

      {tab === "performance" ? (
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardContent className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-brand-champagne">
                {t("admin.todos.perfHint")}
              </p>
              <select
                value={perfDays}
                onChange={(e) => setPerfDays(Number(e.target.value))}
                className="rounded-md border border-brand-champagne/25 px-2 py-1.5 text-sm dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
              >
                <option value={7}>{t("admin.todos.perfDays", { n: "7" })}</option>
                <option value={30}>{t("admin.todos.perfDays", { n: "30" })}</option>
                <option value={90}>{t("admin.todos.perfDays", { n: "90" })}</option>
              </select>
            </div>
            {perfLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-brand-champagne" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-brand-champagne/15 text-left text-xs uppercase tracking-wider text-brand-champagne">
                      <th className="px-2 py-3">{t("admin.todos.perfAdmin")}</th>
                      <th className="px-2 py-3">{t("admin.todos.perfOpen")}</th>
                      <th className="px-2 py-3">{t("admin.todos.perfOverdue")}</th>
                      <th className="px-2 py-3">{t("admin.todos.perfDone")}</th>
                      <th className="px-2 py-3">{t("admin.todos.perfTime")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-champagne/10 dark:divide-white/10">
                    {perfRows.map((row) => (
                      <tr key={row.user.id}>
                        <td className="px-2 py-3 text-sm font-medium text-[#211f1c] dark:text-white">
                          {row.user.name || row.user.email}
                        </td>
                        <td className="px-2 py-3 text-sm text-[#211f1c] dark:text-white">
                          {row.open}
                        </td>
                        <td className="px-2 py-3 text-sm text-[#211f1c] dark:text-white">
                          {row.overdue}
                        </td>
                        <td className="px-2 py-3 text-sm text-[#211f1c] dark:text-white">
                          {row.done}
                        </td>
                        <td className="px-2 py-3 text-sm text-[#211f1c] dark:text-white">
                          {formatMinutes(row.minutes)}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-[#f7f5f2]/60 dark:bg-white/[0.03]">
                      <td className="px-2 py-3 text-sm font-semibold text-[#211f1c] dark:text-white">
                        {t("admin.todos.perfTotal")}
                      </td>
                      <td className="px-2 py-3 text-sm font-semibold">
                        {perfTotals.open}
                      </td>
                      <td className="px-2 py-3 text-sm font-semibold">
                        {perfTotals.overdue}
                      </td>
                      <td className="px-2 py-3 text-sm font-semibold">
                        {perfTotals.done}
                      </td>
                      <td className="px-2 py-3 text-sm font-semibold">
                        {formatMinutes(perfTotals.minutes)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {detailModal}
    </div>
  );
}
