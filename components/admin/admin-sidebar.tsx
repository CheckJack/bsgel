"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  LayoutDashboard, 
  Package, 
  FolderTree, 
  ShoppingCart,
  Home,
  LogOut,
  X,
  ChevronDown,
  Tags,
  Users,
  Shield,
  Images,
  BarChart3,
  FileText,
  Store,
  TrendingUp,
  MapPin,
  MessageCircle,
  BookOpen,
  Ticket,
  Bell,
  Award,
  Coins,
  Gift,
  Settings as SettingsIcon,
  ClipboardList,
  Star,
  Calendar,
  Receipt,
  Landmark,
  MessagesSquare,
  Palette,
  Mail,
  Library,
  ListTodo,
  Wallet,
  Handshake,
  Gauge,
  Sparkles,
  Megaphone,
} from "lucide-react";
import { signOutToLogin } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { useState, useEffect, useCallback } from "react";
import { useLanguage } from "@/contexts/language-context";
import { ADMIN_NAV_BADGES_EVENT } from "@/lib/admin-nav-badges";

interface AdminSidebarProps {
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

interface NavItem {
  title: string;
  href?: string;
  icon: any;
  badgeKey?: "tickets" | "customers" | "stock" | "orders" | "todos";
  external?: boolean;
  children?: NavItem[];
}

interface NavSection {
  title: string;
  items: NavItem[];
}

type NavBadges = {
  tickets: number;
  customers: number;
  stock: number;
  orders: number;
  todos: number;
};

function NavBadge({ count }: { count?: number }) {
  if (!count || count <= 0) return null;
  const label = count > 99 ? "99+" : String(count);
  return (
    <span className="ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-pink-900 px-1.5 text-[10px] font-semibold leading-none text-white">
      {label}
    </span>
  );
}

export function AdminSidebar({ isMobileOpen, onMobileClose, collapsed = false, onToggleCollapse }: AdminSidebarProps) {
  const pathname = usePathname();
  const { t } = useLanguage();
  const [openDropdowns, setOpenDropdowns] = useState<Set<string>>(new Set());
  const [badges, setBadges] = useState<NavBadges>({
    tickets: 0,
    customers: 0,
    stock: 0,
    orders: 0,
    todos: 0,
  });

  const loadBadges = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/nav-badges", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (!data) return;
      setBadges({
        tickets: Number(data.tickets) || 0,
        customers: Number(data.customers) || 0,
        stock: Number(data.stock) || 0,
        orders: Number(data.orders) || 0,
        todos: Number(data.todos) || 0,
      });
    } catch {
      // ignore transient badge failures
    }
  }, []);

  useEffect(() => {
    void loadBadges();
    const onFocus = () => void loadBadges();
    const onVisible = () => {
      if (document.visibilityState === "visible") void loadBadges();
    };
    const onRefresh = () => void loadBadges();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(ADMIN_NAV_BADGES_EVENT, onRefresh);
    const timer = window.setInterval(() => void loadBadges(), 30_000);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(ADMIN_NAV_BADGES_EVENT, onRefresh);
      window.clearInterval(timer);
    };
  }, [loadBadges, pathname]);

  const navSections: NavSection[] = [
    {
      title: t("sidebar.mainHome"),
      items: [
        {
          title: t("sidebar.dashboard"),
          href: "/admin",
          icon: LayoutDashboard,
        },
        {
          title: t("sidebar.orders"),
          href: "/admin/orders",
          icon: ShoppingCart,
          badgeKey: "orders",
        },
        {
          title: t("sidebar.products"),
          href: "/admin/products",
          icon: Package,
        },
        {
          title: t("sidebar.stock"),
          href: "/admin/stock",
          icon: Package,
          badgeKey: "stock",
        },
        {
          title: t("sidebar.blogs"),
          href: "/admin/blogs",
          icon: BookOpen,
        },
        {
          title: t("sidebar.customers"),
          href: "/admin/customers",
          icon: Users,
          badgeKey: "customers",
        },
        {
          title: t("sidebar.teamCalendar"),
          href: "/admin/calendar",
          icon: Calendar,
        },
        {
          title: t("sidebar.content"),
          href: "/admin/content",
          icon: FileText,
        },
        {
          title: t("sidebar.tickets"),
          href: "/admin/messages",
          icon: MessageCircle,
          badgeKey: "tickets",
        },
        {
          title: t("sidebar.todos"),
          href: "/admin/todos",
          icon: ListTodo,
          badgeKey: "todos",
        },
      ],
    },
    {
      title: t("sidebar.allPages"),
      items: [
        {
          title: t("sidebar.financials"),
          href: "/admin/financials",
          icon: Wallet,
        },
        {
          title: t("sidebar.performance"),
          href: "/admin/performance",
          icon: Gauge,
        },
        {
          title: t("sidebar.nailTryOn"),
          href: "/admin/nail-tryon",
          icon: Sparkles,
        },
        {
          title: t("sidebar.crm"),
          href: "/admin/crm",
          icon: Handshake,
        },
        {
          title: t("sidebar.activityLogs"),
          href: "/admin/logs",
          icon: ClipboardList,
        },
        {
          title: t("sidebar.ecommerce"),
          icon: Store,
          children: [
            {
              title: t("sidebar.categories"),
              href: "/admin/categories",
              icon: FolderTree,
            },
            {
              title: t("sidebar.attributes"),
              href: "/admin/attributes",
              icon: Tags,
            },
            {
              title: t("sidebar.colourTones"),
              href: "/admin/colour-tones",
              icon: Palette,
            },
            {
              title: t("sidebar.productReviews"),
              href: "/admin/reviews",
              icon: Star,
            },
            {
              title: t("sidebar.shippingConfiguration"),
              href: "/admin/shipping",
              icon: Receipt,
            },
            {
              title: t("sidebar.paymentInstructions"),
              href: "/admin/payment-instructions",
              icon: Landmark,
            },
            {
              title: t("sidebar.analytics"),
              href: "/admin/analytics",
              icon: BarChart3,
            },
          ],
        },
        {
          title: t("marketing.title"),
          icon: TrendingUp,
          children: [
            {
              title: t("sidebar.blogComments"),
              href: "/admin/comments",
              icon: MessagesSquare,
            },
            {
              title: t("sidebar.coupons"),
              href: "/admin/coupons",
              icon: Ticket,
            },
            {
              title: t("sidebar.notifications"),
              href: "/admin/notifications",
              icon: Bell,
            },
            {
              title: t("sidebar.emails"),
              href: "/admin/emails",
              icon: Mail,
            },
          ],
        },
        {
          title: t("sidebar.affiliatesRewards"),
          icon: Gift,
          children: [
            {
              title: t("sidebar.featureSettings"),
              href: "/admin/feature-settings",
              icon: SettingsIcon,
            },
            {
              title: t("sidebar.affiliates"),
              href: "/admin/affiliates",
              icon: Users,
            },
            {
              title: t("sidebar.pointsConfiguration"),
              href: "/admin/points-config",
              icon: SettingsIcon,
            },
            {
              title: t("sidebar.rewardsCatalog"),
              href: "/admin/rewards",
              icon: Gift,
            },
            {
              title: t("sidebar.pointsTransactions"),
              href: "/admin/points-transactions",
              icon: Coins,
            },
            {
              title: t("sidebar.affiliateTiers"),
              href: "/admin/affiliate-tiers",
              icon: Award,
            },
          ],
        },
        {
          title: t("sidebar.homeHero") || "Homepage hero",
          href: "/admin/home-hero",
          icon: Megaphone,
        },
        {
          title: t("sidebar.pages"),
          href: "/admin/pages",
          icon: FileText,
        },
        {
          title: t("sidebar.resources"),
          href: "/admin/resources",
          icon: Library,
        },
        {
          title: t("sidebar.users"),
          icon: Users,
          children: [
            {
              title: t("sidebar.users"),
              href: "/admin/users",
              icon: Users,
            },
            {
              title: t("sidebar.roles"),
              href: "/admin/roles",
              icon: Shield,
            },
            {
              title: t("sidebar.certifications"),
              href: "/admin/certifications",
              icon: Award,
            },
            {
              title: t("sidebar.salons"),
              href: "/admin/salons",
              icon: MapPin,
            },
            {
              title: t("sidebar.gallery"),
              href: "/admin/gallery",
              icon: Images,
            },
          ],
        },
        {
          title: t("sidebar.training"),
          icon: BookOpen,
          children: [
            {
              title: t("sidebar.trainingPrograms"),
              href: "/admin/trainings",
              icon: BookOpen,
            },
            {
              title: t("sidebar.trainingSessions"),
              href: "/admin/trainings/sessions",
              icon: Calendar,
            },
            {
              title: t("sidebar.trainingBookings"),
              href: "/admin/trainings/bookings",
              icon: ClipboardList,
            },
            {
              title: t("sidebar.portalFormacao"),
              href: "/admin/portal-formacao",
              icon: ClipboardList,
            },
          ],
        },
      ],
    },
    {
      title: t("settings.title"),
      items: [
        {
          title: t("settings.viewShop"),
          href: "/",
          icon: Home,
          external: true,
        },
      ],
    },
  ];

  const isItemActive = (item: NavItem): boolean => {
    if (item.href) {
      // Exact match
      if (pathname === item.href) {
        return true;
      }
      
      // For items with children, check if any child is active first
      if (item.children && item.children.length > 0) {
        // If a child is active, the parent should be active too (for dropdown highlighting)
        const hasActiveChild = item.children.some((child) => {
          if (!child.href) return false;
          // Exact match with child
          if (pathname === child.href) return true;
          // Check if pathname is a sub-path of this child
          if (pathname?.startsWith(child.href + "/")) {
            // Make sure it's not matching another sibling child's path
            const otherChildren = (item.children || []).filter((c) => c.href && c.href !== child.href);
            const matchesSibling = otherChildren.some((sibling) => 
              sibling.href && pathname?.startsWith(sibling.href + "/")
            );
            // Only active if it matches this child and not a sibling
            return !matchesSibling;
          }
          return false;
        });
        
        if (hasActiveChild) {
          return true;
        }
        
        // If no child matches, check if it's a direct sub-path of parent (not a child's path)
        if (pathname?.startsWith(item.href + "/")) {
          // Make sure it's not matching any child's path
          const matchesAnyChild = item.children?.some((child) => 
            child.href && pathname?.startsWith(child.href + "/")
          ) || false;
          // Only active if it's a sub-path of parent but not a child
          return !matchesAnyChild;
        }
      } else {
        // For items without children, use startsWith for sub-pages
        return item.href !== "/admin" && pathname?.startsWith(item.href + "/");
      }
    }
    if (item.children) {
      return item.children.some((child) => isItemActive(child));
    }
    return false;
  };

  // Automatically open dropdown for the active section when navigating
  useEffect(() => {
    // Find which dropdown (if any) contains the active page
    let activeDropdownTitle: string | null = null;
    navSections.forEach((section) => {
      section.items.forEach((item) => {
        if (item.children) {
          // Check if any child matches the current pathname
          const hasActiveChild = item.children.some((child) => {
            if (!child.href) return false;
            return pathname === child.href || pathname?.startsWith(child.href + "/");
          });
          
          if (hasActiveChild || isItemActive(item)) {
            activeDropdownTitle = item.title;
          }
        }
      });
    });

    // If we found an active dropdown, ensure it's open (and close others)
    // If no active dropdown, don't change the open dropdowns state
    if (activeDropdownTitle) {
      setOpenDropdowns((prev) => {
        // Only update if the active dropdown isn't already the only one open
        if (prev.size !== 1 || !prev.has(activeDropdownTitle!)) {
          return new Set([activeDropdownTitle!]);
        }
        return prev;
      });
    }
  }, [pathname]);

  const toggleDropdown = (title: string) => {
    setOpenDropdowns((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(title)) {
        // If clicking the same dropdown, close it
        newSet.delete(title);
      } else {
        // If opening a new dropdown, close all others first (only one open at a time)
        newSet.clear();
        newSet.add(title);
      }
      return newSet;
    });
  };

  return (
    <div className={cn(
      "flex h-full flex-col border-r border-black/10 bg-white text-[#211f1c] shadow-[8px_0_32px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] dark:text-[#f7f5f2]",
      "md:static md:translate-x-0",
      "fixed inset-y-0 left-0 z-50 w-[17rem] transform transition-transform duration-200 ease-out",
      isMobileOpen === false ? "-translate-x-full" : "translate-x-0",
      collapsed && "md:w-0 md:overflow-hidden md:border-r-0"
    )}>
      {/* Header — company logo, same height as admin top bar */}
      <div className="flex h-[4.5rem] flex-shrink-0 items-center border-b border-black/10 px-4 dark:border-white/10">
        {onMobileClose ? (
          <div className="flex w-full items-center gap-2">
            <Link
              href="/admin"
              className="flex min-w-0 flex-1 items-center justify-center"
              onClick={onMobileClose}
            >
              <Image
                src="/bio-sculpture-black.png"
                alt="Bio Sculpture"
                width={7442}
                height={756}
                sizes="140px"
                className="h-4 w-auto max-w-full object-contain dark:invert"
                priority
              />
            </Link>
            <button
              type="button"
              onClick={onMobileClose}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-brand-champagne transition-colors hover:bg-brand-sweet-bianca/60 hover:text-brand-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-900 focus-visible:ring-offset-2 dark:text-brand-sweet-bianca/70 dark:hover:bg-white/10 dark:hover:text-white"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        ) : (
          <Link
            href="/admin"
            className={cn(
              "flex w-full items-center justify-center",
              collapsed && "md:hidden"
            )}
          >
            <Image
              src="/bio-sculpture-black.png"
              alt="Bio Sculpture"
              width={7442}
              height={756}
              sizes="140px"
              className="h-4 w-auto max-w-full object-contain dark:invert"
              priority
            />
          </Link>
        )}
      </div>

      {/* Navigation */}
      <nav className={cn("flex-1 overflow-y-auto px-3 py-5 [scrollbar-color:rgba(133,125,113,0.35)_transparent] [scrollbar-width:thin]", collapsed && "md:hidden")}>
        {navSections.map((section, sectionIdx) => (
          <div key={section.title} className={cn("mb-7", sectionIdx === 0 && "mt-1")}>
            {/* Section Header */}
            <div className="mb-2.5 px-3">
              <h3 className="text-[10px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-brand-sweet-bianca/55">
                {section.title}
              </h3>
            </div>

            {/* Section Items */}
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const hasChildren = item.children && item.children.length > 0;
                const isDropdownOpen = openDropdowns.has(item.title);
                const isActive = isItemActive(item);

                if (hasChildren) {
                  return (
                    <div key={item.title}>
                      <button
                        type="button"
                        onClick={() => toggleDropdown(item.title)}
                        className={cn(
                          "group flex min-h-10 w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-900 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#211f1c]",
                          isActive
                            ? "bg-brand-sweet-bianca/70 text-brand-black dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca"
                            : "text-[#514c45] hover:bg-[#f4f0eb] hover:text-brand-black dark:text-white/70 dark:hover:bg-white/[0.07] dark:hover:text-white"
                        )}
                        aria-expanded={isDropdownOpen}
                      >
                        <div className="flex items-center gap-3 flex-1">
                          <Icon className={cn(
                            "h-[18px] w-[18px] flex-shrink-0",
                            isActive ? "text-pink-900 dark:text-brand-sweet-bianca" : "text-brand-champagne group-hover:text-brand-black dark:text-white/45 dark:group-hover:text-white"
                          )} />
                          <span>{item.title}</span>
                        </div>
                        <ChevronDown className={cn(
                          "h-4 w-4 text-brand-champagne/80 transition-transform dark:text-white/35",
                          isDropdownOpen && "rotate-180"
                        )} />
                      </button>
                      {isDropdownOpen && (
                        <div className="ml-[1.3rem] mt-1.5 space-y-0.5 border-l border-brand-champagne/25 pl-2.5 dark:border-brand-sweet-bianca/15">
                          {item.children!.map((child) => {
                            const ChildIcon = child.icon;
                            // More precise matching for child items
                            let isChildActive = false;
                            if (child.href) {
                              // Exact match
                              if (pathname === child.href) {
                                isChildActive = true;
                              } else if (pathname?.startsWith(child.href + "/")) {
                                // Check if any sibling has a more specific path that matches
                                const otherSiblings = item.children!.filter((c) => c.href && c.href !== child.href);
                                const hasMoreSpecificMatch = otherSiblings.some((sibling) => {
                                  if (!sibling.href) return false;
                                  // Check if sibling's path is longer and matches the current pathname
                                  // This means the sibling is more specific (e.g., /admin/trainings/bookings vs /admin/trainings)
                                  if (sibling.href && child.href && sibling.href.length > child.href.length) {
                                    return pathname === sibling.href || pathname?.startsWith(sibling.href + "/");
                                  }
                                  return false;
                                });
                                // Only active if no sibling has a more specific match
                                isChildActive = !hasMoreSpecificMatch;
                              }
                            }
                            
                            return (
                              <Link
                                key={child.href}
                                href={child.href!}
                                onClick={() => {
                                  if (onMobileClose) onMobileClose();
                                }}
                                className={cn(
                                  "group flex min-h-9 items-center gap-2.5 rounded-md px-3 py-1.5 text-[13px] font-normal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-900 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#211f1c]",
                                  isChildActive
                                    ? "bg-brand-sweet-bianca/70 font-medium text-brand-black dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca"
                                    : "text-[#625c54] hover:bg-[#f4f0eb] hover:text-brand-black dark:text-white/60 dark:hover:bg-white/[0.07] dark:hover:text-white"
                                )}
                              >
                                <ChildIcon className={cn(
                                  "h-4 w-4 flex-shrink-0",
                                  isChildActive ? "text-pink-900 dark:text-brand-sweet-bianca" : "text-brand-champagne/70 group-hover:text-brand-black dark:text-white/35 dark:group-hover:text-white"
                                )} />
                                <span>{child.title}</span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                const isItemActiveState = pathname === item.href || (item.href !== "/admin" && pathname?.startsWith(item.href + "/"));

                return (
                  <Link
                    key={item.href || item.title}
                    href={item.href!}
                    onClick={() => {
                      if (onMobileClose) onMobileClose();
                    }}
                    target={item.external ? "_blank" : undefined}
                    rel={item.external ? "noopener noreferrer" : undefined}
                    className={cn(
                      "group flex min-h-10 items-center justify-between gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-900 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#211f1c]",
                      isItemActiveState
                        ? "bg-brand-sweet-bianca/70 text-brand-black dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca"
                        : "text-[#514c45] hover:bg-[#f4f0eb] hover:text-brand-black dark:text-white/70 dark:hover:bg-white/[0.07] dark:hover:text-white"
                    )}
                    aria-current={isItemActiveState ? "page" : undefined}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Icon className={cn(
                        "h-[18px] w-[18px] flex-shrink-0",
                        isItemActiveState ? "text-pink-900 dark:text-brand-sweet-bianca" : "text-brand-champagne group-hover:text-brand-black dark:text-white/45 dark:group-hover:text-white"
                      )} />
                      <span className="truncate">{item.title}</span>
                    </div>
                    {item.badgeKey ? (
                      <NavBadge count={badges[item.badgeKey]} />
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Actions */}
      <div className={cn("border-t border-black/10 p-3 dark:border-white/10", collapsed && "md:hidden")}>
        <button
          type="button"
          onClick={() => {
            if (window.confirm(t("sidebar.signOutConfirm"))) {
              void signOutToLogin();
            }
          }}
          className="flex min-h-10 w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-[#8f2f2f] transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2 dark:text-red-300 dark:hover:bg-red-950/25 dark:focus-visible:ring-offset-[#211f1c]"
        >
          <LogOut className="h-[18px] w-[18px]" />
          <span>{t("sidebar.logout")}</span>
        </button>
      </div>
    </div>
  );
}
