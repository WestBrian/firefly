import { resize } from "motion";
import {
  AnimatePresence,
  motion,
  useIsPresent,
  useReducedMotion,
  type Transition,
  type Variants,
} from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

const easeOut = [0.23, 1, 0.32, 1] as const;
const heightTransition: Transition = {
  type: "tween",
  duration: 0.2,
  ease: easeOut,
};
const instant: Transition = { duration: 0 };
const panelVariants: Variants = {
  enter: (offset: number) => ({ x: offset, opacity: 0 }),
  active: {
    x: 0,
    opacity: 1,
    transition: { duration: 0.16, delay: 0.08, ease: easeOut },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.125, ease: easeOut },
  },
};

export function AnimatedAuthPanel({
  step,
  direction,
  children,
}: {
  step: string;
  direction: 1 | -1;
  children: ReactNode;
}) {
  const measureRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const content = measureRef.current;
    if (content && !reducedMotion) {
      return resize(content, (_, { height }) => setHeight(height));
    }
  }, [reducedMotion]);

  const offset = reducedMotion ? 0 : 8 * direction;

  return (
    <motion.div
      className="-mx-1 -my-1 overflow-hidden"
      initial={false}
      animate={{ height: reducedMotion ? "auto" : (height ?? "auto") }}
      transition={reducedMotion ? instant : heightTransition}
    >
      <div ref={measureRef} className="relative p-1">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={step}
            custom={offset}
            variants={panelVariants}
            initial="enter"
            animate="active"
            exit="exit"
          >
            <PanelContent>{children}</PanelContent>
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

function PanelContent({ children }: { children: ReactNode }) {
  const isPresent = useIsPresent();
  return (
    <div inert={!isPresent} aria-hidden={!isPresent || undefined}>
      {children}
    </div>
  );
}
