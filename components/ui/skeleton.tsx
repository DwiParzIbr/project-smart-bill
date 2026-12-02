"use client";

import React from "react";
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-800/80",
        className
      )}
    />
  );
}

export function BillCardSkeleton() {
  return (
    <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl flex items-center justify-between gap-3">
      <div className="space-y-2 flex-1">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-5 w-24 mt-1" />
      </div>
      <Skeleton className="h-6 w-16 rounded-full" />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-2.5" aria-busy="true" aria-label="Memuat daftar tagihan">
      <BillCardSkeleton />
      <BillCardSkeleton />
      <BillCardSkeleton />
    </div>
  );
}

export function ResultPageSkeleton() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-28 pt-4" aria-busy="true" aria-label="Memuat hasil tagihan">
      <main className="max-w-xl mx-auto px-4 space-y-5">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-44 w-full rounded-3xl" />
        <div className="grid grid-cols-2 gap-2.5">
          <Skeleton className="h-12 rounded-2xl" />
          <Skeleton className="h-12 rounded-2xl" />
        </div>
        <Skeleton className="h-36 w-full rounded-3xl" />
        <BillCardSkeleton />
        <BillCardSkeleton />
      </main>
    </div>
  );
}
