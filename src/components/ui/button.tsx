import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

const base =
  "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-150 " +
  "disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50";

const sizes: Record<ButtonSize, string> = {
  sm: "px-2.5 py-1.5 text-[11px]",
  md: "px-4 py-2 text-sm",
};

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-b from-emerald-400 to-emerald-500 text-zinc-950 " +
    "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.35),0_1px_2px_rgba(0,0,0,0.2),0_4px_16px_-4px_rgba(16,185,129,0.5)] " +
    "hover:from-emerald-300 hover:to-emerald-400 hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.4),0_6px_20px_-4px_rgba(16,185,129,0.6)]",
  secondary:
    "bg-white/[0.05] text-zinc-200 border border-white/[0.08] " +
    "hover:bg-white/[0.08] hover:border-white/[0.14]",
  ghost: "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05]",
  danger: "text-red-400 hover:text-red-300 hover:bg-red-500/10",
};

export function buttonVariants(opts?: { variant?: ButtonVariant; size?: ButtonSize; className?: string }) {
  const { variant = "primary", size = "md", className = "" } = opts ?? {};
  return `${base} ${sizes[size]} ${variants[variant]} ${className}`;
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingLabel?: string;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, loadingLabel, className = "", children, disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={buttonVariants({ variant, size, className })}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 size={size === "sm" ? 12 : 15} className="animate-spin" />
          {loadingLabel ?? children}
        </>
      ) : (
        children
      )}
    </button>
  );
});
