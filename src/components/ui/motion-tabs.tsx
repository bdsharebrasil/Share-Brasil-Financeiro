'use client';

import { cn } from '@/lib/utils';
import { AnimatePresence, motion } from 'motion/react';
import React, {
  ReactNode,
  createContext,
  isValidElement,
  useContext,
  useId,
  useMemo,
  useState,
} from 'react';

interface TabContextType {
  activeTab: string;
  setActiveTab: (value: string) => void;
  wobbly: boolean;
  hover: boolean;
  instanceId: string;
  prevIndex: number;
  setPrevIndex: (value: number) => void;
  tabsOrder: string[];
}

const TabContext = createContext<TabContextType | undefined>(undefined);

export const useTabs = () => {
  const context = useContext(TabContext);
  if (!context) {
    throw new Error('useTabs must be used within a TabsProvider');
  }
  return context;
};

interface TabsProviderProps {
  children: ReactNode;
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  wobbly?: boolean;
  hover?: boolean;
  className?: string;
}

function extrairOrdemAbas(children: ReactNode): string[] {
  const order: string[] = [];
  React.Children.forEach(children, (child) => {
    if (!isValidElement<{ value?: string; children?: ReactNode }>(child)) return;
    if (child.type === TabsContent && child.props.value) {
      order.push(child.props.value);
    } else if (child.props?.children) {
      order.push(...extrairOrdemAbas(child.props.children));
    }
  });
  return order;
}

export const TabsProvider = ({
  children,
  defaultValue = '',
  value,
  onValueChange,
  wobbly = true,
  hover = false,
  className,
}: TabsProviderProps) => {
  const [internalTab, setInternalTab] = useState(defaultValue);
  const [prevIndex, setPrevIndex] = useState(0);
  const instanceId = useId();

  const activeTab = value !== undefined ? value : internalTab;

  const setActiveTab = (nextValue: string) => {
    if (value === undefined) {
      setInternalTab(nextValue);
    }
    onValueChange?.(nextValue);
  };

  const tabsOrder = useMemo(() => extrairOrdemAbas(children), [children]);

  return (
    <TabContext.Provider
      value={{
        activeTab,
        setActiveTab,
        wobbly,
        hover,
        instanceId,
        setPrevIndex,
        prevIndex,
        tabsOrder,
      }}
    >
      <div className={className}>{children}</div>
    </TabContext.Provider>
  );
};

interface TabsBtnProps {
  children: ReactNode;
  className?: string;
  value: string;
}

export const TabsBtn = ({ children, className, value }: TabsBtnProps) => {
  const {
    activeTab,
    setPrevIndex,
    setActiveTab,
    instanceId,
    hover,
    wobbly,
    tabsOrder,
  } = useTabs();

  const isActive = activeTab === value;

  const handleClick = () => {
    if (isActive) return;
    const currentIndex = tabsOrder.indexOf(activeTab);
    if (currentIndex !== -1) {
      setPrevIndex(currentIndex);
    }
    setActiveTab(value);
  };

  return (
    <motion.button
      type="button"
      role="tab"
      aria-selected={isActive}
      className={cn(
        'relative shrink-0 cursor-pointer rounded-md px-3 py-2 text-xs font-medium transition-colors',
        isActive
          ? 'text-foreground'
          : 'text-muted-foreground hover:text-foreground',
        className,
      )}
      onFocus={() => {
        if (hover) handleClick();
      }}
      onMouseEnter={() => {
        if (hover) handleClick();
      }}
      onClick={handleClick}
    >
      <span className="relative z-10 flex items-center gap-2">{children}</span>

      {isActive && (
        <motion.div
          transition={{
            layout: {
              duration: wobbly ? 0.35 : 0.22,
              ease: 'easeInOut',
              delay: wobbly ? 0.04 : 0,
            },
          }}
          layoutId={instanceId}
          className="absolute inset-0 z-0 rounded-md border border-foreground/20 bg-foreground/[0.09] shadow-2xs dark:border-border/80 dark:bg-background/90"
        />
      )}

      {wobbly && isActive && (
        <motion.div
          transition={{
            layout: {
              duration: 0.42,
              ease: 'easeOut',
              delay: 0.14,
            },
          }}
          layoutId={`${instanceId}-wobble`}
          className="tab-shadow absolute inset-0 z-0 rounded-md border border-foreground/10 bg-foreground/[0.03] dark:border-border/40 dark:bg-background/50"
        />
      )}
    </motion.button>
  );
};

interface TabsContentProps {
  children: ReactNode;
  className?: string;
  value: string;
  yValue?: boolean;
}

export const TabsContent = ({
  children,
  className,
  value,
  yValue = false,
}: TabsContentProps) => {
  const { activeTab, tabsOrder, prevIndex } = useTabs();
  const isForward = tabsOrder.indexOf(activeTab) >= prevIndex;

  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {activeTab === value && (
        <motion.div
          key={value}
          role="tabpanel"
          initial={{ opacity: 0, y: yValue ? (isForward ? 10 : -10) : 0 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: yValue ? (isForward ? -16 : 16) : 0 }}
          transition={{
            duration: 0.25,
            ease: 'easeInOut',
          }}
          className={cn('relative rounded-md', className)}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
