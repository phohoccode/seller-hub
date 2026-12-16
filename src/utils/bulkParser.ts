import type { InventoryItem, MailEntry, ProductKind } from '@/types/seller'

export interface ParsedBulkRow {
  lineNumber: number
  raw: string
  email?: string
  password?: string
  twoFactor?: string
  recoveryEmail?: string
  keyCode?: string
  planLabel?: string
  note?: string
  isDuplicateExisting: boolean
  isDuplicateInBatch: boolean
  error?: string
}

function splitAccountLine(line: string): string[] {
  if (line.includes('|')) return line.split('|').map((s) => s.trim())
  if (line.includes('\t')) return line.split('\t').map((s) => s.trim())
  if (line.includes(';')) return line.split(';').map((s) => s.trim())
  // Handle colon delimiter carefully (email:pass:2fa:recovery)
  if (line.includes(':')) return line.split(':').map((s) => s.trim())
  return [line.trim()]
}

export function parseBulkLines(
  rawText: string,
  kind: ProductKind,
  existingItems: InventoryItem[],
): ParsedBulkRow[] {
  const existingKeys = new Set<string>()
  for (const item of existingItems) {
    if (item.kind === 'account' && item.email) {
      existingKeys.add(item.email.trim().toLowerCase())
    } else if (item.kind === 'key' && item.keyCode) {
      existingKeys.add(item.keyCode.trim().toLowerCase())
    }
  }

  const seenInBatch = new Set<string>()
  const lines = rawText.split(/\r?\n/)
  const results: ParsedBulkRow[] = []

  lines.forEach((raw, idx) => {
    const trimmed = raw.trim()
    if (!trimmed) return

    if (kind === 'account') {
      const parts = splitAccountLine(trimmed)
      const email = parts[0] || ''
      const password = parts[1] || ''
      const twoFactor = parts[2] || undefined
      const recoveryEmail = parts[3] || undefined
      const note = parts.slice(4).filter(Boolean).join(' | ') || undefined

      const norm = email.toLowerCase()
      const isDuplicateExisting = norm ? existingKeys.has(norm) : false
      const isDuplicateInBatch = norm ? seenInBatch.has(norm) : false
      if (norm) seenInBatch.add(norm)

      const error = !email
        ? 'Thiếu email'
        : !password
          ? 'Thiếu mật khẩu (dùng email|pass)'
          : undefined

      results.push({
        lineNumber: idx + 1,
        raw: trimmed,
        email,
        password,
        twoFactor,
        recoveryEmail,
        note,
        isDuplicateExisting,
        isDuplicateInBatch,
        error,
      })
    } else {
      const parts = trimmed.includes('|')
        ? trimmed.split('|').map((s) => s.trim())
        : trimmed.includes('\t')
          ? trimmed.split('\t').map((s) => s.trim())
          : [trimmed]
      const keyCode = parts[0] || ''
      const planLabel = parts[1] || undefined
      const note = parts.slice(2).filter(Boolean).join(' | ') || undefined

      const norm = keyCode.toLowerCase()
      const isDuplicateExisting = norm ? existingKeys.has(norm) : false
      const isDuplicateInBatch = norm ? seenInBatch.has(norm) : false
      if (norm) seenInBatch.add(norm)

      const error = keyCode.length < 4 ? 'Mã key quá ngắn' : undefined

      results.push({
        lineNumber: idx + 1,
        raw: trimmed,
        keyCode,
        planLabel,
        note,
        isDuplicateExisting,
        isDuplicateInBatch,
        error,
      })
    }
  })

  return results
}

export interface ParsedBulkMailRow {
  lineNumber: number
  raw: string
  email: string
  password?: string
  twoFactor?: string
  recoveryEmail?: string
  note?: string
  isDuplicateExisting: boolean
  isDuplicateInBatch: boolean
  error?: string
}

export function parseBulkMails(
  rawText: string,
  existingMails: MailEntry[],
): ParsedBulkMailRow[] {
  const existingSet = new Set(existingMails.map((m) => m.email.trim().toLowerCase()))
  const seenInBatch = new Set<string>()
  const lines = rawText.split(/\r?\n/)
  const results: ParsedBulkMailRow[] = []

  lines.forEach((raw, idx) => {
    const trimmed = raw.trim()
    if (!trimmed) return

    const parts = splitAccountLine(trimmed)
    const email = parts[0] || ''
    const password = parts[1] || undefined
    const twoFactor = parts[2] || undefined
    const recoveryEmail = parts[3] || undefined
    const note = parts.slice(4).filter(Boolean).join(' | ') || undefined

    const norm = email.toLowerCase()
    const isDuplicateExisting = norm ? existingSet.has(norm) : false
    const isDuplicateInBatch = norm ? seenInBatch.has(norm) : false
    if (norm) seenInBatch.add(norm)

    const error = !email
      ? 'Thiếu email'
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ? 'Email không đúng định dạng'
        : undefined

    results.push({
      lineNumber: idx + 1,
      raw: trimmed,
      email,
      password,
      twoFactor,
      recoveryEmail,
      note,
      isDuplicateExisting,
      isDuplicateInBatch,
      error,
    })
  })

  return results
}

export function extractEmailsFromText(rawText: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of rawText.split(/[\r\n,;]+/)) {
    const trimmed = raw.trim()
    if (!trimmed) continue
    // Allow pasting full `email|pass|...` or `email:pass` lines or whitespace-separated lists
    const firstToken = trimmed.split(/[\t|\s]/)[0]?.trim() ?? ''
    const candidate = firstToken.includes(':') && !firstToken.startsWith('http')
      ? firstToken.split(':')[0].trim()
      : firstToken
    const norm = candidate.toLowerCase()
    if (!norm || seen.has(norm)) continue
    seen.add(norm)
    out.push(candidate)
  }
  return out
}
