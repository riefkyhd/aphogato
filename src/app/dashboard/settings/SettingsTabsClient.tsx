"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export type SettingsTab = "connections" | "studio" | "data";

const TABS: Array<{ value: SettingsTab; label: string }> = [
  { value: "connections", label: "Connections & Storage" },
  { value: "studio", label: "Studio & Security" },
  { value: "data", label: "Data & Domain" },
];

export function SettingsTabsClient({
  connectionsNode,
  studioNode,
  dataNode,
}: {
  connectionsNode: React.ReactNode;
  studioNode: React.ReactNode;
  dataNode: React.ReactNode;
}) {
  const [activeTab, setActiveTab] = useState<SettingsTab>("connections");

  return (
    <div>
      <div
        role="tablist"
        aria-label="Settings categories"
        className="mb-6 sm:mb-8 -mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-5 border-b border-border overflow-x-auto no-scrollbar"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.value)}
              className={cn(
                "inline-flex items-center min-h-[44px] py-2.5 text-[11px] uppercase tracking-label whitespace-nowrap border-b-2 -mb-px transition-all active:scale-[0.98] shrink-0",
                active
                  ? "border-text-primary text-text-primary font-medium"
                  : "border-transparent text-text-muted hover:text-text-primary"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-6">
        {activeTab === "connections" && connectionsNode}
        {activeTab === "studio" && studioNode}
        {activeTab === "data" && dataNode}
      </div>
    </div>
  );
}
