export type NavArrowDirection = "left" | "right";

export interface NavArrowIconProps {
  direction: NavArrowDirection;
  size?: "sm" | "md" | "lg" | undefined;
  className?: string | undefined;
}

const SIZE_CLASSES: Readonly<Record<"sm" | "md" | "lg", string>> = {
  sm: "h-3.5 w-3.5",
  md: "h-[18px] w-[18px]",
  lg: "h-5 w-5",
};

/** Bold Apple SF Symbols–style rounded chevron SVG. */
export function NavArrowIcon({
  direction,
  size = "md",
  className,
}: NavArrowIconProps) {
  const sizeClass = SIZE_CLASSES[size];
  const combinedClass = className ? `${sizeClass} ${className}` : sizeClass;
  const pathData =
    direction === "left"
      ? "M12.5 4.75L7.25 10l5.25 5.25"
      : "M7.5 4.75L12.75 10l-5.25 5.25";

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={combinedClass}
    >
      <path d={pathData} />
    </svg>
  );
}

export interface LiquidArrowButtonProps {
  direction: NavArrowDirection;
  ariaLabel: string;
  onClick: () => void;
  disabled?: boolean | undefined;
  size?: "sm" | "md" | undefined;
  className?: string | undefined;
}

/** Borderless-at-rest navigation arrow that blooms into an Apple Liquid Glass lens on hover/focus/press. */
export function LiquidArrowButton({
  direction,
  ariaLabel,
  onClick,
  disabled,
  size = "md",
  className,
}: LiquidArrowButtonProps) {
  const sizeClass = size === "sm" ? "liquid-arrow-btn--sm" : "";
  const classes = ["liquid-arrow-btn shrink-0", sizeClass, className ?? ""]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type="button"
      data-liquid-arrow={direction}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      className={classes}
    >
      <NavArrowIcon direction={direction} size={size === "sm" ? "sm" : "md"} />
    </button>
  );
}
