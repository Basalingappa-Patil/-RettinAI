import * as React from "react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  default: "bg-teal-500 text-white hover:bg-teal-600",
  destructive: "bg-red-500 text-white hover:bg-red-600",
  outline: "border border-current bg-transparent hover:bg-white/10",
  secondary: "bg-slate-700 text-slate-100 hover:bg-slate-600",
  ghost: "hover:bg-white/10",
  link: "text-teal-400 underline-offset-4 hover:underline",
};

const SIZES = {
  default: "h-10 px-4 py-2",
  sm: "h-9 rounded-md px-3",
  lg: "h-11 rounded-md px-8",
  icon: "h-10 w-10",
};

export const Button = React.forwardRef(
  ({ className, variant = "default", size = "default", asChild = false, children, ...props }, ref) => {
    const classes = cn(
      "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
      VARIANTS[variant] || VARIANTS.default,
      SIZES[size] || SIZES.default,
      className
    );

    // Minimal asChild support (no @radix-ui/react-slot dependency).
    if (asChild && React.isValidElement(children)) {
      return React.cloneElement(children, {
        className: cn(children.props.className, classes),
        ref,
        ...props,
      });
    }

    return (
      <button className={classes} ref={ref} {...props}>
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

export default Button;
