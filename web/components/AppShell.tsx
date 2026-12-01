"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Database,
  FileText,
  GitBranch,
  LayoutDashboard,
  Menu,
  PackageSearch,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { ShipIntelLogo } from "./Logo";

interface NavGroup {
  group: string;
  items: Array<{
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    group: "Workspace",
    items: [
      { href: "/", label: "Overview", icon: LayoutDashboard },
      { href: "/predict", label: "Predict Delivery", icon: Activity },
      { href: "/shipments", label: "Shipment Explorer", icon: PackageSearch },
      { href: "/analytics", label: "Analytics", icon: BarChart3 },
    ],
  },
  {
    group: "Intelligence",
    items: [
      { href: "/dataset", label: "Dataset Explorer", icon: Database },
      { href: "/pipeline", label: "Data Pipeline", icon: GitBranch },
      { href: "/models", label: "Model Performance", icon: SlidersHorizontal },
    ],
  },
  {
    group: "Resources",
    items: [
      { href: "/about", label: "About ShipIntel", icon: BookOpen },
      { href: "/docs", label: "Documentation", icon: FileText },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentItem =
    ALL_ITEMS.find((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
    ) ?? ALL_ITEMS[0];

  const renderNav = (isMobile = false) => (
    <nav className="flex-1 py-4 px-2.5 space-y-5 overflow-y-auto" aria-label="Primary Navigation">
      {NAV_GROUPS.map((group) => (
        <div key={group.group} className="space-y-1">
          {(!collapsed || isMobile) && (
            <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group.group}
            </div>
          )}
          {group.items.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={isMobile ? () => setMobileOpen(false) : undefined}
                title={collapsed && !isMobile ? item.label : undefined}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                  active
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col bg-[#0B1120] text-slate-100 border-r border-slate-800/80 transition-all duration-200 shrink-0 ${
          collapsed ? "w-18" : "w-60"
        }`}
      >
        <div className="h-15 flex items-center justify-between px-3.5 border-b border-slate-800/80">
          <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
            <ShipIntelLogo className="h-8 w-8 shrink-0" />
            {!collapsed && (
              <div className="leading-tight">
                <div className="font-semibold tracking-tight text-white text-sm">ShipIntel</div>
                <div className="text-[11px] text-slate-400">Predict. Analyze. Deliver.</div>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {renderNav(false)}

        {!collapsed && (
          <div className="p-3.5 border-t border-slate-800/80 text-[11px] text-slate-400 space-y-0.5">
            <div className="font-medium text-slate-300">Logistics Intelligence</div>
            <div>10,999 Historical Shipments</div>
            <div>INR Reference Localization</div>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] bg-[#0B1120] text-slate-100 flex flex-col h-full z-10">
            <div className="h-15 flex items-center justify-between px-4 border-b border-slate-800/80">
              <div className="flex items-center gap-2.5">
                <ShipIntelLogo className="h-8 w-8" />
                <div>
                  <div className="font-semibold text-white text-sm">ShipIntel</div>
                  <div className="text-[11px] text-slate-400">Predict. Analyze. Deliver.</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-md text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNav(true)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-15 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-semibold text-slate-900 tracking-tight">
                {currentItem.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
              INR (₹) · Static Benchmark
            </span>
            <Link
              href="/predict"
              className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
            >
              Assess Shipment
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
