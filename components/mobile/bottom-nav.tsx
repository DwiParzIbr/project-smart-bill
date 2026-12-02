"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  PlusCircle,
  ScanLine,
  History,
  User,
  Sun,
  Moon,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/providers/theme-provider";

export function BottomNav() {
  const pathname = usePathname();

  // Sembunyikan bottom navigation saat di halaman wizard create, result page, quick-split, atau admin portal
  if (
    pathname.startsWith("/create") ||
    pathname.startsWith("/quick-split") ||
    pathname.includes("/result") ||
    pathname.startsWith("/admin")
  ) {
    return null;
  }

  const navItems = [
    { href: "/", label: "Home", icon: Home },
    { href: "/create", label: "Buat Bill", icon: PlusCircle },
    { href: "/scan", label: "Scan", icon: ScanLine, isElevated: true },
    { href: "/history", label: "Riwayat", icon: History },
    { href: "/profile", label: "Saya", icon: User },
  ];

  return (
    <nav
      aria-label="Navigasi Bawah Utama"
      className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800 shadow-[0_-2px_10px_rgba(0,0,0,0.03)] sm:hidden"
      style={{
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      <div className="grid grid-cols-5 items-center h-14 max-w-md mx-auto px-1 relative">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;

          if (item.isElevated) {
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className="relative flex flex-col items-center justify-center h-full py-1 group min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-xl"
                aria-label="Scan Struk"
              >
                <div className="absolute -top-4.5 flex items-center justify-center">
                  <div
                    className={cn(
                      "w-[50px] h-[50px] rounded-full flex items-center justify-center text-white transition-transform duration-150 shadow-md active:scale-95 group-hover:scale-105 border-[3.5px] border-white dark:border-slate-900",
                      isActive
                        ? "bg-gradient-to-tr from-sky-600 to-cyan-500 shadow-sky-500/40 ring-2 ring-sky-400/40"
                        : "bg-gradient-to-tr from-sky-500 to-cyan-400 shadow-sky-500/30"
                    )}
                  >
                    <Icon className="w-6 h-6 stroke-[2.2]" aria-hidden="true" />
                  </div>
                </div>
                <div className="h-5" />
                <span
                  className={cn(
                    "text-[10px] mt-1 leading-none tracking-tight transition-colors",
                    isActive
                      ? "text-sky-600 dark:text-sky-400 font-bold"
                      : "text-slate-600 dark:text-slate-400 font-medium"
                  )}
                >
                  {item.label}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex flex-col items-center justify-center h-full py-1 transition-colors min-touch-target rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500",
                isActive
                  ? "text-sky-600 dark:text-sky-400 font-bold"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium"
              )}
            >
              <div className="relative flex items-center justify-center h-5">
                <Icon
                  aria-hidden="true"
                  className={cn(
                    "w-5 h-5 transition-transform duration-150",
                    isActive
                      ? "scale-110 text-sky-600 dark:text-sky-400 stroke-[2.3]"
                      : "stroke-[1.8]"
                  )}
                />
              </div>
              <span
                className={cn(
                  "text-[10px] mt-1 leading-none tracking-tight transition-colors",
                  isActive
                    ? "text-sky-600 dark:text-sky-400 font-bold"
                    : "text-slate-500 dark:text-slate-400"
                )}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function AppHeader() {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();

  if (pathname.startsWith("/admin")) {
    return null;
  }

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
        <Link
          href="/"
          className="flex items-center gap-2.5 group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          translate="no"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="Smart Bill Logo"
            width={36}
            height={36}
            className="w-9 h-9 rounded-xl shadow-xs transition-transform group-hover:scale-105 object-cover"
          />
          <div>
            <span className="font-extrabold text-slate-900 dark:text-white tracking-tight text-lg">
              Smart Bill
            </span>
          </div>
        </Link>

        {/* Mobile Quick Actions (Theme Toggle) */}
        <div className="flex sm:hidden items-center gap-1.5">
          <Link
            href="/quick-split"
            aria-label="Bagi Cepat"
            className="p-2 text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800/80 rounded-xl transition-colors min-touch-target flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <Zap className="w-4 h-4" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolvedTheme === "dark" ? "Aktifkan Mode Terang" : "Aktifkan Mode Gelap"}
            className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors min-touch-target flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            {resolvedTheme === "dark" ? (
              <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Desktop navigation */}
        <nav aria-label="Navigasi Utama" className="hidden sm:flex items-center gap-1">
          {[
            { href: "/", label: "Home", icon: null },
            { href: "/quick-split", label: "Bagi Cepat", icon: Zap },
            { href: "/create", label: "Buat Bill", icon: PlusCircle },
            { href: "/history", label: "Riwayat", icon: History },
            { href: "/profile", label: "Saya", icon: User },
          ].map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "px-3 py-2 text-sm rounded-xl font-medium transition-colors flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500",
                  isActive
                    ? "bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-bold"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                )}
              >
                {Icon && <Icon className="w-4 h-4" aria-hidden="true" />}
                {item.label}
              </Link>
            );
          })}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolvedTheme === "dark" ? "Aktifkan Mode Terang" : "Aktifkan Mode Gelap"}
            className="ml-1 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            {resolvedTheme === "dark" ? (
              <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <Link
            href="/scan"
            className="ml-1.5 inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 active:scale-95 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-sky-500"
          >
            <ScanLine className="w-4 h-4" aria-hidden="true" />
            Scan Struk
          </Link>
        </nav>
      </div>
    </header>
  );
}
