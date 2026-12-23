import type {
  AccountFieldDef,
  AccountImportDelimiter,
  InventoryItem,
  MailEntry,
  ProductKind,
} from '@/types/seller'
import {
  getCategoryFields,
  readItemFieldValue,
  splitFormattedLine,
} from './accountFormats'

export interface ParsedBulkRow {
  lineNumber: number
  raw: string
  primaryValue: string
  fieldValues: Record<string, string>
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

export interface ParseBulkOptions {
  kind: ProductKind
  fields?: AccountFieldDef[]
  delimiter?: AccountImportDelimiter
  categoryId?: string
}

function splitAccountLine(line: string): string[] {
  return splitFormattedLine(line, 'auto')
}

export function parseBulkLines(
  rawText: string,
  optionsOrKind: ProductKind | ParseBulkOptions,
  existingItems: InventoryItem[],
): ParsedBulkRow[] {
  const opts: ParseBulkOptions =
    typeof optionsOrKind === 'string' ? { kind: optionsOrKind } : optionsOrKind
  const fields =
    opts.fields && opts.fields.length > 0
      ? opts.fields
      : getCategoryFields({ kind: opts.kind })
  const primaryField = fields.find((f) => f.isPrimary) ?? fields[0]
  const delimiter: AccountImportDelimiter =
    opts.delimiter ?? (opts.kind === 'key' ? '|' : 'auto')

  const existingKeys = new Set<string>()
  for (const item of existingItems) {
    // Check primary key value of each existing item (and email/keyCode fallbacks)
    const primaryExisting = primaryField ? readItemFieldValue(item, primaryField.key).trim() : ''
    if (primaryExisting) {
      existingKeys.add(primaryExisting.toLowerCase())
    }
    if (item.email?.trim() && primaryField?.key === 'email') {
      existingKeys.add(item.email.trim().toLowerCase())
    }
    if (item.keyCode?.trim() && primaryField?.key === 'keyCode') {
      existingKeys.add(item.keyCode.trim().toLowerCase())
    }
  }

  const seenInBatch = new Set<string>()
  const lines = rawText.split(/\r?\n/)
  const results: ParsedBulkRow[] = []

  lines.forEach((raw, idx) => {
    const trimmed = raw.trim()
    if (!trimmed) return

    const parts = splitFormattedLine(trimmed, delimiter)
    const fieldValues: Record<string, string> = {}
    fields.forEach((field, colIdx) => {
      const val = parts[colIdx]?.trim()
      if (val) {
        fieldValues[field.key] = val
      }
    })

    const extraNote = parts.slice(fields.length).filter(Boolean).join(' | ') || undefined
    const primaryValue = primaryField ? (fieldValues[primaryField.key] ?? '') : parts[0] ?? ''

    const norm = primaryValue.trim().toLowerCase()
    const isDuplicateExisting = norm ? existingKeys.has(norm) : false
    const isDuplicateInBatch = norm ? seenInBatch.has(norm) : false
    if (norm) seenInBatch.add(norm)

    let error: string | undefined
    for (const field of fields) {
      const val = (fieldValues[field.key] ?? '').trim()
      if (field.required && !val) {
        error = `Thiếu ${field.label.toLowerCase()}`
        break
      }
      if (field.key === 'keyCode' && val && val.length < 4) {
        error = 'Mã key quá ngắn'
        break
      }
    }
    if (!error && !primaryValue.trim()) {
      error = `Thiếu ${primaryField?.label.toLowerCase() ?? 'thông tin chính'}`
    }

    results.push({
      lineNumber: idx + 1,
      raw: trimmed,
      primaryValue,
      fieldValues,
      email: fieldValues.email,
      password: fieldValues.password,
      twoFactor: fieldValues.twoFactor,
      recoveryEmail: fieldValues.recoveryEmail,
      keyCode: fieldValues.keyCode,
      planLabel: fieldValues.planLabel,
      note: fieldValues.note || extraNote,
      isDuplicateExisting,
      isDuplicateInBatch,
      error,
    })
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
