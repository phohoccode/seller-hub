const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const LOWER = 'abcdefghijklmnopqrstuvwxyz'
const DIGITS = '0123456789'
// Exclude import delimiters (| : ; tab) and ambiguous quote/bracket chars so generated passwords never break bulk import lines.
const SYMBOLS = '@!#$%&*'
const ALL_CHARS = `${UPPER}${LOWER}${DIGITS}${SYMBOLS}`

function secureRandomInt(max: number): number {
  if (max <= 1) return 0
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const limit = Math.floor(0x100000000 / max) * max
    const buf = new Uint32Array(1)
    while (true) {
      crypto.getRandomValues(buf)
      if (buf[0] < limit) return buf[0] % max
    }
  }
  return Math.floor(Math.random() * max)
}

function pick(pool: string): string {
  return pool[secureRandomInt(pool.length)]
}

/**
 * Generates a cryptographically strong password (default 18 chars, e.g. Xr@wAAh7jiOu@2ZaIK)
 * guaranteed to include uppercase, lowercase, digits, and safe special characters.
 */
export function generateStrongPassword(length = 18): string {
  const targetLen = Math.max(12, Math.round(length))
  const chars: string[] = [
    pick(UPPER),
    pick(UPPER),
    pick(LOWER),
    pick(LOWER),
    pick(DIGITS),
    pick(DIGITS),
    pick(SYMBOLS),
    pick(SYMBOLS),
  ]

  while (chars.length < targetLen) {
    chars.push(pick(ALL_CHARS))
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }

  return chars.join('')
}

export async function copyPasswordQuietly(value: string): Promise<boolean> {
  if (!value || typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    return false
  }
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    return false
  }
}
