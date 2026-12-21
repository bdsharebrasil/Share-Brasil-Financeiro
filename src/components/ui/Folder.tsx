import { motion } from "motion/react";
import { cn } from "@/lib/utils";

type FolderColor = "blue" | "orange";
type FolderSize = "xs" | "sm" | "md" | "lg";

type FolderProps = {
  color?: FolderColor;
  size?: FolderSize;
  label?: string;
  className?: string;
};

const sizeMap: Record<FolderSize, {
  container: string;
  tabLeft: string;
  tabRight: string;
  tabBridge: string;
  flapBody: string;
  papers: string;
  paperOffset: string;
  paperHeight: string;
  paperContent: string;
  label: string;
  hoverY: number;
  hoverBackY: number;
}> = {
  xs: {
    container: "size-20 rounded-[20px]",
    tabLeft: "h-2.5 w-7 rounded-tl-md",
    tabRight: "h-2.5 w-1.5 rounded-tr-[20px]",
    tabBridge: "size-1.5",
    flapBody: "h-7",
    papers: "inset-x-4 top-1.5",
    paperOffset: "top-1",
    paperHeight: "h-[52px]",
    paperContent: "space-y-0.5 px-2 pt-2",
    label: "bottom-1.5 left-1.5 px-1 py-[2px] text-[8px]",
    hoverY: -2,
    hoverBackY: -3,
  },
  sm: {
    container: "size-24 rounded-[24px]",
    tabLeft: "h-3 w-9 rounded-tl-lg",
    tabRight: "h-3 w-2 rounded-tr-[24px]",
    tabBridge: "size-2",
    flapBody: "h-9",
    papers: "inset-x-5 top-2",
    paperOffset: "top-1",
    paperHeight: "h-16",
    paperContent: "space-y-1 px-2.5 pt-2.5",
    label: "bottom-2 left-2 px-1.5 py-0.5 text-[9px]",
    hoverY: -3,
    hoverBackY: -4,
  },
  md: {
    container: "size-32 rounded-[32px]",
    tabLeft: "h-4 w-12 rounded-tl-lg",
    tabRight: "h-4 w-2.5 rounded-tr-[32px]",
    tabBridge: "size-2.5",
    flapBody: "h-12",
    papers: "inset-x-6 top-3",
    paperOffset: "top-1.5",
    paperHeight: "h-24",
    paperContent: "space-y-1 px-3 pt-3",
    label: "bottom-3 left-3 px-1.5 py-0.5 text-[10px]",
    hoverY: -3,
    hoverBackY: -5,
  },
  lg: {
    container: "size-40 rounded-[40px]",
    tabLeft: "h-[22px] w-16 rounded-tl-xl",
    tabRight: "h-[22px] w-3 rounded-tr-[40px]",
    tabBridge: "size-3",
    flapBody: "h-16",
    papers: "inset-x-8 top-4",
    paperOffset: "top-2",
    paperHeight: "h-[120px]",
    paperContent: "space-y-1.5 px-4 pt-4",
    label: "bottom-4 left-4 px-2 py-1 text-xs",
    hoverY: -4,
    hoverBackY: -6,
  },
};

const colorMap: Record<FolderColor, {
  folder: string;
  flap: string;
  paperBack: string;
  paperFront: string;
  paperLine: string;
  paperBorder: string;
  labelBg: string;
  folderBorder: string;
}> = {
  blue: {
    folder: "from-blue-400 to-blue-500",
    flap: "bg-blue-300/50",
    paperBack: "bg-blue-100/60",
    paperFront: "bg-blue-50",
    paperLine: "bg-blue-300/40",
    paperBorder: "border-blue-200",
    labelBg: "bg-blue-800/25",
    folderBorder: "border-white/30",
  },
  orange: {
    folder: "from-orange-400 to-orange-500",
    flap: "bg-orange-300/50",
    paperBack: "bg-orange-100/60",
    paperFront: "bg-orange-50",
    paperLine: "bg-orange-400/40",
    paperBorder: "border-orange-200",
    labelBg: "bg-orange-900/25",
    folderBorder: "border-white/30",
  },
};

const spring = { type: "spring", stiffness: 300, damping: 22 } as const;

export function Folder({ color = "blue", size = "lg", label, className }: FolderProps) {
  const c = colorMap[color];
  const s = sizeMap[size];

  return (
    <motion.div
      aria-hidden="true"
      initial="rest"
      whileHover="hover"
      animate="rest"
      variants={{ rest: {}, hover: {} }}
      className={cn("relative shrink-0 cursor-pointer overflow-hidden border-t-2 bg-gradient-to-b", s.container, c.folder, c.folderBorder, className)}
    >
      <div className="absolute inset-x-0 bottom-0 z-20">
        <div className="flex items-end">
          <div className={cn(s.tabLeft, "backdrop-blur-sm", c.flap)} />
          <div className={cn(s.tabRight, "backdrop-blur-sm", c.flap)} />
          <div className={cn(s.tabBridge, "mask-[radial-gradient(200%_200%_at_100%_0%,transparent_50%,black_50%)]", c.flap)} />
        </div>
        <div className={cn(s.flapBody, "rounded-tr-xl backdrop-blur-sm", c.flap)} />
      </div>

      <div className={cn("absolute z-10", s.papers)}>
        <motion.div
          variants={{ rest: { rotate: 4, y: 0, transition: spring }, hover: { rotate: 6, y: s.hoverBackY, transition: spring } }}
          style={{ originY: 1 }}
          className={cn("absolute inset-x-0 rounded-2xl", s.paperOffset, s.paperHeight, c.paperBack)}
        />
        <motion.div
          variants={{ rest: { rotate: -4, y: 0, transition: spring }, hover: { rotate: -6, y: s.hoverBackY, transition: spring } }}
          style={{ originY: 1 }}
          className={cn("absolute inset-x-0 rounded-2xl", s.paperOffset, s.paperHeight, c.paperBack)}
        />
        <motion.div
          variants={{ rest: { y: 0, transition: spring }, hover: { y: s.hoverY, transition: spring } }}
          className={cn("absolute inset-x-0 top-0 rounded-xl border-t", s.paperHeight, c.paperFront, c.paperBorder)}
        >
          <div className={s.paperContent}>
            <div className={cn("h-1 w-3/4 rounded-full", c.paperLine)} />
            <div className={cn("h-1 w-1/2 rounded-full", c.paperLine)} />
            <div className={cn("h-1 w-2/3 rounded-full", c.paperLine)} />
          </div>
        </motion.div>
      </div>

      {label && (
        <div className={cn("absolute z-20 rounded-full", s.label, c.labelBg)}>
          <span className="font-medium text-white">{label}</span>
        </div>
      )}
    </motion.div>
  );
}
