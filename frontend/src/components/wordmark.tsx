/** Official FrashionCart brand mark (icon-only, transparent background with dark-surface badge support). */
export function Wordmark({
  size = "md",
  showLogo = true,
  surface = "auto",
  className = "",
}: {
  size?: "sm" | "md" | "lg" | "responsive";
  showLogo?: boolean;
  surface?: "auto" | "dark";
  className?: string;
}) {
  if (!showLogo) return null;

  const iconSizes = {
    sm: "h-7 sm:h-8 w-auto",
    md: "h-9 sm:h-10 w-auto",
    responsive: "h-8 xs:h-9 sm:h-10 md:h-11 w-auto",
    lg: "h-12 sm:h-14 w-auto",
  } as const;

  const surfaceClasses =
    surface === "dark"
      ? "rounded-md bg-white/95 px-2.5 py-1 shadow-xs"
      : "dark:rounded-md dark:bg-white/95 dark:px-2 dark:py-0.5 dark:shadow-xs";

  return (
    <span className={`inline-flex items-center select-none ${surfaceClasses} ${className}`}>
      <img
        src="/images/logos/brand-mark-transparent.png"
        alt="FrashionCart"
        className={`${iconSizes[size] || iconSizes.md} object-contain shrink-0`}
      />
    </span>
  );
}
