/**
 * Pure-TypeScript RFC 6238 / RFC 4226 TOTP generator (Google Authenticator compatible).
 * Works 100% offline in browsers/PWA and on non-HTTPS origins without external libraries.
 */

export interface ParsedTotpSpec {
  secret: string
  digits: number
  period: number
  issuer?: string
  label?: string
}

export interface TotpResult {
  code: string
  formattedCode: string
  remainingSeconds: number
  period: number
  progress: number
  normalizedSecret: string
  label?: string
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

function cleanBase32(input: string): string {
  return input.toUpperCase().replace(/[\s\-_=]+/g, '')
}

function isLikelyBase32Secret(token: string): boolean {
  const cleaned = cleanBase32(token)
  if (cleaned.length < 8) return false
  for (let i = 0; i < cleaned.length; i++) {
    if (!BASE32_ALPHABET.includes(cleaned[i])) return false
  }
  return true
}

export function decodeBase32(secret: string): Uint8Array {
  const cleaned = cleanBase32(secret)
  if (cleaned.length === 0) {
    throw new Error('Mã bí mật 2FA không được để trống.')
  }

  let bits = 0
  let value = 0
  const bytes: number[] = []

  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i])
    if (idx === -1) {
      throw new Error('Mã bí mật 2FA không hợp lệ (chỉ gồm chữ cái A–Z và số 2–7).')
    }
    value = (value << 5) | idx
    bits += 5
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }

  if (bytes.length === 0) {
    throw new Error('Mã bí mật 2FA quá ngắn để tạo mã xác thực.')
  }
  return new Uint8Array(bytes)
}

/**
 * Smartly extracts TOTP parameters from:
 * - Raw Base32 secret (with or without spaces/hyphens/lowercase)
 * - otpauth://totp/... URI
 * - Account line like `email|pass|2FA_SECRET|recovery` or `email:pass:2FA_SECRET`
 */
export function parseTotpInput(raw: string): ParsedTotpSpec | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  // 1. Handle otpauth:// URI
  if (/^otpauth:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed)
      const secret = url.searchParams.get('secret') ?? ''
      const digitsParam = Number(url.searchParams.get('digits'))
      const periodParam = Number(url.searchParams.get('period'))
      const issuer = url.searchParams.get('issuer') ?? undefined
      const rawLabel = decodeURIComponent(url.pathname.replace(/^\/+/, '')) || undefined

      const cleaned = cleanBase32(secret)
      if (!cleaned) return null
      return {
        secret: cleaned,
        digits: Number.isFinite(digitsParam) && digitsParam >= 6 && digitsParam <= 8 ? digitsParam : 6,
        period: Number.isFinite(periodParam) && periodParam >= 10 && periodParam <= 120 ? periodParam : 30,
        issuer,
        label: rawLabel,
      }
    } catch {
      // Fallback to generic parsing below
    }
  }

  // 2. Handle delimited account lines (`email|pass|2fa|recovery`, tabs, semicolons, colons)
  const delimiter = trimmed.includes('|')
    ? '|'
    : trimmed.includes('\t')
      ? '\t'
      : trimmed.includes(';')
        ? ';'
        : trimmed.includes(':') && trimmed.includes('@')
          ? ':'
          : null

  if (delimiter) {
    const parts = trimmed.split(delimiter).map((p) => p.trim())
    const maybeEmail = parts[0]?.includes('@') ? parts[0] : undefined
    // Typical SellerHub format: email|pass|2fa|recovery -> check index 2 first
    if (parts[2] && isLikelyBase32Secret(parts[2])) {
      return {
        secret: cleanBase32(parts[2]),
        digits: 6,
        period: 30,
        label: maybeEmail,
      }
    }
    // Otherwise scan remaining tokens (skipping email & recovery email)
    for (let i = 1; i < parts.length; i++) {
      const part = parts[i]
      if (!part || part.includes('@')) continue
      if (isLikelyBase32Secret(part)) {
        return {
          secret: cleanBase32(part),
          digits: 6,
          period: 30,
          label: maybeEmail,
        }
      }
    }
  }

  // 3. Direct Base32 secret key
  return {
    secret: cleanBase32(trimmed),
    digits: 6,
    period: 30,
  }
}

// Pure-TS SHA-1 (FIPS 180-4) for deterministic HMAC-SHA1 in all browser contexts
function sha1(message: Uint8Array): Uint8Array {
  const msgLen = message.length
  const bitLen = msgLen * 8
  const paddedLen = Math.ceil((msgLen + 9) / 64) * 64
  const padded = new Uint8Array(paddedLen)
  padded.set(message)
  padded[msgLen] = 0x80

  const view = new DataView(padded.buffer)
  const highBits = Math.floor(bitLen / 0x100000000)
  const lowBits = bitLen >>> 0
  view.setUint32(paddedLen - 8, highBits, false)
  view.setUint32(paddedLen - 4, lowBits, false)

  let h0 = 0x67452301
  let h1 = 0xefcdab89
  let h2 = 0x98badcfe
  let h3 = 0x10325476
  let h4 = 0xc3d2e1f0

  const w = new Uint32Array(80)

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false)
    }
    for (let i = 16; i < 80; i++) {
      const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]
      w[i] = ((x << 1) | (x >>> 31)) >>> 0
    }

    let a = h0
    let b = h1
    let c = h2
    let d = h3
    let e = h4

    for (let i = 0; i < 80; i++) {
      let f: number
      let k: number
      if (i < 20) {
        f = (b & c) | (~b & d)
        k = 0x5a827999
      } else if (i < 40) {
        f = b ^ c ^ d
        k = 0x6ed9eba1
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d)
        k = 0x8f1bbcdc
      } else {
        f = b ^ c ^ d
        k = 0xca62c1d6
      }

      const temp = ((((a << 5) | (a >>> 27)) >>> 0) + f + e + k + w[i]) >>> 0
      e = d
      d = c
      c = ((b << 30) | (b >>> 2)) >>> 0
      b = a
      a = temp
    }

    h0 = (h0 + a) >>> 0
    h1 = (h1 + b) >>> 0
    h2 = (h2 + c) >>> 0
    h3 = (h3 + d) >>> 0
    h4 = (h4 + e) >>> 0
  }

  const out = new Uint8Array(20)
  const outView = new DataView(out.buffer)
  outView.setUint32(0, h0, false)
  outView.setUint32(4, h1, false)
  outView.setUint32(8, h2, false)
  outView.setUint32(12, h3, false)
  outView.setUint32(16, h4, false)
  return out
}

function hmacSha1(key: Uint8Array, message: Uint8Array): Uint8Array {
  const blockSize = 64
  const normalizedKey = new Uint8Array(blockSize)
  if (key.length > blockSize) {
    normalizedKey.set(sha1(key))
  } else {
    normalizedKey.set(key)
  }

  const oKeyPad = new Uint8Array(blockSize)
  const iKeyPad = new Uint8Array(blockSize)
  for (let i = 0; i < blockSize; i++) {
    oKeyPad[i] = normalizedKey[i] ^ 0x5c
    iKeyPad[i] = normalizedKey[i] ^ 0x36
  }

  const innerInput = new Uint8Array(blockSize + message.length)
  innerInput.set(iKeyPad, 0)
  innerInput.set(message, blockSize)
  const innerHash = sha1(innerInput)

  const outerInput = new Uint8Array(blockSize + innerHash.length)
  outerInput.set(oKeyPad, 0)
  outerInput.set(innerHash, blockSize)
  return sha1(outerInput)
}

export function generateTotp(
  rawInput: string,
  nowMs = Date.now(),
): { ok: true; data: TotpResult } | { ok: false; error: string } {
  const spec = parseTotpInput(rawInput)
  if (!spec) {
    return { ok: false, error: 'Vui lòng nhập mã bí mật 2FA.' }
  }

  let keyBytes: Uint8Array
  try {
    keyBytes = decodeBase32(spec.secret)
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Mã bí mật 2FA không hợp lệ.',
    }
  }

  const epochSec = Math.floor(nowMs / 1000)
  const counter = Math.floor(epochSec / spec.period)
  const counterBytes = new Uint8Array(8)
  const counterView = new DataView(counterBytes.buffer)
  counterView.setUint32(0, Math.floor(counter / 0x100000000), false)
  counterView.setUint32(4, counter >>> 0, false)

  const digest = hmacSha1(keyBytes, counterBytes)
  const offset = digest[digest.length - 1] & 0x0f
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff)

  const mod = 10 ** spec.digits
  const code = String(binary % mod).padStart(spec.digits, '0')
  const formattedCode =
    spec.digits === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code

  const elapsed = epochSec % spec.period
  const remainingSeconds = spec.period - elapsed
  const progress = remainingSeconds / spec.period

  return {
    ok: true,
    data: {
      code,
      formattedCode,
      remainingSeconds,
      period: spec.period,
      progress,
      normalizedSecret: spec.secret,
      label: spec.label,
    },
  }
}
