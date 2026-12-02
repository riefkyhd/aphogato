import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type IconButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  loading?: boolean;
};

/** 44×44 touch target on mobile, 40×40 on desktop for inline list / row actions. */
export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      className,
      label,
      loading = false,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    const isDisabled = Boolean(disabled || loading);
    return (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        aria-busy={loading || undefined}
        disabled={isDisabled}
        className={cn(
          "inline-flex h-11 w-11 sm:h-10 sm:w-10 shrink-0 items-center justify-center",
          "text-text-muted hover:text-text-primary transition-all enabled:active:scale-[0.95]",
          "disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:text-text-muted",
          className
        )}
        {...props}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden />
        ) : (
          children
        )}
      </button>
    );
  }
);
IconButton.displayName = "IconButton";
