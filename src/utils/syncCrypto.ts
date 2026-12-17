import type { BackupPayload } from '@/types/seller'
import { validateBackupPayload } from '@/utils/export'

const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const PBKDF2_ITERATIONS = 120_000

export interface EncryptedSyncBlob {
  ciphertext: string
  iv: string
  salt: string
}

export interface SyncCredentials {
  vaultId: string
  authToken: string
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64)
  const buf = new ArrayBuffer(binary.length)
  const out = new Uint8Array(buf)
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i)
  }
  return out
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

async function deriveAesKey(passphrase: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

/**
 * Generates a high-entropy, human-readable sync passphrase (~80 bits entropy),
 * e.g. SH-A4K9-M2P7-X8R3-Q5W2.
 */
export function generateSyncKey(): string {
  const random = new Uint8Array(16)
  crypto.getRandomValues(random)
  const groups: string[] = []
  for (let g = 0; g < 4; g += 1) {
    let part = ''
    for (let i = 0; i < 4; i += 1) {
      part += KEY_ALPHABET[random[g * 4 + i] % KEY_ALPHABET.length]
    }
    groups.push(part)
  }
  return `SH-${groups.join('-')}`
}

export function normalizeSyncKey(raw: string): string {
  return raw.trim()
}

export async function deriveSyncCredentials(rawKey: string): Promise<SyncCredentials> {
  const key = normalizeSyncKey(rawKey)
  if (key.length < 8) {
    throw new Error('Mã đồng bộ cần tối thiểu 8 ký tự để đảm bảo an toàn.')
  }
  const [vaultId, authToken] = await Promise.all([
    sha256Hex(`sellerhub:sync:vault:v1:${key}`),
    sha256Hex(`sellerhub:sync:auth:v1:${key}`),
  ])
  return { vaultId, authToken }
}

export async function encryptSyncPayload(
  rawKey: string,
  payload: BackupPayload,
): Promise<EncryptedSyncBlob> {
  const key = normalizeSyncKey(rawKey)
  const salt = new Uint8Array(new ArrayBuffer(16))
  const iv = new Uint8Array(new ArrayBuffer(12))
  crypto.getRandomValues(salt)
  crypto.getRandomValues(iv)

  const aesKey = await deriveAesKey(key, salt)
  const plaintext = new TextEncoder().encode(JSON.stringify(payload))
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, plaintext)

  return {
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    iv: bytesToBase64(iv),
    salt: bytesToBase64(salt),
  }
}

export async function decryptSyncPayload(
  rawKey: string,
  blob: EncryptedSyncBlob,
): Promise<BackupPayload> {
  const key = normalizeSyncKey(rawKey)
  try {
    const salt = base64ToBytes(blob.salt)
    const iv = base64ToBytes(blob.iv)
    const ciphertext = base64ToBytes(blob.ciphertext)
    const aesKey = await deriveAesKey(key, salt)
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, ciphertext)
    const text = new TextDecoder().decode(decrypted)
    return validateBackupPayload(JSON.parse(text))
  } catch {
    throw new Error('Không giải mã được bản Cloud — vui lòng kiểm tra lại Mã đồng bộ.')
  }
}

export function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Trình duyệt'
  const ua = navigator.userAgent
  let os = 'Desktop'
  if (/iPhone/i.test(ua)) os = 'iPhone'
  else if (/iPad/i.test(ua)) os = 'iPad'
  else if (/Android/i.test(ua)) os = 'Android'
  else if (/Windows/i.test(ua)) os = 'Windows'
  else if (/Macintosh|Mac OS/i.test(ua)) os = 'macOS'
  else if (/Linux/i.test(ua)) os = 'Linux'

  let browser = 'Browser'
  if (/Edg\//i.test(ua)) browser = 'Edge'
  else if (/OPR\//i.test(ua)) browser = 'Opera'
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome'
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari'
  else if (/Firefox\//i.test(ua)) browser = 'Firefox'

  return `${os} · ${browser}`
}
