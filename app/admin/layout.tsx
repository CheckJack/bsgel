"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminErrorBoundary } from "@/components/admin/admin-error-boundary";
import { cn } from "@/lib/utils";
import { AdminAiWidget } from "@/components/admin/admin-ai-widget";
import { AdminNoteFloatProvider } from "@/contexts/admin-note-float-context";
import { AdminNoteFloat } from "@/components/admin/admin-note-float";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    } else if (session && session.user.role !== "ADMIN") {
      router.push("/");
    }
  }, [session, status, router]);

  if (status === "loading") {
    return (
      <div className="flex h-screen items-center justify-center bg-[#f7f5f2] dark:bg-[#171614]">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-brand-champagne/25 border-t-brand-black dark:border-brand-sweet-bianca/25 dark:border-t-brand-sweet-bianca" />
          <span className="font-header text-xs uppercase tracking-[0.18em] text-brand-champagne dark:text-brand-sweet-bianca/70">
            Bio Sculpture
          </span>
        </div>
      </div>
    );
  }

  if (!session || session.user.role !== "ADMIN") {
    return null;
  }

  return (
    <AdminNoteFloatProvider>
      <div
        data-admin-shell
        className="fixed inset-0 flex h-screen overflow-hidden bg-[#f7f5f2] font-header text-[#211f1c] dark:bg-[#171614] dark:text-[#f7f5f2]"
      >
        {/* Desktop Sidebar */}
        <aside className={cn(
          "hidden overflow-hidden md:block md:flex-shrink-0 transition-[width] duration-200 ease-out",
          isSidebarCollapsed ? "md:w-0" : "md:w-[17rem]"
        )}>
          <AdminSidebar 
            collapsed={isSidebarCollapsed}
            onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          />
        </aside>

        {/* Mobile Sidebar Overlay */}
        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] md:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />
        )}
        <aside className="md:hidden">
          <AdminSidebar
            isMobileOpen={isMobileMenuOpen}
            onMobileClose={() => setIsMobileMenuOpen(false)}
          />
        </aside>

        {/* Main Content */}
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Top Header */}
          <AdminHeader 
            onMenuClick={() => setIsMobileMenuOpen(true)}
            onSidebarToggle={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            isSidebarCollapsed={isSidebarCollapsed}
          />

          {/* Content */}
          <main className="flex-1 overflow-y-auto bg-[#f7f5f2] dark:bg-[#171614]">
            <div className="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8">
              <AdminErrorBoundary>
                {children}
              </AdminErrorBoundary>
            </div>
          </main>
        </div>
        <AdminAiWidget />
        <AdminNoteFloat />
      </div>
    </AdminNoteFloatProvider>
  );
}

