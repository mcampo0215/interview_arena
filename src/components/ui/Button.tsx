import Link from "next/link";
import type { Route } from "next";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "accent" | "secondary" | "ghost" | "inverse";
type Size = "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-bold tracking-tight transition-[transform,background-color,color,box-shadow] duration-200 select-none disabled:pointer-events-none disabled:opacity-50 active:translate-y-px";

const variants: Record<Variant, string> = {
  primary: "bg-ink text-paper hover:bg-ink/85 shadow-[4px_4px_0_0_var(--color-lime)] hover:shadow-[6px_6px_0_0_var(--color-lime)]",
  accent: "bg-lime text-on-lime hover:bg-lime-deep shadow-[4px_4px_0_0_var(--color-ink)] hover:shadow-[6px_6px_0_0_var(--color-ink)]",
  secondary: "border-2 border-ink bg-transparent text-ink hover:bg-ink hover:text-paper",
  ghost: "text-ink hover:bg-ink/5",
  inverse: "border-2 border-paper/30 bg-transparent text-paper hover:border-paper hover:bg-paper/10",
};

const sizes: Record<Size, string> = {
  md: "h-10 px-4 text-sm",
  lg: "h-13 px-6 text-base",
};

interface StyleProps {
  variant?: Variant;
  size?: Size;
  className?: string;
}

export function buttonClasses({ variant = "primary", size = "md", className }: StyleProps = {}) {
  return cn(base, variants[variant], sizes[size], className);
}

export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}: StyleProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={buttonClasses({ variant, size, className })} {...props} />;
}

export function ButtonLink({
  href,
  variant,
  size,
  className,
  children,
}: StyleProps & { href: Route; children: ReactNode }) {
  return (
    <Link href={href} className={buttonClasses({ variant, size, className })}>
      {children}
    </Link>
  );
}
