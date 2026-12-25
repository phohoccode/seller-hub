import type {
  AccountFieldDef,
  AccountFieldType,
  AccountFormatPresetId,
  AccountImportDelimiter,
  InventoryItem,
  ProductCategory,
  ProductKind,
} from '@/types/seller'

export const ACCOUNT_FIELD_TYPE_LABELS: Record<AccountFieldType, string> = {
  text: 'Văn bản',
  secret: 'Mật khẩu / Ẩn',
  '2fa': 'Mã 2FA (TOTP)',
  url: 'Link / URL',
  multiline: 'Token / Chuỗi dài',
}

export const IMPORT_DELIMITER_OPTIONS: Array<{
  value: AccountImportDelimiter
  label: string
}> = [
  { value: 'auto', label: 'Tự nhận diện (| : ; Tab)' },
  { value: '|', label: 'Dấu gạch đứng ( | )' },
  { value: ':', label: 'Dấu hai chấm ( : )' },
  { value: ';', label: 'Dấu chấm phẩy ( ; )' },
  { value: '\t', label: 'Tab' },
  { value: ',', label: 'Dấu phẩy ( , )' },
]

export const BUILTIN_FIELD_LIBRARY: Array<Omit<AccountFieldDef, 'id'>> = [
  {
    key: 'email',
    label: 'Email đăng nhập',
    type: 'text',
    required: true,
    isPrimary: true,
    placeholder: 'user@domain.com',
  },
  {
    key: 'username',
    label: 'Username',
    type: 'text',
    required: true,
    isPrimary: true,
    placeholder: 'player_name123',
  },
  {
    key: 'password',
    label: 'Mật khẩu',
    type: 'secret',
    required: true,
    placeholder: 'Mật khẩu tài khoản',
  },
  {
    key: 'twoFactor',
    label: 'Mã bí mật 2FA',
    type: '2fa',
    placeholder: 'JBSWY3DPEHPK3PXP',
  },
  {
    key: 'recoveryEmail',
    label: 'Mail khôi phục',
    type: 'text',
    placeholder: 'recovery@mail.com',
  },
  {
    key: 'pin',
    label: 'Mã PIN',
    type: 'secret',
    placeholder: '1234',
  },
  {
    key: 'profile',
    label: 'Profile / Slot',
    type: 'text',
    placeholder: 'Profile 1 / Slot A',
  },
  {
    key: 'region',
    label: 'Server / Khu vực',
    type: 'text',
    placeholder: 'VN / US / Global',
  },
  {
    key: 'token',
    label: 'Cookie / Token',
    type: 'multiline',
    placeholder: 'eyJ... hoặc cookie string',
  },
  {
    key: 'link',
    label: 'Link kích hoạt / Invite',
    type: 'url',
    required: true,
    isPrimary: true,
    placeholder: 'https://...',
  },
  {
    key: 'keyCode',
    label: 'Mã Key',
    type: 'text',
    required: true,
    isPrimary: true,
    placeholder: 'GEMPRO-2026-XXXX-YYYY',
  },
  {
    key: 'planLabel',
    label: 'Tên gói',
    type: 'text',
    placeholder: 'Pro 12 tháng / VIP',
  },
  {
    key: 'backupCodes',
    label: 'Mã dự phòng',
    type: 'multiline',
    placeholder: 'Mã backup / recovery codes',
  },
]

const LIBRARY_BY_KEY = new Map(BUILTIN_FIELD_LIBRARY.map((f) => [f.key, f]))

export function clonePresetFields(keys: string[], overrides?: Record<string, Partial<AccountFieldDef>>): AccountFieldDef[] {
  return keys.map((key, idx) => {
    const base = LIBRARY_BY_KEY.get(key)
    const ov = overrides?.[key]
    return {
      id: `fld_${key}_${idx + 1}`,
      key,
      label: ov?.label ?? base?.label ?? key,
      type: ov?.type ?? base?.type ?? 'text',
      required: ov?.required ?? base?.required ?? false,
      isPrimary: ov?.isPrimary ?? (idx === 0),
      placeholder: ov?.placeholder ?? base?.placeholder,
    }
  })
}

export interface AccountFormatPreset {
  id: AccountFormatPresetId
  label: string
  description: string
  kind: ProductKind
  defaultSlots: number
  importDelimiter: AccountImportDelimiter
  fields: AccountFieldDef[]
}

export const ACCOUNT_FORMAT_PRESETS: AccountFormatPreset[] = [
  {
    id: 'mail_2fa',
    label: 'Tài khoản Email + 2FA',
    description: 'Email | Mật khẩu | Mã 2FA | Mail khôi phục',
    kind: 'account',
    defaultSlots: 1,
    importDelimiter: 'auto',
    fields: clonePresetFields(['email', 'password', 'twoFactor', 'recoveryEmail'], {
      email: { required: true, isPrimary: true },
      password: { required: true, isPrimary: false },
    }),
  },
  {
    id: 'username_pass',
    label: 'Username + Mật khẩu (+ 2FA / PIN / Region)',
    description: 'Username | Mật khẩu | 2FA | Mã PIN | Server/Region (Acc Game, VPN, Tool...)',
    kind: 'account',
    defaultSlots: 1,
    importDelimiter: 'auto',
    fields: clonePresetFields(['username', 'password', 'twoFactor', 'pin', 'region'], {
      username: { required: true, isPrimary: true },
      password: { required: true, isPrimary: false },
    }),
  },
  {
    id: 'share_profile',
    label: 'Acc Share / Family / Profile',
    description: 'Email | Mật khẩu | Profile / Slot | Mã PIN (Netflix, Spotify, YouTube Family...)',
    kind: 'account',
    defaultSlots: 5,
    importDelimiter: 'auto',
    fields: clonePresetFields(['email', 'password', 'profile', 'pin'], {
      email: { required: true, isPrimary: true },
      password: { required: true, isPrimary: false },
    }),
  },
  {
    id: 'token_cookie',
    label: 'Cookie / Token / Session',
    description: 'Email / ID | Mật khẩu | Cookie hoặc Token',
    kind: 'account',
    defaultSlots: 1,
    importDelimiter: '|',
    fields: clonePresetFields(['email', 'password', 'token'], {
      email: { label: 'Email / ID', required: true, isPrimary: true },
      password: { required: false, isPrimary: false },
      token: { required: true, isPrimary: false },
    }),
  },
  {
    id: 'link_redeem',
    label: 'Link kích hoạt / Invite / Voucher',
    description: 'Link kích hoạt | Tên gói',
    kind: 'key',
    defaultSlots: 1,
    importDelimiter: '|',
    fields: clonePresetFields(['link', 'planLabel'], {
      link: { required: true, isPrimary: true },
      planLabel: { required: false, isPrimary: false },
    }),
  },
  {
    id: 'key_license',
    label: 'Mã Key / License',
    description: 'Mã Key | Tên gói',
    kind: 'key',
    defaultSlots: 1,
    importDelimiter: '|',
    fields: clonePresetFields(['keyCode', 'planLabel'], {
      keyCode: { required: true, isPrimary: true },
      planLabel: { required: false, isPrimary: false },
    }),
  },
  {
    id: 'service_add_slot',
    label: 'Dịch vụ / Add Slot (Nhận mail khách)',
    description: 'Không nhập sẵn kho — nhận Email khách khi bán để gửi bên thứ 3 lên slot',
    kind: 'service',
    defaultSlots: 1,
    importDelimiter: '|',
    fields: clonePresetFields(['email'], {
      email: {
        label: 'Email cần lên slot',
        required: true,
        isPrimary: true,
        placeholder: 'khachhang@gmail.com',
      },
    }),
  },
  {
    id: 'custom',
    label: 'Tự tùy chỉnh hoàn toàn',
    description: 'Tự thêm, xóa và sắp xếp các trường theo định dạng riêng của bạn',
    kind: 'account',
    defaultSlots: 1,
    importDelimiter: '|',
    fields: clonePresetFields(['username', 'password'], {
      username: { required: true, isPrimary: true },
      password: { required: false, isPrimary: false },
    }),
  },
]

export function getPresetById(id?: string): AccountFormatPreset | undefined {
  return ACCOUNT_FORMAT_PRESETS.find((p) => p.id === id)
}

export function getCategoryFields(
  category?: Pick<ProductCategory, 'kind' | 'fields'> | null,
): AccountFieldDef[] {
  if (category?.fields && category.fields.length > 0) {
    const normalized = category.fields.map((f, idx) => ({
      ...f,
      id: f.id || `fld_${f.key}_${idx}`,
      key: f.key.trim() || `field_${idx + 1}`,
      label: f.label.trim() || f.key,
    }))
    if (!normalized.some((f) => f.isPrimary)) {
      normalized[0] = { ...normalized[0], isPrimary: true }
    }
    return normalized
  }
  const fallbackPreset =
    category?.kind === 'service'
      ? 'service_add_slot'
      : category?.kind === 'key'
        ? 'key_license'
        : 'mail_2fa'
  return getPresetById(fallbackPreset)!.fields.map((f) => ({ ...f }))
}

export function getCategoryImportDelimiter(
  category?: Pick<ProductCategory, 'kind' | 'fields' | 'importDelimiter'> | null,
): AccountImportDelimiter {
  if (category?.importDelimiter) return category.importDelimiter
  const fields = getCategoryFields(category)
  // Avoid breaking URLs (`https://...`) or JSON/cookie tokens on `:` in auto mode
  if (category?.kind === 'key' || fields.some((f) => f.type === 'url' || f.type === 'multiline')) {
    return '|'
  }
  return 'auto'
}

export function splitFormattedLine(line: string, delimiter: AccountImportDelimiter = 'auto'): string[] {
  if (delimiter === '\t') return line.split('\t').map((s) => s.trim())
  if (delimiter === '|' || delimiter === ';' || delimiter === ':' || delimiter === ',') {
    return line.split(delimiter).map((s) => s.trim())
  }
  if (line.includes('|')) return line.split('|').map((s) => s.trim())
  if (line.includes('\t')) return line.split('\t').map((s) => s.trim())
  if (line.includes(';')) return line.split(';').map((s) => s.trim())
  // Avoid splitting URLs like https://... on ':' when ':' is the only punctuation
  if (line.includes(':') && !/^https?:\/\//i.test(line)) {
    return line.split(':').map((s) => s.trim())
  }
  return [line.trim()]
}

export const LEGACY_ITEM_FIELD_KEYS = new Set([
  'email',
  'password',
  'twoFactor',
  'recoveryEmail',
  'keyCode',
  'planLabel',
])

export function readItemFieldValue(item: Partial<InventoryItem>, key: string): string {
  switch (key) {
    case 'email':
      return item.email ?? item.customFields?.email ?? ''
    case 'password':
      return item.password ?? item.customFields?.password ?? ''
    case 'twoFactor':
      return item.twoFactor ?? item.customFields?.twoFactor ?? ''
    case 'recoveryEmail':
      return item.recoveryEmail ?? item.customFields?.recoveryEmail ?? ''
    case 'keyCode':
      return item.keyCode ?? item.customFields?.keyCode ?? ''
    case 'planLabel':
      return item.planLabel ?? item.customFields?.planLabel ?? ''
    case 'note':
      return item.note ?? item.customFields?.note ?? ''
    default:
      return item.customFields?.[key] ?? ''
  }
}

export function buildItemFieldStorage(
  values: Record<string, string | undefined>,
  existingItem?: Partial<InventoryItem>,
): Pick<
  InventoryItem,
  'email' | 'password' | 'twoFactor' | 'recoveryEmail' | 'keyCode' | 'planLabel' | 'customFields'
> {
  const clean = (k: string): string | undefined => {
    const v = values[k]?.trim()
    return v ? v : undefined
  }

  const customFields: Record<string, string> = {}
  if (existingItem?.customFields) {
    for (const [k, v] of Object.entries(existingItem.customFields)) {
      if (v && !LEGACY_ITEM_FIELD_KEYS.has(k) && k !== 'note' && !(k in values)) {
        customFields[k] = v
      }
    }
  }

  for (const [k, raw] of Object.entries(values)) {
    if (LEGACY_ITEM_FIELD_KEYS.has(k) || k === 'note') continue
    const trimmed = raw?.trim()
    if (trimmed) {
      customFields[k] = trimmed
    } else {
      delete customFields[k]
    }
  }

  return {
    email: clean('email'),
    password: clean('password'),
    twoFactor: clean('twoFactor'),
    recoveryEmail: clean('recoveryEmail'),
    keyCode: clean('keyCode'),
    planLabel: clean('planLabel'),
    customFields: Object.keys(customFields).length > 0 ? customFields : undefined,
  }
}

export function getPrimaryFieldDef(category?: Pick<ProductCategory, 'kind' | 'fields'> | null): AccountFieldDef {
  const fields = getCategoryFields(category)
  return fields.find((f) => f.isPrimary) ?? fields[0]
}

export function getItemFieldEntries(
  item: InventoryItem,
  category?: Pick<ProductCategory, 'kind' | 'fields'> | null,
): Array<{ field: AccountFieldDef; value: string }> {
  const fields = getCategoryFields(category)
  const seenKeys = new Set<string>()
  const entries: Array<{ field: AccountFieldDef; value: string }> = []

  for (const field of fields) {
    seenKeys.add(field.key)
    const val = readItemFieldValue(item, field.key).trim()
    if (val) {
      entries.push({ field, value: val })
    }
  }

  // Append any extra populated legacy or custom fields not in current schema
  const extraKeys = [
    ...LEGACY_ITEM_FIELD_KEYS,
    ...Object.keys(item.customFields ?? {}),
  ]
  for (const key of extraKeys) {
    if (seenKeys.has(key)) continue
    seenKeys.add(key)
    const val = readItemFieldValue(item, key).trim()
    if (!val) continue
    const base = LIBRARY_BY_KEY.get(key)
    entries.push({
      field: {
        id: `extra_${key}`,
        key,
        label: base?.label ?? key,
        type: base?.type ?? 'text',
      },
      value: val,
    })
  }

  return entries
}

export function getItemTwoFactorSecret(
  item: InventoryItem,
  category?: Pick<ProductCategory, 'kind' | 'fields'> | null,
): string | undefined {
  if (item.twoFactor?.trim()) return item.twoFactor.trim()
  const fields = getCategoryFields(category)
  for (const f of fields) {
    if (f.type === '2fa') {
      const val = readItemFieldValue(item, f.key).trim()
      if (val) return val
    }
  }
  return undefined
}

export function buildFormatExampleLine(
  fields: AccountFieldDef[],
  delimiter: AccountImportDelimiter = '|',
): string {
  const sep = delimiter === 'auto' ? '|' : delimiter === '\t' ? ' | ' : delimiter
  return fields.map((f) => f.label).join(sep)
}

export function buildFormatPlaceholderLines(
  fields: AccountFieldDef[],
  delimiter: AccountImportDelimiter = '|',
): string {
  const sep = delimiter === 'auto' ? '|' : delimiter === '\t' ? '\t' : delimiter
  const row1 = fields.map((f) => f.placeholder || f.key).join(sep)
  return row1
}

export function buildDefaultDeliveryTemplate(
  fields: AccountFieldDef[],
  kind: ProductKind = 'account',
): string {
  if (kind === 'service') {
    return '✅ Đã lên slot {{product}} cho {{customerName}}:\n• Email đã nâng cấp: {{email}}\n• Bảo hành đến: {{customerExpiry}}\n👉 Bạn kiểm tra lại tài khoản giúp shop nhé!'
  }
  const header =
    kind === 'key'
      ? '✨ Thông tin {{product}} của {{customerName}}:'
      : '✅ Thông tin {{product}} của {{customerName}}:'
  const lines = fields.map((f) => `• ${f.label}: {{${f.key}}}`)
  lines.push('• Bảo hành đến: {{customerExpiry}}')
  return `${header}\n${lines.join('\n')}`
}

export function slugifyFieldKey(label: string, existingKeys: Set<string>): string {
  const normalized = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9\s_]/g, ' ')
    .trim()
    .split(/[\s_]+/)
    .filter(Boolean)

  let base =
    normalized.length === 0
      ? 'field'
      : normalized
          .map((word, idx) =>
            idx === 0
              ? word.toLowerCase()
              : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
          )
          .join('')

  if (!/^[a-zA-Z]/.test(base)) {
    base = `f_${base}`
  }

  let candidate = base
  let counter = 2
  while (existingKeys.has(candidate)) {
    candidate = `${base}${counter}`
    counter++
  }
  return candidate
}
