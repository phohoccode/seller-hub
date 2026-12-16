export function BrandLogo({
  size = 32,
  className = '',
}: {
  size?: number
  className?: string
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[10px] bg-neutral-900 text-white shadow-xs ring-1 ring-black/10 dark:bg-white dark:text-neutral-950 dark:ring-white/15 ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 32 32"
        width={size}
        height={size}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="size-full"
      >
        {/* Subtle Vault Corner Brackets */}
        <path
          d="M6.75 9.25V7.75C6.75 7.06 7.31 6.5 8 6.5H9.5M22.5 6.5H24C24.69 6.5 25.25 7.06 25.25 7.75V9.25M25.25 22.75V24.25C25.25 24.94 24.69 25.5 24 25.5H22.5M9.5 25.5H8C7.31 25.5 6.75 24.94 6.75 24.25V22.75"
          stroke="currentColor"
          strokeOpacity="0.28"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        {/* Seamless Geometric S Monogram */}
        <path
          d="M20.25 9.25H13.88C11.67 9.25 9.88 11.04 9.88 13.25C9.88 14.5 10.56 15.38 12.25 15.62L19.75 16.38C21.44 16.62 22.12 17.5 22.12 18.75C22.12 20.96 20.33 22.75 18.12 22.75H11.75"
          stroke="currentColor"
          strokeWidth="2.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}
