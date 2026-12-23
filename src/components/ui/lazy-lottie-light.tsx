import { lazy, Suspense, type ReactNode } from "react";
import type { LottieLightProps } from "lottie-react";

const LottieSvg = lazy(() =>
  import("lottie-react").then(({ LottieLight: Component }) => ({
    default: function LottieLightSpan(props: Omit<LottieLightProps<"span">, "as">) {
      return <Component {...props} as="span" />;
    },
  }))
);

type Props = Omit<LottieLightProps<"span">, "as"> & {
  fallback?: ReactNode;
};

export function LazyLottieLight({ fallback = null, ...props }: Props) {
  return (
    <Suspense fallback={fallback}>
      <LottieSvg {...props} />
    </Suspense>
  );
}
