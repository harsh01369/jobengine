import { type ElementType, type ComponentPropsWithoutRef } from "react";

const BASE =
  "relative rounded-2xl border border-white/[0.08] bg-white/[0.025] backdrop-blur-sm " +
  "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05),0_1px_2px_0_rgba(0,0,0,0.3)]";

const HOVER =
  "transition-all duration-200 hover:bg-white/[0.045] hover:border-white/[0.14] " +
  "hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07),0_12px_28px_-10px_rgba(0,0,0,0.5)] " +
  "hover:-translate-y-0.5";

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
