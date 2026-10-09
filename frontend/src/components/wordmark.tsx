/** FrashionCart S.A wordmark with official shopping cart emblem and South African flag accent on "S.A". */
export function Wordmark({
  size = "md",
  showLogo = true,
  className = "",
}: {
  size?: "sm" | "md" | "lg";
  showLogo?: boolean;
  className?: string;
}) {
  const sizes = {
    sm: "text-lg md:text-xl",
    md: "text-xl md:text-2xl",
    lg: "text-3xl md:text-4xl",
  } as const;

  const iconSizes = {
    sm: "h-5 w-5 md:h-6 md:w-6",
    md: "h-6 w-6 md:h-7 md:w-7",
    lg: "h-9 w-9 md:h-10 md:w-10",
  } as const;

  return (
    <span className={`inline-flex items-center gap-2.5 font-display tracking-tight whitespace-nowrap ${className}`}>
      {showLogo && (
        <img
          src="/images/brand-logo-icon.jpg"
          alt=""
          aria-hidden="true"
          className={`${iconSizes[size]} object-contain rounded-xs shrink-0`}
        />
      )}
      <span className={sizes[size]}>
        FrashionCart{" "}
        <span aria-label="South Africa" className="inline-flex items-baseline">
          <span style={{ color: "var(--sa-green)" }}>S</span>
          <span style={{ color: "var(--sa-gold)" }}>.</span>
          <span style={{ color: "var(--sa-red)" }}>A</span>
        </span>
      </span>
    </span>
  );
}
