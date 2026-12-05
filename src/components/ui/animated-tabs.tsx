import { createContext, useContext, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

type TabsContextValue = {
  activeTab: string;
  setActiveTab: (value: string) => void;
  defaultValue: string;
};

const TabsContext = createContext<TabsContextValue | undefined>(undefined);

function useTabs() {
  const context = useContext(TabsContext);
  if (!context) {
    throw new Error("useTabs must be used within a TabsProvider");
  }
  return context;
}

export function TabsProvider({
  children,
  defaultValue,
  value,
  onValueChange,
}: {
  children: ReactNode;
  defaultValue: string;
  value?: string;
  onValueChange?: (value: string) => void;
}) {
  const [valorInterno, setValorInterno] = useState(defaultValue);
  const activeTab = value ?? valorInterno;

  function setActiveTab(novo: string) {
    setValorInterno(novo);
    onValueChange?.(novo);
  }

  return (
    <TabsContext.Provider value={{ activeTab, setActiveTab, defaultValue }}>
      {children}
    </TabsContext.Provider>
  );
}

export function TabsBtn({
  children,
  className,
  value,
}: {
  children: ReactNode;
  className?: string;
  value: string;
}) {
  const { activeTab, setActiveTab, defaultValue } = useTabs();
  const ativo = activeTab === value;

  return (
    <motion.button
      type="button"
      data-active={ativo}
      className={cn("relative cursor-pointer rounded-md", className)}
      onClick={() => setActiveTab(value)}
    >
      <span className="relative z-[2]">{children}</span>

      {ativo && (
        <>
          <motion.div
            transition={{ layout: { duration: 0.2, ease: "easeInOut", delay: 0.2 } }}
            layoutId={defaultValue}
            className="absolute inset-0 z-[1] rounded-md bg-card"
          />
          <motion.div
            transition={{ layout: { duration: 0.4, ease: "easeInOut", delay: 0.04 } }}
            layoutId={defaultValue}
            className="absolute inset-0 z-[1] rounded-md border border-[rgba(47,92,148,1)] bg-card shadow-sm"
          />
          <motion.div
            transition={{ layout: { duration: 0.4, ease: "easeOut", delay: 0.2 } }}
            layoutId={`${defaultValue}b`}
            className="absolute inset-0 z-[1] rounded-md border border-[rgba(47,92,148,1)] bg-card shadow-sm"
          />
        </>
      )}
    </motion.button>
  );
}
