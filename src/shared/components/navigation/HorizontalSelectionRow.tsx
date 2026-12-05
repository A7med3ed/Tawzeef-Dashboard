import { useCallback, useEffect, useRef, type HTMLAttributes } from "react";
import { centerRowSelection } from "@/shared/utils/navigation/centerRowSelection";

type Props = HTMLAttributes<HTMLDivElement> & {
  as?: "div" | "nav";
  selection: string | number;
};

export function HorizontalSelectionRow({
  as: Tag = "div",
  selection,
  children,
  onClickCapture,
  ...props
}: Props) {
  const rowRef = useRef<HTMLDivElement>(null);
  const preferredRef = useRef<HTMLElement | null>(null);
  const frameRef = useRef<number | undefined>(undefined);
  const previousRef = useRef<string | number | undefined>(undefined);

  const schedule = useCallback((animate: boolean) => {
    if (frameRef.current !== undefined) cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() => {
      if (rowRef.current)
        centerRowSelection(rowRef.current, animate, preferredRef.current);
    });
  }, []);

  useEffect(() => {
    const animate =
      previousRef.current !== undefined && previousRef.current !== selection;
    previousRef.current = selection;
    schedule(animate);
  }, [selection, schedule]);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const resize = () => schedule(false);
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
    observer?.observe(row);
    for (const child of row.children) observer?.observe(child);
    window.addEventListener("resize", resize);
    return () => {
      if (frameRef.current !== undefined)
        cancelAnimationFrame(frameRef.current);
      observer?.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, [schedule]);

  return (
    <Tag
      {...props}
      ref={rowRef}
      onClickCapture={(event) => {
        onClickCapture?.(event);
        const item =
          event.target instanceof Element
            ? event.target.closest<HTMLElement>("button, a, [role=tab]")
            : null;
        if (!item || !event.currentTarget.contains(item)) return;
        preferredRef.current = item;
        schedule(true);
      }}
    >
      {children}
    </Tag>
  );
}
