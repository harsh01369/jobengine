import type { ReactNode, ThHTMLAttributes, TdHTMLAttributes } from "react";

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-800 light:border-zinc-200">
      <table className="w-full table-fixed border-collapse text-sm">{children}</table>
    </div>
  );
}

export function Thead({ children }: { children: ReactNode }) {
  return (
    <thead className="border-b border-zinc-800 bg-zinc-900/60 light:border-zinc-200 light:bg-zinc-50">
      <tr>{children}</tr>
    </thead>
  );
}

export function Th({ children, className = "", ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={`px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wide text-zinc-500 light:text-zinc-500 ${className}`}
      {...props}
    >
      {children}
    </th>
  );
}

export function Tbody({ children }: { children: ReactNode }) {
  return <tbody className="divide-y divide-zinc-800 light:divide-zinc-200">{children}</tbody>;
}

export function Tr({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <tr className={`group transition-colors hover:bg-zinc-900/70 light:hover:bg-zinc-50 ${className}`}>
      {children}
    </tr>
  );
}

export function Td({ children, className = "", ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={`px-3.5 py-2.5 align-middle text-zinc-300 light:text-zinc-700 ${className}`} {...props}>
      {children}
    </td>
  );
}
