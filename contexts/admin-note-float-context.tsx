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
} from "@/lib/admin-notes";

type AdminNoteFloatContextValue = {
  float: AdminNoteFloatState | null;
  suspendNote: (noteId: string) => void;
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

function readStored(): AdminNoteFloatState | null {
  try {
    const raw = localStorage.getItem(ADMIN_NOTE_FLOAT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdminNoteFloatState;
    if (!parsed?.noteId || typeof parsed.x !== "number" || typeof parsed.y !== "number") {
      return null;
    }
    if (!["sm", "md", "lg"].includes(parsed.size)) parsed.size = "md";
    if (typeof parsed.minimized !== "boolean") parsed.minimized = false;
    if (typeof parsed.title !== "string") parsed.title = undefined;
    return parsed;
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

  const suspendNote = useCallback((noteId: string) => {
    setFloat((prev) => {
      if (prev?.noteId === noteId) {
        // Re-open same note if it was minimized
        return { ...prev, minimized: false };
      }
      const pos = prev
        ? { x: prev.x, y: prev.y, size: prev.size }
        : defaultPosition();
      return { noteId, ...pos, minimized: false };
    });
  }, []);

  const closeFloat = useCallback(() => setFloat(null), []);

  const updateFloat = useCallback((patch: Partial<AdminNoteFloatState>) => {
    setFloat((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const value = useMemo(
    () => ({ float, suspendNote, closeFloat, updateFloat }),
    [float, suspendNote, closeFloat, updateFloat]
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
