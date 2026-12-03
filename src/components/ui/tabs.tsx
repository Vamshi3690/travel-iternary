"use client";

import { createContext, useContext, type HTMLAttributes, type KeyboardEvent, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type TabsContextValue = { value: string; onValueChange: (value: string) => void };
const TabsContext = createContext<TabsContextValue | null>(null);

export function Tabs({ value, onValueChange, className, ...props }: HTMLAttributes<HTMLDivElement> & TabsContextValue) {
  return <TabsContext.Provider value={{ value, onValueChange }}><div data-slot="tabs" className={cn("ui-tabs", className)} {...props} /></TabsContext.Provider>;
}

export function TabsList({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div role="tablist" data-slot="tabs-list" className={cn("ui-tabs-list", className)} {...props} />;
}

type TabsTriggerProps = ButtonHTMLAttributes<HTMLButtonElement> & { value: string };

export function TabsTrigger({ value, className, onKeyDown, onClick, ...props }: TabsTriggerProps) {
  const context = useContext(TabsContext);
  if (!context) throw new Error("TabsTrigger must be rendered inside Tabs.");
  const selected = context.value === value;

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    onKeyDown?.(event);
    if (event.defaultPrevented || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const list = event.currentTarget.closest('[role="tablist"]');
    const tabs = Array.from(list?.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)') ?? []);
    const index = tabs.indexOf(event.currentTarget);
    const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
    const next = tabs[nextIndex];
    if (next) {
      next.focus();
      next.click();
    }
  }

  return <button type="button" role="tab" id={`trip-day-tab-${value}`} aria-controls="trip-day-panel" aria-selected={selected} tabIndex={selected ? 0 : -1} data-state={selected ? "active" : "inactive"} data-value={value} data-slot="tabs-trigger" className={cn("ui-tab-trigger", selected && "active", className)} onClick={(event) => { context.onValueChange(value); onClick?.(event); }} onKeyDown={handleKeyDown} {...props} />;
}
