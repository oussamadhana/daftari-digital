type LogoProps = {
  size?: number;
  halo?: string;
  className?: string;
};

/**
 * شعار «دفتري الرقمي»: بطاقة/محفظة رقمية تتداخل مع درع توثيق أخضر يحمل علامة التصديق.
 * مرسوم يدوياً كـ SVG ليعمل بلون واحد وعند أي حجم.
 */
export function LogoMark({ size = 44, halo = "var(--surface)", className }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label="دفتري الرقمي"
      className={className}
    >
      <defs>
        <linearGradient id="dft-card" x1="5" y1="16" x2="43" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#17406f" />
          <stop offset="1" stopColor="#0e2c52" />
        </linearGradient>
        <linearGradient id="dft-shield" x1="33" y1="8" x2="60" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#12a874" />
          <stop offset="1" stopColor="#0b8a5c" />
        </linearGradient>
      </defs>

      {/* جيب المحفظة */}
      <path
        d="M5 34h38v6a6 6 0 0 1-6 6H11a6 6 0 0 1-6-6v-6Z"
        fill="#071a33"
        opacity="0.85"
      />
      {/* جسم البطاقة */}
      <rect x="5" y="15" width="38" height="31" rx="6" fill="url(#dft-card)" />
      {/* شريحة البطاقة */}
      <rect x="11" y="21" width="10" height="7.5" rx="2" fill="#12a874" opacity="0.92" />
      {/* خط بيانات */}
      <path
        d="M11 33h16M11 37h9"
        stroke="#8fb4dd"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.75"
      />
      {/* فاصل جيب المحفظة */}
      <path d="M5 34h38" stroke="#071a33" strokeWidth="1.5" />

      {/* الدرع */}
      <path
        d="M46.5 6.5 61 11.6v12.9c0 9.4-6.1 16.4-14.5 20.1-8.4-3.7-14.5-10.7-14.5-20.1V11.6L46.5 6.5Z"
        fill="url(#dft-shield)"
        stroke={halo}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      {/* علامة التصديق */}
      <path
        d="M39.8 24.9 45 30.2l10.4-11"
        stroke="#ffffff"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

export function Wordmark({
  size = 44,
  halo = "var(--surface)",
  tone = "var(--ink)",
  showTagline = true,
}: LogoProps & { tone?: string; showTagline?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      <LogoMark size={size} halo={halo} />
      <span className="flex flex-col leading-none">
        <span
          className="font-display text-xl font-bold tracking-tight"
          style={{ color: tone, fontFamily: "var(--font-display)" }}
        >
          دفتري الرقمي
        </span>
        {showTagline && (
          <span className="label-xs mt-1" style={{ letterSpacing: "0.03em", wordSpacing: "0.2em" }}>
            محفظة الوثائق الوطنية
          </span>
        )}
      </span>
    </span>
  );
}
