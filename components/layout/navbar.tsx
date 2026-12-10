"use client";

import Link from "next/link";
import Image from "next/image";
import { useSession } from "next-auth/react";
import { signOutToLogin } from "@/lib/auth-client";
import { ShoppingBag, UserRound, Menu, X, Search, Facebook, Instagram, Twitter, Youtube } from "lucide-react";
import { useCart } from "@/contexts/cart-context";
import { useState, useRef, useEffect } from "react";
import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { DesktopCategoryNav } from "./desktop-category-nav";
import { MobileMenuNav } from "./mobile-menu-nav";
import { SearchDrawer } from "./search-drawer";
import { NotificationDropdown } from "./notification-dropdown";
import {
  HeaderLanguageToggle,
  HeaderNavIconButton,
  HeaderNavIconLink,
  headerNavBadgeClass,
  headerNavIconClass,
} from "./header-nav-actions";
import { useLanguage } from "@/contexts/language-context";
import { PromoBanner } from "@/components/layout/promo-banner";
import { HeaderLearnMenu } from "@/components/layout/header-learn-menu";
import { ClientAccountMenu } from "@/components/client/client-account-menu";
import { NailTryOnBrowseHost } from "@/components/nail-tryon/nail-tryon-browse-host";
import { setAppScrollLocked } from "@/lib/mobile-scroll-root";
import { cn } from "@/lib/utils";

const MOBILE_MENU_SOCIAL_LINKS = [
  { href: "https://www.facebook.com/BioSculpturePortugal/", label: "Facebook", Icon: Facebook },
  { href: "https://www.instagram.com/biosculpture.pt/", label: "Instagram", Icon: Instagram },
  { href: "https://twitter.com/biosculpture", label: "Twitter", Icon: Twitter },
  { href: "https://www.youtube.com/@BioSculpturePortugal", label: "YouTube", Icon: Youtube },
] as const;

type NavbarProps = {
  /** Salons map: header hidden until the user hovers the top edge */
  revealOnHover?: boolean;
};

export function Navbar({ revealOnHover = false }: NavbarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { itemCount, refreshCart } = useCart();
  const { language, setLanguage, t } = useLanguage();
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [searchDrawerOpen, setSearchDrawerOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileMenuVisible, setMobileMenuVisible] = useState(false);
  const [shouldRenderMobileMenu, setShouldRenderMobileMenu] = useState(false);
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
  const [learnMenuOpen, setLearnMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [headerRevealed, setHeaderRevealed] = useState(false);
  const [mounted, setMounted] = useState(false);
  const navbarRef = useRef<HTMLElement>(null);
  const headerWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Mobile menu enter/exit animation (same pattern as cart drawer)
  useEffect(() => {
    if (mobileMenuOpen) {
      setShouldRenderMobileMenu(true);
      const fadeInTimer = window.setTimeout(() => setMobileMenuVisible(true), 10);
      return () => window.clearTimeout(fadeInTimer);
    }

    setMobileMenuVisible(false);
    const fadeOutTimer = window.setTimeout(() => setShouldRenderMobileMenu(false), 300);
    return () => window.clearTimeout(fadeOutTimer);
  }, [mobileMenuOpen]);

  // Lock page scroll when mobile menu is open
  useEffect(() => {
    if (mobileMenuOpen) {
      setAppScrollLocked(true);
    } else {
      setAppScrollLocked(false);
    }
    return () => setAppScrollLocked(false);
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const desktopQuery = window.matchMedia("(min-width: 1024px)");
    const handleChange = () => {
      if (desktopQuery.matches) setMobileMenuOpen(false);
    };
    handleChange();
    desktopQuery.addEventListener("change", handleChange);
    return () => desktopQuery.removeEventListener("change", handleChange);
  }, [mobileMenuOpen]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [mobileMenuOpen]);

  const headerPinnedOpen =
    mobileMenuOpen ||
    desktopMenuOpen ||
    learnMenuOpen ||
    cartDrawerOpen ||
    searchDrawerOpen ||
    accountMenuOpen ||
    notificationsOpen;
  const isHeaderVisible = !revealOnHover || headerRevealed || headerPinnedOpen;
  const headerElevated =
    desktopMenuOpen ||
    learnMenuOpen ||
    accountMenuOpen ||
    notificationsOpen ||
    mobileMenuOpen ||
    cartDrawerOpen;

  const closeMobileMenu = () => setMobileMenuOpen(false);

  const closeCartDrawer = () => setCartDrawerOpen(false);

  const openSearchDrawer = () => {
    setMobileMenuOpen(false);
    setCartDrawerOpen(false);
    setSearchDrawerOpen(true);
  };

  const openCartDrawer = () => {
    setMobileMenuOpen(false);
    setSearchDrawerOpen(false);
    setCartDrawerOpen(true);
  };

  const toggleCartDrawer = () => {
    setMobileMenuOpen(false);
    setSearchDrawerOpen(false);
    setCartDrawerOpen((open) => !open);
  };

  const toggleMobileMenu = () => {
    setMobileMenuOpen((open) => {
      const next = !open;
      if (next) {
        setCartDrawerOpen(false);
        setSearchDrawerOpen(false);
      }
      return next;
    });
  };

  // Keep --site-header-height synced (promo, menus, route changes after client nav).
  useEffect(() => {
    const updateNavbarHeight = () => {
      if (headerWrapperRef.current) {
        // Prefer painted box height so sticky offsets match the fixed header edge.
        const height = Math.round(headerWrapperRef.current.getBoundingClientRect().height);
        if (revealOnHover && !isHeaderVisible) {
          document.documentElement.style.setProperty("--site-header-height", "0px");
        } else {
          document.documentElement.style.setProperty("--site-header-height", `${height}px`);
        }
      }
    };

    updateNavbarHeight();
    // Remeasure after paint — soft nav from home can leave a stale height for one frame.
    const raf = window.requestAnimationFrame(updateNavbarHeight);
    const t0 = window.setTimeout(updateNavbarHeight, 0);
    const t1 = window.setTimeout(updateNavbarHeight, 100);

    window.addEventListener("resize", updateNavbarHeight);
    window.addEventListener("load", updateNavbarHeight);

    const headerEl = headerWrapperRef.current;
    const observer = headerEl ? new ResizeObserver(() => updateNavbarHeight()) : null;
    if (headerEl && observer) {
      observer.observe(headerEl);
    }

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t0);
      window.clearTimeout(t1);
      window.removeEventListener("resize", updateNavbarHeight);
      window.removeEventListener("load", updateNavbarHeight);
      observer?.disconnect();
    };
  }, [pathname, mobileMenuOpen, cartDrawerOpen, revealOnHover, isHeaderVisible]);

  useEffect(() => {
    if (!revealOnHover) {
      setHeaderRevealed(false);
    }
  }, [revealOnHover]);

  // Listen for custom event to open cart drawer
  useEffect(() => {
    const handleOpenCartDrawer = () => {
      void refreshCart();
      setMobileMenuOpen(false);
      setCartDrawerOpen(true);
    };

    window.addEventListener("openCartDrawer", handleOpenCartDrawer as EventListener);
    return () => {
      window.removeEventListener("openCartDrawer", handleOpenCartDrawer as EventListener);
    };
  }, [refreshCart]);

  return (
    <>
    {revealOnHover && (
      <div
        className={cn(
          "fixed inset-x-0 top-0 z-[1010] h-4 pointer-events-auto",
          !isHeaderVisible && "bg-gradient-to-b from-black/10 to-transparent"
        )}
        onMouseEnter={() => setHeaderRevealed(true)}
        onFocus={() => setHeaderRevealed(true)}
        onTouchStart={() => setHeaderRevealed(true)}
        aria-hidden
      />
    )}
    <div
      ref={headerWrapperRef}
      data-site-header
      className={cn(
        "fixed inset-x-0 top-0 transition-transform duration-300 ease-out will-change-transform",
        headerElevated ? (mobileMenuOpen ? "z-[1400]" : "z-[1200]") : "z-[100]",
        revealOnHover && !headerElevated && "z-[1000]",
        revealOnHover && !isHeaderVisible && "-translate-y-full pointer-events-none"
      )}
      onMouseEnter={() => revealOnHover && setHeaderRevealed(true)}
      onMouseLeave={() => {
        if (revealOnHover && !headerPinnedOpen) {
          setHeaderRevealed(false);
        }
      }}
      onFocusCapture={() => revealOnHover && setHeaderRevealed(true)}
    >
      <PromoBanner />

      <nav 
        ref={navbarRef}
        className="relative border-b border-black/10 bg-brand-white"
      >
      <div className="font-header w-full relative overflow-visible">
        {/* Main navigation row */}
        <div className="relative px-4 sm:px-6 md:px-6 lg:px-12 xl:px-16 py-3 md:py-4">
          <div className="flex items-center justify-between">
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
              <HeaderNavIconButton
                onClick={toggleMobileMenu}
                className="lg:hidden"
                aria-label={mobileMenuOpen ? t("nav.menu.closeMenu") : t("nav.menu.toggleMenu")}
                aria-expanded={mobileMenuOpen}
                data-mobile-menu-button
              >
                {mobileMenuOpen ? (
                  <X className={headerNavIconClass} aria-hidden />
                ) : (
                  <Menu className={headerNavIconClass} aria-hidden />
                )}
              </HeaderNavIconButton>

              <div className="flex items-center gap-2 md:hidden">
                <HeaderNavIconButton
                  onClick={openSearchDrawer}
                  aria-label={t("nav.menu.searchProducts")}
                >
                  <Search className={headerNavIconClass} aria-hidden />
                </HeaderNavIconButton>
              </div>

              {/* Desktop only — on tablet this crowded the centered logo with the hamburger */}
              <Link
                href="/colours"
                className="hidden lg:inline-flex items-center rounded-full border border-brand-black px-4 py-1.5 text-[11px] uppercase tracking-[0.14em] text-brand-black transition-colors hover:bg-brand-black hover:text-brand-white"
              >
                {t("header.buildersCta")}
              </Link>
            </div>

            <Link
              href="/"
              className="absolute left-1/2 z-50 flex -translate-x-1/2 items-center"
            >
              <Image
                src="/bio-sculpture-black.png"
                alt="Bio Sculpture"
                width={7442}
                height={756}
                sizes="(max-width: 640px) 145px, (max-width: 1023px) 150px, 190px"
                className="h-auto w-[145px] object-contain sm:w-[150px] lg:w-[190px]"
                priority
              />
            </Link>

            <div className="flex flex-1 items-center justify-end gap-1.5 overflow-visible sm:gap-2 lg:gap-3">
              <HeaderLearnMenu className="hidden lg:flex" onOpenChange={setLearnMenuOpen} />

            {/* Search — tablet/desktop (phone keeps search next to hamburger) */}
            <HeaderNavIconButton
              className="hidden md:flex"
              onClick={openSearchDrawer}
              aria-label={t("nav.menu.searchProducts")}
            >
              <Search className={headerNavIconClass} aria-hidden />
            </HeaderNavIconButton>

            {/* Notifications — desktop/tablet only; mobile uses client menu badge */}
            {session && (
              <div className="hidden lg:block">
                <NotificationDropdown onOpenChange={setNotificationsOpen} />
              </div>
            )}

            {session ? (
              <>
                {session.user.role === "ADMIN" ? (
                  <Link
                    href="/admin"
                    onClick={() => {
                      closeMobileMenu();
                      closeCartDrawer();
                    }}
                    className="flex size-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-full border border-brand-champagne/45 bg-brand-sweet-bianca/40 text-sm font-semibold text-brand-champagne-dark transition-all hover:border-brand-champagne hover:bg-brand-sweet-bianca/70"
                    title="Admin Panel"
                  >
                    {session?.user?.image ? (
                      <img
                        src={session.user.image}
                        alt="Profile"
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          target.style.display = "none";
                          const parent = target.parentElement;
                          if (parent) {
                            parent.innerHTML = session?.user?.email?.charAt(0).toUpperCase() || "U";
                          }
                        }}
                      />
                    ) : (
                      session?.user?.email?.charAt(0).toUpperCase() || "U"
                    )}
                  </Link>
                ) : (
                  <ClientAccountMenu
                    onOpenChange={(open) => {
                      setAccountMenuOpen(open);
                      if (open) {
                        setMobileMenuOpen(false);
                        setCartDrawerOpen(false);
                      }
                    }}
                  />
                )}
              </>
            ) : (
              <HeaderNavIconLink
                href="/login"
                title={t("nav.signIn")}
                aria-label={t("nav.signIn")}
                onClick={() => {
                  closeMobileMenu();
                  closeCartDrawer();
                }}
              >
                <UserRound className={headerNavIconClass} aria-hidden />
              </HeaderNavIconLink>
            )}

            <HeaderLanguageToggle
              className="hidden lg:flex"
              language={language}
              onToggle={() => setLanguage(language === "en" ? "pt" : "en")}
              ariaLabel={language === "en" ? t("header.switchToPortuguese") : t("header.switchToEnglish")}
              title={t("header.currentLanguage", {
                language: language === "en" ? t("header.english") : t("header.portuguese"),
              })}
            />

            <HeaderNavIconButton
              onClick={toggleCartDrawer}
              aria-label={
                itemCount > 0
                  ? t("nav.menu.cartWithCount", { count: String(itemCount) })
                  : t("nav.menu.openCart")
              }
            >
              <ShoppingBag className={headerNavIconClass} aria-hidden />
              {itemCount > 0 && (
                <span className={headerNavBadgeClass}>
                  {itemCount > 99 ? "99+" : itemCount}
                </span>
              )}
            </HeaderNavIconButton>
            </div>
          </div>
        </div>

        <DesktopCategoryNav onOpenChange={setDesktopMenuOpen} />
      </div>
    </nav>
    </div>
    <CartDrawer isOpen={cartDrawerOpen} onClose={() => setCartDrawerOpen(false)} />
    <SearchDrawer isOpen={searchDrawerOpen} onClose={() => setSearchDrawerOpen(false)} />

    {mounted &&
      shouldRenderMobileMenu &&
      createPortal(
        <div
          className="pointer-events-none fixed inset-0 z-[1300] lg:hidden"
          aria-hidden={!mobileMenuVisible}
        >
          <div
            className={cn(
              "absolute inset-x-0 bottom-0 bg-black/40 transition-opacity duration-300",
              mobileMenuVisible ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
            )}
            style={{ top: "var(--site-header-height, 113px)" }}
            onClick={closeMobileMenu}
            aria-hidden="true"
          />

          <div
            className={cn(
              "absolute inset-x-0 bottom-0 flex max-w-full transform transition-transform duration-300 ease-out",
              mobileMenuVisible ? "pointer-events-auto" : "pointer-events-none",
              mobileMenuOpen && mobileMenuVisible ? "translate-x-0" : "-translate-x-full"
            )}
            style={{
              top: "var(--site-header-height, 113px)",
              height: "calc(100dvh - var(--site-header-height, 113px))",
            }}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={t("nav.shop")}
            data-mobile-menu-content
          >
            <div className="flex h-full w-full flex-col bg-brand-white shadow-[2px_0_16px_rgba(0,0,0,0.06)]">
          <MobileMenuNav onNavigate={closeMobileMenu} onSearch={openSearchDrawer} />

          <div className="shrink-0 border-t border-black/10 bg-brand-white px-4 py-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {session ? (
                  <Link
                    href={session.user.role === "ADMIN" ? "/admin" : "/dashboard/orders"}
                    onClick={closeMobileMenu}
                    className="font-header inline-flex min-h-10 items-center gap-2 rounded-full border border-black/10 px-3 text-sm text-brand-black transition-colors hover:border-brand-champagne/45 hover:text-brand-champagne-dark"
                  >
                    <UserRound className="size-4" aria-hidden />
                    {t("footer.myAccount")}
                  </Link>
                ) : (
                  <Link
                    href="/login"
                    onClick={closeMobileMenu}
                    className="font-header inline-flex min-h-10 items-center gap-2 rounded-full border border-black/10 px-3 text-sm text-brand-black transition-colors hover:border-brand-champagne/45 hover:text-brand-champagne-dark"
                  >
                    <UserRound className="size-4" aria-hidden />
                    {t("nav.signIn")}
                  </Link>
                )}

                <HeaderLanguageToggle
                  language={language}
                  onToggle={() => setLanguage(language === "en" ? "pt" : "en")}
                  ariaLabel={
                    language === "en" ? t("header.switchToPortuguese") : t("header.switchToEnglish")
                  }
                  title={t("header.currentLanguage", {
                    language: language === "en" ? t("header.english") : t("header.portuguese"),
                  })}
                />
              </div>

              <div className="flex items-center gap-2">
                {MOBILE_MENU_SOCIAL_LINKS.map(({ href, label, Icon }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex size-9 items-center justify-center rounded-full border border-black/10 bg-black/[0.03] text-brand-black transition-colors hover:border-black/20 hover:bg-black/[0.06]"
                    aria-label={label}
                  >
                    <Icon className="size-4" aria-hidden />
                  </a>
                ))}
              </div>
            </div>

            {session && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(t("nav.signOut"))) {
                    void signOutToLogin();
                    closeMobileMenu();
                  }
                }}
                className="font-header mt-3 w-full text-left text-xs text-brand-black/55 underline-offset-2 transition-colors hover:text-brand-champagne-dark hover:underline"
              >
                {t("nav.signOut")}
              </button>
            )}
          </div>
            </div>
          </div>
        </div>,
        document.body
      )}

    <NailTryOnBrowseHost />

    <div
      data-site-header-spacer
      className={cn(
        "shrink-0",
        revealOnHover ? "h-0" : "h-[var(--site-header-height,113px)]"
      )}
      aria-hidden
    />
    </>
  );
}

