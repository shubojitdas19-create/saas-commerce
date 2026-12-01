"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Settings,
  Building2,
  ExternalLink,
  Store,
  LogOut,
  Leaf,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function SellerSidebar({
  storeSlug,
  storeName,
  sellerName,
  sellerSlug,
}: {
  storeSlug: string;
  storeName: string;
  sellerName: string;
  sellerSlug: string;
}) {
  const pathname = usePathname();

  const navItems = [
    { name: "Overview", href: `/${storeSlug}/seller/dashboard`, icon: LayoutDashboard },
    { name: "My Products", href: `/${storeSlug}/seller/dashboard/products`, icon: Package },
    { name: "My Orders", href: `/${storeSlug}/seller/dashboard/orders`, icon: ShoppingCart },
    { name: "Profile & Payouts", href: `/${storeSlug}/seller/dashboard/profile`, icon: Settings },
  ];

  return (
    <>
      {/* 
        ========================================================================
        MOBILE TOP APP BAR (Visible on < lg screens)
        ========================================================================
      */}
      <header className="fixed top-0 left-0 right-0 z-30 flex h-14 items-center justify-between border-b border-zinc-200/90 bg-white/95 px-4 backdrop-blur-xl lg:hidden shadow-2xs">
        <Link href={`/${storeSlug}/seller/dashboard`} className="flex items-center gap-2.5 min-w-0">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-purple-600 text-white font-bold text-xs shadow-xs">
            {sellerName.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-semibold tracking-tight text-zinc-950">
                {sellerName}
              </p>
              <span className="text-[10px] font-semibold text-purple-700 bg-purple-50 px-1.5 py-0.2 rounded border border-purple-200 shrink-0">
                Partner
              </span>
            </div>
            <p className="truncate text-[10.5px] text-zinc-400">
              {storeName} Collective
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={`/${storeSlug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 shadow-2xs hover:bg-zinc-50 active:scale-95 transition-all"
            title="View Storefront"
          >
            <Store className="size-3.5 text-zinc-500" />
            <span className="hidden sm:inline">Store</span>
          </a>
        </div>
      </header>

      {/* 
        ========================================================================
        DESKTOP LEFT SIDEBAR
        ========================================================================
      */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex lg:w-[250px] lg:flex-col border-r border-zinc-200/80 bg-white shadow-2xs">
        {/* Header / Brand */}
        <div className="flex h-16 items-center justify-between border-b border-zinc-100 px-4">
          <Link href={`/${storeSlug}/seller/dashboard`} className="flex items-center gap-2.5 min-w-0">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-purple-600 text-white font-bold text-xs shadow-xs">
              {sellerName.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight text-zinc-950">
                {sellerName}
              </p>
              <p className="truncate text-[10.5px] font-medium text-zinc-400">
                {storeName} · Partner
              </p>
            </div>
          </Link>
          <Badge className="bg-purple-50 text-purple-700 border-purple-200 text-[10px] font-semibold shrink-0">
            Vendor
          </Badge>
        </div>

        {/* Navigation Items */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <span className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
            Vendor Workspace
          </span>
          {navItems.map((item) => {
            const isActive =
              item.href === `/${storeSlug}/seller/dashboard`
                ? pathname === item.href
                : pathname.startsWith(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13.5px] font-medium transition-all ${
                  isActive
                    ? "bg-purple-50/80 font-semibold text-purple-700 shadow-2xs"
                    : "text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-950"
                }`}
              >
                <Icon
                  className={`size-4 shrink-0 transition-transform group-hover:scale-105 ${
                    isActive ? "text-purple-600" : "text-zinc-400 group-hover:text-zinc-700"
                  }`}
                />
                <span className="truncate">{item.name}</span>
              </Link>
            );
          })}
        </div>

        {/* Footer */}
        <div className="border-t border-zinc-100 p-3">
          <a
            href={`/${storeSlug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950 transition-colors"
          >
            <span className="flex items-center gap-2">
              <Store className="size-3.5 text-zinc-400" /> View Storefront
            </span>
            <ExternalLink className="size-3 text-zinc-400" />
          </a>
        </div>
      </aside>

      {/* 
        ========================================================================
        MOBILE BOTTOM NAVIGATION BAR
        ========================================================================
      */}
      <nav
        aria-label="Vendor Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 flex h-16 items-center justify-around border-t border-zinc-200/90 bg-white/95 px-2 backdrop-blur-xl lg:hidden shadow-[0_-4px_12px_rgba(0,0,0,0.04)]"
      >
        {navItems.map((item) => {
          const isActive =
            item.href === `/${storeSlug}/seller/dashboard`
              ? pathname === item.href
              : pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 py-1.5 px-3 rounded-xl text-center transition-all min-w-[64px] ${
                isActive
                  ? "text-purple-700 font-semibold bg-purple-50/60"
                  : "text-zinc-500 hover:text-zinc-900 active:scale-95"
              }`}
            >
              <Icon className={`size-4.5 ${isActive ? "text-purple-600" : "text-zinc-500"}`} />
              <span className="text-[10px] leading-tight font-medium">{item.name}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
