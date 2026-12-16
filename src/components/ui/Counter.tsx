const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

function RollingDigit({ digit }: { digit: number }) {
  return (
    <span className="relative inline-block h-[1.15em] w-[0.62em] overflow-hidden align-bottom">
      <span
        className="flex flex-col transition-transform duration-200 ease-out motion-reduce:transition-none"
        style={{ transform: `translate3d(0, -${digit * 10}%, 0)` }}
      >
        {DIGITS.map((d) => (
          <span key={d} className="flex h-[1.15em] items-center justify-center leading-none">
            {d}
          </span>
        ))}
      </span>
    </span>
  )
}

export function RollingCounter({
  value,
  locales = 'vi-VN',
  className = '',
}: {
  value: number
  locales?: string
  className?: string
}) {
  const formatted = new Intl.NumberFormat(locales).format(Math.round(value))

  return (
    <span className={`inline-flex items-baseline tabular-nums ${className}`} aria-label={formatted}>
      {Array.from(formatted).map((ch, idx) => {
        const num = Number(ch)
        if (ch >= '0' && ch <= '9') {
          return <RollingDigit key={`pos-${formatted.length - idx}`} digit={num} />
        }
        return (
          <span key={`sep-${formatted.length - idx}-${ch}`} className="inline-block leading-none">
            {ch}
          </span>
        )
      })}
    </span>
  )
}
