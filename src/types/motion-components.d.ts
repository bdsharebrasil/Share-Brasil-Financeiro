import type { HTMLAttributes } from "react";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "motion-chart": HTMLAttributes<HTMLElement> & {
        values?: string;
        labels?: string;
        series?: string;
        format?: string;
      };
    }
  }
}
