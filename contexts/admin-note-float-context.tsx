"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  ADMIN_NOTE_FLOAT_KEY,
  type AdminNoteFloatState,
} from "@/lib/admin-notes-shared";

type AdminNoteFloatContextValue = {
  float: AdminNoteFloatState | null;
  /** Open the suspended notes list (header icon). */
  openNotesList: () => void;
  /** Open / restore a full suspended note. */
  suspendNote: (noteId: string) => void;
  /** From a note, go back to the list without closing the float. */
  showNotesList: () => void;
  closeFloat: () => void;
  updateFloat: (patch: Partial<AdminNoteFloatState>) => void;
};

const AdminNoteFloatContext = createContext<AdminNoteFloatContextValue | null>(
  null
);

function defaultPosition(): Pick<AdminNoteFloatState, "x" | "y" | "size"> {
  if (typeof window === "undefined") {
    return { x: 24, y: 24, size: "md" };
  }
  const w = 380;
  const h = 480;
  return {
    x: Math.max(16, window.innerWidth - w - 24),
    y: Math.max(16, window.innerHeight - h - 24),
    size: "md",
  };
}

function normalizeStored(raw: unknown): AdminNoteFloatState | null {
  if (!raw || typeof raw !== "object") return null;
  const parsed = raw as Record<string, unknown>;

  const size =
    parsed.size === "sm" || parsed.size === "md" || parsed.size === "lg"
      ? parsed.size
      : "md";
  const x = typeof parsed.x === "number" ? parsed.x : null;
  const y = typeof parsed.y === "number" ? parsed.y : null;
  if (x == null || y == null) return null;

  const minimized = typeof parsed.minimized === "boolean" ? parsed.minimized : false;
  const title = typeof parsed.title === "string" ? parsed.title : undefined;

  // v2: explicit mode
  if (parsed.mode === "list") {
    return { mode: "list", x, y, size, minimized, title };
  }
  if (parsed.mode === "note" && typeof parsed.noteId === "string" && parsed.noteId) {
    return {
      mode: "note",
      noteId: parsed.noteId,
      x,
      y,
      size,
      minimized,
      title,
    };
  }

  // v1: noteId-only suspended note
  if (typeof parsed.noteId === "string" && parsed.noteId) {
    return {
      mode: "note",
      noteId: parsed.noteId,
      x,
      y,
      size,
      minimized,
      title,
    };
  }

  return null;
}

function readStored(): AdminNoteFloatState | null {
  try {
    const raw = localStorage.getItem(ADMIN_NOTE_FLOAT_KEY);
    if (raw) return normalizeStored(JSON.parse(raw));
    // migrate v1 key if present
    const legacy = localStorage.getItem("admin-note-float-v1");
    if (legacy) {
      const migrated = normalizeStored(JSON.parse(legacy));
      if (migrated) {
        localStorage.setItem(ADMIN_NOTE_FLOAT_KEY, JSON.stringify(migrated));
        localStorage.removeItem("admin-note-float-v1");
      }
      return migrated;
    }
    return null;
  } catch {
    return null;
  }
}

export function AdminNoteFloatProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [float, setFloat] = useState<AdminNoteFloatState | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setFloat(readStored());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      if (float) {
        localStorage.setItem(ADMIN_NOTE_FLOAT_KEY, JSON.stringify(float));
      } else {
        localStorage.removeItem(ADMIN_NOTE_FLOAT_KEY);
      }
    } catch {
      // ignore
    }
  }, [float, hydrated]);

  const openNotesList = useCallback(() => {
    setFloat((prev) => {
      if (prev?.mode === "list" && !prev.minimized) {
        // Toggle closed when list is already open
        return null;
      }
      if (prev) {
        return {
          ...prev,
          mode: "list",
          noteId: undefined,
          minimized: false,
          title: undefined,
        };
      }
      return {
        mode: "list",
        ...defaultPosition(),
        minimized: false,
      };
    });
  }, []);

  const showNotesList = useCallback(() => {
    setFloat((prev) => {
      if (!prev) {
        return {
          mode: "list",
          ...defaultPosition(),
          minimized: false,
        };
      }
      return {
        ...prev,
        mode: "list",
        noteId: undefined,
        minimized: false,
        title: undefined,
      };
    });
  }, []);

  const suspendNote = useCallback((noteId: string) => {
    setFloat((prev) => {
      if (prev?.mode === "note" && prev.noteId === noteId) {
        return { ...prev, minimized: false };
      }
      const pos = prev
        ? { x: prev.x, y: prev.y, size: prev.size }
        : defaultPosition();
      return {
        mode: "note",
        noteId,
        ...pos,
        minimized: false,
      };
    });
  }, []);

  const closeFloat = useCallback(() => setFloat(null), []);

  const updateFloat = useCallback((patch: Partial<AdminNoteFloatState>) => {
    setFloat((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const value = useMemo(
    () => ({
      float,
      openNotesList,
      showNotesList,
      suspendNote,
      closeFloat,
      updateFloat,
    }),
    [float, openNotesList, showNotesList, suspendNote, closeFloat, updateFloat]
  );

  return (
    <AdminNoteFloatContext.Provider value={value}>
      {children}
    </AdminNoteFloatContext.Provider>
  );
}

export function useAdminNoteFloat() {
  const ctx = useContext(AdminNoteFloatContext);
  if (!ctx) {
    throw new Error("useAdminNoteFloat must be used within AdminNoteFloatProvider");
  }
  return ctx;
}
