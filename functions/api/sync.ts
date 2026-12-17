interface KVNamespaceLike {
  get(key: string, type: 'json'): Promise<unknown>
  put(key: string, value: string): Promise<void>
  delete(key: string): Promise<void>
}

interface Env {
  SELLERHUB_SYNC_KV: KVNamespaceLike
}

interface PagesContext {
  request: Request
  env: Env
}

interface StoredVaultRecord {
  version: 1
  revision: number
  updatedAt: string
  deviceLabel: string
  authHash: string
  ciphertext: string
  iv: string
  salt: string
  byteLength: number
}

interface PutPayload {
  baseRevision?: number
  force?: boolean
  deviceLabel?: string
  ciphertext?: string
  iv?: string
  salt?: string
}

const HEX_64_RE = /^[a-f0-9]{64}$/
const MAX_PAYLOAD_BYTES = 10 * 1024 * 1024 // 10 MiB safety guard (KV limit is 25 MiB)

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}

function parseAuthHeaders(request: Request): { vaultId: string; authToken: string } | null {
  const vaultId = (request.headers.get('X-Sync-Vault') ?? '').trim().toLowerCase()
  const authToken = (request.headers.get('X-Sync-Auth') ?? '').trim().toLowerCase()
  if (!HEX_64_RE.test(vaultId) || !HEX_64_RE.test(authToken)) {
    return null
  }
  return { vaultId, authToken }
}

function sanitizeDeviceLabel(raw: unknown): string {
  if (typeof raw !== 'string') return 'Thiết bị không xác định'
  const cleaned = raw.trim().slice(0, 64)
  return cleaned || 'Thiết bị không xác định'
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: {
      'Cache-Control': 'no-store',
      Allow: 'GET, PUT, DELETE, OPTIONS',
    },
  })
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const { request, env } = context
  if (!env.SELLERHUB_SYNC_KV) {
    return jsonResponse({ error: 'kv_not_bound', message: 'KV namespace chưa được gắn.' }, 503)
  }

  const creds = parseAuthHeaders(request)
  if (!creds) {
    return jsonResponse({ error: 'invalid_headers', message: 'Thiếu hoặc sai định dạng mã đồng bộ.' }, 400)
  }

  const kvKey = `vault:${creds.vaultId}`
  const stored = (await env.SELLERHUB_SYNC_KV.get(kvKey, 'json')) as StoredVaultRecord | null
  if (!stored) {
    return jsonResponse({ exists: false, revision: 0 })
  }

  const expectedHash = await sha256Hex(creds.authToken)
  if (!constantTimeEqual(expectedHash, stored.authHash)) {
    return jsonResponse({ error: 'unauthorized', message: 'Mã đồng bộ không khớp.' }, 403)
  }

  const url = new URL(request.url)
  const metaOnly = url.searchParams.get('meta') === '1'
  if (metaOnly) {
    return jsonResponse({
      exists: true,
      revision: stored.revision,
      updatedAt: stored.updatedAt,
      deviceLabel: stored.deviceLabel,
      byteLength: stored.byteLength,
    })
  }

  return jsonResponse({
    exists: true,
    version: stored.version,
    revision: stored.revision,
    updatedAt: stored.updatedAt,
    deviceLabel: stored.deviceLabel,
    ciphertext: stored.ciphertext,
    iv: stored.iv,
    salt: stored.salt,
    byteLength: stored.byteLength,
  })
}

export async function onRequestPut(context: PagesContext): Promise<Response> {
  const { request, env } = context
  if (!env.SELLERHUB_SYNC_KV) {
    return jsonResponse({ error: 'kv_not_bound', message: 'KV namespace chưa được gắn.' }, 503)
  }

  const creds = parseAuthHeaders(request)
  if (!creds) {
    return jsonResponse({ error: 'invalid_headers', message: 'Thiếu hoặc sai định dạng mã đồng bộ.' }, 400)
  }

  const rawBody = await request.text()
  const byteLength = new TextEncoder().encode(rawBody).byteLength
  if (byteLength > MAX_PAYLOAD_BYTES) {
    return jsonResponse({ error: 'payload_too_large', message: 'Bản đồng bộ vượt quá giới hạn 10MB.' }, 413)
  }

  let body: PutPayload
  try {
    body = JSON.parse(rawBody) as PutPayload
  } catch {
    return jsonResponse({ error: 'invalid_json', message: 'Dữ liệu gửi lên không hợp lệ.' }, 400)
  }

  if (
    typeof body.ciphertext !== 'string' ||
    !body.ciphertext ||
    typeof body.iv !== 'string' ||
    !body.iv ||
    typeof body.salt !== 'string' ||
    !body.salt
  ) {
    return jsonResponse({ error: 'missing_cipher_fields', message: 'Thiếu dữ liệu mã hóa.' }, 400)
  }

  const kvKey = `vault:${creds.vaultId}`
  const existing = (await env.SELLERHUB_SYNC_KV.get(kvKey, 'json')) as StoredVaultRecord | null
  const authHash = await sha256Hex(creds.authToken)

  if (existing) {
    if (!constantTimeEqual(authHash, existing.authHash)) {
      return jsonResponse({ error: 'unauthorized', message: 'Mã đồng bộ không khớp.' }, 403)
    }

    const baseRevision = typeof body.baseRevision === 'number' ? body.baseRevision : 0
    if (!body.force && existing.revision !== baseRevision) {
      return jsonResponse(
        {
          error: 'conflict',
          message: 'Bản trên Cloud đã được cập nhật từ thiết bị khác.',
          serverRevision: existing.revision,
          serverUpdatedAt: existing.updatedAt,
          serverDeviceLabel: existing.deviceLabel,
        },
        409,
      )
    }
  }

  const nextRevision = (existing?.revision ?? 0) + 1
  const updatedAt = new Date().toISOString()
  const deviceLabel = sanitizeDeviceLabel(body.deviceLabel)

  const record: StoredVaultRecord = {
    version: 1,
    revision: nextRevision,
    updatedAt,
    deviceLabel,
    authHash,
    ciphertext: body.ciphertext,
    iv: body.iv,
    salt: body.salt,
    byteLength,
  }

  await env.SELLERHUB_SYNC_KV.put(kvKey, JSON.stringify(record))

  return jsonResponse({
    ok: true,
    revision: nextRevision,
    updatedAt,
    deviceLabel,
  })
}

export async function onRequestDelete(context: PagesContext): Promise<Response> {
  const { request, env } = context
  if (!env.SELLERHUB_SYNC_KV) {
    return jsonResponse({ error: 'kv_not_bound', message: 'KV namespace chưa được gắn.' }, 503)
  }

  const creds = parseAuthHeaders(request)
  if (!creds) {
    return jsonResponse({ error: 'invalid_headers', message: 'Thiếu hoặc sai định dạng mã đồng bộ.' }, 400)
  }

  const kvKey = `vault:${creds.vaultId}`
  const existing = (await env.SELLERHUB_SYNC_KV.get(kvKey, 'json')) as StoredVaultRecord | null
  if (!existing) {
    return jsonResponse({ ok: true, deleted: false })
  }

  const expectedHash = await sha256Hex(creds.authToken)
  if (!constantTimeEqual(expectedHash, existing.authHash)) {
    return jsonResponse({ error: 'unauthorized', message: 'Mã đồng bộ không khớp.' }, 403)
  }

  await env.SELLERHUB_SYNC_KV.delete(kvKey)
  return jsonResponse({ ok: true, deleted: true })
}
