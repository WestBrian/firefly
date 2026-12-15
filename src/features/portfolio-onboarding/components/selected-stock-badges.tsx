"use client";

import { IconX } from "@tabler/icons-react";
import { animate } from "motion";
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useIsPresent,
  useReducedMotion,
  type Transition,
} from "motion/react";
import {
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import type { Stock } from "../types";

const easeOut = [0.23, 1, 0.32, 1] as const;
const stockExitFade = { duration: 0.16, ease: "linear" } as const;
const badgeTransition: Transition = {
  duration: 0.16,
  ease: easeOut,
  layout: { duration: 0.18, ease: [0.77, 0, 0.175, 1] },
};

export function SelectedStockBadges({
  symbols,
  catalog,
  isDisabled,
  onRemove,
}: {
  symbols: readonly string[];
  catalog: ReadonlyMap<string, Stock>;
  isDisabled: boolean;
  onRemove: (symbol: string) => void;
}) {
  const listRef = useRef<HTMLUListElement>(null);
  const measuringListRef = useRef<HTMLUListElement>(null);
  const [layout, setLayout] = useState({
    symbols,
    visibleCount: 0,
  });
  const hiddenSymbols = layout.symbols.slice(layout.visibleCount);
  const hiddenCount = hiddenSymbols.length;

  useLayoutEffect(() => {
    const list = listRef.current;
    const measuringList = measuringListRef.current;
    if (!list || !measuringList) return;

    const badges = Array.from(measuringList.children);
    const summary = badges.pop();
    if (!summary) return;

    const show = (visibleCount: number) => {
      setLayout((previous) =>
        previous.symbols === symbols && previous.visibleCount === visibleCount
          ? previous
          : { symbols, visibleCount },
      );
    };

    const measure = () => {
      const available = list.getBoundingClientRect().width;
      const gap = Number.parseFloat(getComputedStyle(list).columnGap);
      const widths = badges.map((badge) => badge.getBoundingClientRect().width);
      const fullWidth =
        widths.reduce((total, width) => total + width, 0) +
        gap * Math.max(0, widths.length - 1);

      if (fullWidth <= available) {
        show(widths.length);
        return;
      }

      let remaining = available - summary.getBoundingClientRect().width;
      let count = 0;
      for (const width of widths) {
        remaining -= width + gap;
        if (remaining < 0) break;
        count += 1;
      }
      show(count);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    for (const badge of badges) observer.observe(badge);
    observer.observe(summary);
    return () => observer.disconnect();
  }, [symbols]);

  return (
    <div className="relative min-w-0 flex-1">
      <div
        aria-hidden="true"
        className="pointer-events-none invisible absolute inset-0 overflow-hidden"
      >
        <ul ref={measuringListRef} className="flex w-max items-center gap-2">
          {symbols.map((symbol) => (
            <li key={symbol} className="w-max shrink-0">
              <span className={buttonVariants({ variant: "secondary" })}>
                {symbol}
                <IconX />
              </span>
            </li>
          ))}
          <li className="w-max shrink-0">
            <span className={buttonVariants({ variant: "secondary" })}>
              <span className="tabular-nums">+{hiddenCount} more</span>
            </span>
          </li>
        </ul>
      </div>
      <ul
        ref={listRef}
        aria-label="Selected stocks"
        className="relative flex min-h-7 items-center gap-2"
      >
        <MotionConfig reducedMotion="user">
          <AnimatePresence initial={false} mode="popLayout">
            {layout.symbols.slice(0, layout.visibleCount).map((symbol) => (
              <AnimatedBadge key={symbol}>
                <Button
                  variant="secondary"
                  aria-label={`Remove ${symbol}`}
                  isDisabled={isDisabled}
                  onPress={() => onRemove(symbol)}
                >
                  {symbol}
                  <IconX aria-hidden="true" />
                </Button>
              </AnimatedBadge>
            ))}
            {hiddenCount > 0 && (
              <AnimatedBadge key="overflow">
                <HiddenStockMenu
                  symbols={hiddenSymbols}
                  catalog={catalog}
                  isDisabled={isDisabled}
                  onRemove={onRemove}
                />
              </AnimatedBadge>
            )}
          </AnimatePresence>
        </MotionConfig>
      </ul>
    </div>
  );
}

function HiddenStockMenu({
  symbols,
  catalog,
  isDisabled,
  onRemove,
}: {
  symbols: readonly string[];
  catalog: ReadonlyMap<string, Stock>;
  isDisabled: boolean;
  onRemove: (symbol: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const isPresent = useIsPresent();
  const reducedMotion = useReducedMotion();
  const [menu, setMenu] = useState<HTMLDivElement | null>(null);
  const pendingExits = useRef(new Map<Element, number>());
  const menuOpen = isOpen && isPresent && !isDisabled;

  useLayoutEffect(() => {
    if (!menuOpen || !menu || reducedMotion) return;

    const pending = pendingExits.current;
    const exiting = new Map<HTMLDivElement, ReturnType<typeof animate>>();
    const observer = new MutationObserver((records) => {
      for (const { removedNodes, nextSibling } of records) {
        for (const node of removedNodes) {
          if (!(node instanceof HTMLElement)) continue;
          const height = pending.get(node);
          if (height === undefined) continue;
          pending.delete(node);

          // Keep a visual copy in the row's place after React Aria removes the item.
          const row = document.createElement("div");
          row.inert = true;
          row.setAttribute("aria-hidden", "true");
          row.style.overflow = "hidden";
          row.style.height = `${height}px`;
          const content = node.cloneNode(true) as HTMLElement;
          for (const attribute of ["id", "role", "tabindex", "data-key"]) {
            content.removeAttribute(attribute);
          }
          row.append(content);
          menu.insertBefore(
            row,
            nextSibling?.parentNode === menu ? nextSibling : null,
          );

          const animation = animate(
            row,
            { height: [`${height}px`, "0px"], opacity: [1, 0] },
            {
              height: { duration: 0.2, ease: [0.77, 0, 0.175, 1] },
              opacity: stockExitFade,
              onComplete: () => {
                exiting.delete(row);
                row.remove();
              },
            },
          );
          exiting.set(row, animation);
        }
      }
    });
    observer.observe(menu, { childList: true });
    return () => {
      observer.disconnect();
      pending.clear();
      for (const [row, animation] of exiting) {
        animation.stop();
        row.remove();
      }
    };
  }, [menu, menuOpen, reducedMotion]);

  return (
    <DropdownMenuTrigger isOpen={menuOpen} onOpenChange={setIsOpen}>
      <Button
        variant="secondary"
        isDisabled={isDisabled}
        aria-label={`+${symbols.length} more selected stocks`}
      >
        <span className="tabular-nums">+{symbols.length} more</span>
      </Button>
      <DropdownMenu
        ref={setMenu}
        placement="top start"
        offset={8}
        className="max-h-72 w-56"
        shouldCloseOnSelect={false}
      >
        {symbols.map((symbol) => {
          const name = catalog.get(symbol)?.name ?? symbol;
          return (
            <DropdownMenuItem
              key={symbol}
              id={symbol}
              data-stock-symbol={symbol}
              textValue={symbol}
              aria-label={`Remove ${name} (${symbol})`}
              onAction={() => {
                if (symbols.length === 1) {
                  setIsOpen(false);
                } else if (!reducedMotion) {
                  const row = menu?.querySelector<HTMLElement>(
                    `[data-stock-symbol="${CSS.escape(symbol)}"]`,
                  );
                  if (row) pendingExits.current.set(row, row.offsetHeight);
                }
                onRemove(symbol);
              }}
              className="min-h-10 justify-between"
            >
              <span className="grid gap-0.5">
                <span className="text-sm font-medium">{name}</span>
                <span className="font-heading text-xs text-muted-foreground">
                  {symbol}
                </span>
              </span>
              <IconX aria-hidden="true" className="text-muted-foreground" />
            </DropdownMenuItem>
          );
        })}
      </DropdownMenu>
    </DropdownMenuTrigger>
  );
}

function AnimatedBadge({
  ref,
  children,
}: {
  ref?: Ref<HTMLLIElement>;
  children: ReactNode;
}) {
  const isPresent = useIsPresent();
  return (
    <motion.li
      ref={ref}
      layout="position"
      className="w-max shrink-0"
      style={{ zIndex: isPresent ? undefined : 1 }}
      inert={!isPresent}
      aria-hidden={!isPresent || undefined}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, transition: { opacity: stockExitFade } }}
      transition={badgeTransition}
    >
      {children}
    </motion.li>
  );
}
