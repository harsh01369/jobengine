import { type ElementType, type ComponentPropsWithoutRef } from "react";

const BASE = "relative rounded-lg border border-zinc-800 bg-zinc-900/60";

const HOVER = "transition-colors duration-150 hover:border-zinc-700 hover:bg-zinc-900";

type CardProps<T extends ElementType> = {
  as?: T;
  hover?: boolean;
  className?: string;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "className">;

export function Card<T extends ElementType = "div">({
  as,
  hover,
  className = "",
  ...props
}: CardProps<T>) {
  const Tag = as ?? "div";
  return <Tag className={`${BASE} ${hover ? HOVER : ""} ${className}`} {...props} />;
}
