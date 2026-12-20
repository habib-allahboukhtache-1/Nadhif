/**
 * Global gradient definitions for the inline Nadhif logo.
 * Rendered exactly once per document so multiple logo instances can safely
 * reference the same gradient ids without duplicate-id collisions.
 */
export const BRAND_GRADIENT_IDS = {
  bowlDark: "nadhif-bowl-dark",
  dotDark: "nadhif-dot-dark",
  bowlLight: "nadhif-bowl-light",
} as const;

export function BrandDefs() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      className="absolute size-0 overflow-hidden"
    >
      <defs>
        <linearGradient
          id={BRAND_GRADIENT_IDS.bowlDark}
          x1="12"
          y1="18"
          x2="52"
          y2="52"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#6EF0B9" />
          <stop offset="55%" stopColor="#34E59D" />
          <stop offset="100%" stopColor="#0FA96E" />
        </linearGradient>
        <radialGradient id={BRAND_GRADIENT_IDS.dotDark} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#C9FCE6" />
          <stop offset="100%" stopColor="#22CE8A" />
        </radialGradient>
        <linearGradient
          id={BRAND_GRADIENT_IDS.bowlLight}
          x1="12"
          y1="18"
          x2="52"
          y2="52"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#059669" />
          <stop offset="60%" stopColor="#047857" />
          <stop offset="100%" stopColor="#065F46" />
        </linearGradient>
      </defs>
    </svg>
  );
}
