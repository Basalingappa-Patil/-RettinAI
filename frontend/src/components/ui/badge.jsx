import * as React from "react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  default: "border-transparent bg-teal-500 text-white",
  secondary: "border-transparent bg-slate-700 text-slate-100",
  destructive: "border-transparent bg-red-500 text-white",
  outline: "text-current",
};

export function Badge({ className, variant = "default", ...props }) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
        VARIANTS[variant] || VARIANTS.default,
        className
      )}
      {...props}
    />
  );
}

export default Badge;
