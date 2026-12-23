import { EASE_IN_OUT, EASE_OUT, SPRING_LAYOUT, SPRING_MORPH } from "@/lib/ease";

export const motionTokens = {
  duration: {
    standard: 0.18,
    instant: 0.12,
  },
  ease: {
    enter: EASE_OUT,
    standard: EASE_IN_OUT,
  },
  spring: {
    morph: SPRING_MORPH,
    smooth: SPRING_LAYOUT,
  },
};
