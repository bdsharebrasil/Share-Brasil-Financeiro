"use client";

import * as React from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

export interface BadgeTabItem {
  value: string;
  label: string;
  badge?: number;
  content?: React.ReactNode;
  triggerClassName?: string;
}

interface BadgeTabsProps {
  items?: BadgeTabItem[];
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  className?: string;
}

export default function BadgeTabs({
  items = [
    { value: "messages", label: "Messages", badge: 5, content: "You have 5 new messages." },
    { value: "tasks", label: "Tasks", badge: 12, content: "12 tasks pending review." },
    { value: "alerts", label: "Alerts", badge: 3, content: "3 new system alerts." },
  ],
  defaultValue,
  value,
  onValueChange,
  className,
}: BadgeTabsProps) {
  const [internal, setInternal] = React.useState(defaultValue || items[0].value);
  const active = value ?? internal;

  const handleChange = (next: string) => {
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
  };

  return (
    <div className={cn("flex flex-col items-center justify-center w-full", className)}>
      <Tabs value={active} onValueChange={handleChange} className="w-full">
        {/* Tabs */}
        <TabsList className="relative flex items-center justify-start gap-px px-0 py-2 mx-[-1px] my-[2px] bg-background/30 rounded-[5px] overflow-hidden border">
          {items.map((item) => {
            const isActive = item.value === active;
            return (
              <TabsTrigger
                key={item.value}
                value={item.value}
                asChild
              >
                <motion.button
                  className={cn(
                    "relative flex-1 flex items-center justify-center px-0 py-2 rounded-lg text-sm font-medium transition-colors",
                    isActive
                      ? "md:ml-[10px] md:mr-[99px] leading-[18px] tracking-[0.5px] font-normal text-left rounded-[7px] overflow-hidden shadow-[inset_0_0_0_1px_rgba(22,131,123,0.808)] bg-[rgba(7,48,44,0.18)] text-white"
                      : "md:ml-[-11px] md:mr-[53px] text-foreground/80",
                    item.triggerClassName
                  )}
                  whileHover={{ scale: 1.05 }}
                >
                  {/* Active background pill */}
                  {isActive && (
                    <motion.div
                      layoutId="active-pill"
                      className="absolute inset-0 mx-[-1px] px-[7px] bg-primary/10 rounded-lg z-0"
                      initial={false}
                      transition={{ type: "spring", stiffness: 300, damping: 25 }}
                    />
                  )}

                  <span className="relative z-10">{item.label}</span>

                  {/* Badge */}
                  <AnimatePresence mode="popLayout">
                    {(item.badge ?? 0) > 0 && (
                      <motion.span
                        key={item.badge}
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                        className="ml-2 mb-[-4px] py-[11px] relative z-10 inline-flex items-center justify-center min-w-[20px] h-5 px-2 rounded-[20px] overflow-hidden bg-[rgba(214,139,31,0.9)] text-[#241700] dark:text-white text-xs font-bold"
                      >
                        {item.badge}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              </TabsTrigger>
            );
          })}
        </TabsList>

        {/* Tab Content */}
        <div className="mt-px w-full">
          {items.map((item) => (
            <TabsContent key={item.value} value={item.value} className="px-1">
              <div className="py-4 px-[9px] bg-card rounded-lg">{item.content}</div>
            </TabsContent>
          ))}
        </div>
      </Tabs>
    </div>
  );
}
