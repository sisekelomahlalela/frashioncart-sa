/** FrashionCart S.A wordmark with official shopping cart emblem and South African flag accent on "S.A". */
export function Wordmark({
  size = "md",
  showLogo = true,
  className = "",
}: {
  size?: "sm" | "md" | "lg" | "responsive";
  showLogo?: boolean;
  className?: string;
}) {
  const sizes = {
    sm: "text-xs sm:text-sm md:text-base",
    md: "text-[13px] xs:text-[14.5px] sm:text-lg md:text-xl xl:text-2xl",
    responsive: "text-[12.5px] xs:text-[14px] sm:text-[17px] md:text-xl lg:text-2xl",
    lg: "text-lg sm:text-2xl md:text-3xl lg:text-4xl",
  } as const;

  const iconSizes = {
    sm: "h-3.5 w-3.5 sm:h-4 sm:w-4",
    md: "h-3.5 w-3.5 xs:h-4 xs:w-4 sm:h-5 sm:w-5 md:h-6 md:w-6",
    responsive: "h-3.5 w-3.5 xs:h-4 xs:w-4 sm:h-5 sm:w-5 md:h-6 md:w-6",
    lg: "h-6 w-6 sm:h-8 sm:w-8 md:h-9 md:w-9",
  } as const;

  return (
    <span
      className={`inline-flex items-center gap-1 xs:gap-1.5 sm:gap-2.5 font-display tracking-tight whitespace-nowrap select-none ${className}`}
    >
      {showLogo && (
        <img
          src="/images/brand-logo-icon.jpg"
          alt="FrashionCart S.A."
          aria-hidden="true"
          className={`${iconSizes[size] || iconSizes.md} object-contain rounded-xs shrink-0`}
        />
      )}
      <span className={`${sizes[size] || sizes.md} font-semibold leading-none`}>
        FrashionCart{" "}
        <span aria-label="South Africa" className="inline-flex items-baseline font-bold">
          <span style={{ color: "var(--sa-green)" }}>S</span>
          <span style={{ color: "var(--sa-gold)" }}>.</span>
          <span style={{ color: "var(--sa-red)" }}>A</span>
        </span>
      </span>
    </span>
  );
}
