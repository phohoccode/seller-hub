import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from '@/components/ui'
import type { BackupPayload } from '@/types/seller'
import {
  decryptSyncPayload,
  deriveSyncCredentials,
  encryptSyncPayload,
  generateSyncKey,
  getDeviceLabel,
  normalizeSyncKey,
} from '@/utils/syncCrypto'

const STORAGE_KEY = 'sellerhub.cloudSync.v1'
const SYNC_ENDPOINT = '/api/sync'
const AUTO_PUSH_DEBOUNCE_MS = 2500
const POLL_INTERVAL_MS = 60_000

export type CloudSyncStatus =
  | 'unconfigured'
  | 'idle'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'conflict'
  | 'error'

export interface CloudSyncConflict {
  serverRevision: number
  serverUpdatedAt: string
  serverDeviceLabel: string
}

interface StoredSyncConfig {
  syncKey: string
  autoSync: boolean
  lastSyncedRevision: number
  lastSyncedAt: string | null
  lastRemoteDevice: string | null
  dirty: boolean
}

const DEFAULT_CONFIG: StoredSyncConfig = {
  syncKey: '',
  autoSync: true,
  lastSyncedRevision: 0,
  lastSyncedAt: null,
  lastRemoteDevice: null,
  dirty: false,
}

function loadSyncConfig(): StoredSyncConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_CONFIG
    const parsed = JSON.parse(raw) as Partial<StoredSyncConfig>
    return {
      syncKey: typeof parsed.syncKey === 'string' ? parsed.syncKey : '',
      autoSync: parsed.autoSync !== false,
      lastSyncedRevision:
        typeof parsed.lastSyncedRevision === 'number' && parsed.lastSyncedRevision >= 0
          ? parsed.lastSyncedRevision
          : 0,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
      lastRemoteDevice: typeof parsed.lastRemoteDevice === 'string' ? parsed.lastRemoteDevice : null,
      dirty: Boolean(parsed.dirty),
    }
  } catch {
    return DEFAULT_CONFIG
  }
}

function saveSyncConfig(cfg: StoredSyncConfig) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg))
  } catch {
    // Ignore storage quota errors
  }
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const ct = res.headers.get('content-type') ?? ''
  if (!ct.includes('application/json')) {
    throw new Error(
      'API đồng bộ (/api/sync) chỉ khả dụng trên Cloudflare Pages (sh.phodev.xyz) hoặc wrangler pages dev.',
    )
  }
  return (await res.json()) as T
}

interface SyncGetMetaResponse {
  exists: boolean
  revision: number
  updatedAt?: string
  deviceLabel?: string
  byteLength?: number
  error?: string
  message?: string
}

interface SyncGetFullResponse extends SyncGetMetaResponse {
  ciphertext?: string
  iv?: string
  salt?: string
}

interface SyncPutResponse {
  ok?: boolean
  revision?: number
  updatedAt?: string
  deviceLabel?: string
  error?: string
  message?: string
  serverRevision?: number
  serverUpdatedAt?: string
  serverDeviceLabel?: string
}

export function useCloudSync({
  loading,
  localMutationSeq,
  exportSnapshot,
  applyCloudSnapshot,
}: {
  loading: boolean
  localMutationSeq: number
  exportSnapshot: () => Promise<BackupPayload>
  applyCloudSnapshot: (payload: BackupPayload) => Promise<void>
}) {
  const [config, setConfig] = useState<StoredSyncConfig>(() => loadSyncConfig())
  const [status, setStatus] = useState<CloudSyncStatus>(() => {
    const initial = loadSyncConfig()
    if (!initial.syncKey) return 'unconfigured'
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline'
    return initial.lastSyncedAt ? 'synced' : 'idle'
  })
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [conflict, setConflict] = useState<CloudSyncConflict | null>(null)

  const configRef = useRef(config)
  configRef.current = config
  const inFlightRef = useRef(false)
  const prevMutationSeqRef = useRef(localMutationSeq)

  const commitConfig = useCallback((updater: (prev: StoredSyncConfig) => StoredSyncConfig) => {
    setConfig((prev) => {
      const next = updater(prev)
      configRef.current = next
      saveSyncConfig(next)
      return next
    })
  }, [])

  const pullFullFromCloud = useCallback(
    async (syncKey: string, silent = false): Promise<'pulled' | 'empty' | 'error'> => {
      const creds = await deriveSyncCredentials(syncKey)
      const res = await fetch(SYNC_ENDPOINT, {
        method: 'GET',
        cache: 'no-store',
        headers: {
          'X-Sync-Vault': creds.vaultId,
          'X-Sync-Auth': creds.authToken,
        },
      })

      const data = await parseJsonResponse<SyncGetFullResponse>(res)
      if (!res.ok) {
        throw new Error(data.message || `Lỗi tải dữ liệu Cloud (${res.status}).`)
      }

      if (!data.exists || !data.ciphertext || !data.iv || !data.salt) {
        return 'empty'
      }

      const payload = await decryptSyncPayload(syncKey, {
        ciphertext: data.ciphertext,
        iv: data.iv,
        salt: data.salt,
      })

      await applyCloudSnapshot(payload)
      const nowIso = new Date().toISOString()
      commitConfig((prev) => ({
        ...prev,
        syncKey,
        lastSyncedRevision: data.revision,
        lastSyncedAt: data.updatedAt ?? nowIso,
        lastRemoteDevice: data.deviceLabel ?? null,
        dirty: false,
      }))
      setConflict(null)
      setErrorMessage(null)
      setStatus('synced')
      if (!silent) {
        toast.success(`Đã đồng bộ bản mới nhất từ Cloud (v${data.revision}).`)
      }
      return 'pulled'
    },
    [applyCloudSnapshot, commitConfig],
  )

  const pushToCloud = useCallback(
    async (
      syncKey: string,
      options: { baseRevision: number; force?: boolean; silent?: boolean },
    ): Promise<'pushed' | 'conflict'> => {
      const creds = await deriveSyncCredentials(syncKey)
      const snapshot = await exportSnapshot()
      const encrypted = await encryptSyncPayload(syncKey, snapshot)

      const res = await fetch(SYNC_ENDPOINT, {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'X-Sync-Vault': creds.vaultId,
          'X-Sync-Auth': creds.authToken,
        },
        body: JSON.stringify({
          baseRevision: options.baseRevision,
          force: Boolean(options.force),
          deviceLabel: getDeviceLabel(),
          ...encrypted,
        }),
      })

      const data = await parseJsonResponse<SyncPutResponse>(res)
      if (res.status === 409 && data.error === 'conflict') {
        const conflictInfo: CloudSyncConflict = {
          serverRevision: data.serverRevision ?? 0,
          serverUpdatedAt: data.serverUpdatedAt ?? new Date().toISOString(),
          serverDeviceLabel: data.serverDeviceLabel ?? 'Thiết bị khác',
        }
        setConflict(conflictInfo)
        setStatus('conflict')
        setErrorMessage(null)
        if (!options.silent) {
          toast.error('Phát hiện bản mới hơn trên mạng — chọn cách xử lý trong Cài đặt.')
        }
        return 'conflict'
      }

      if (!res.ok || !data.ok) {
        throw new Error(data.message || `Lỗi đẩy dữ liệu lên Cloud (${res.status}).`)
      }

      commitConfig((prev) => ({
        ...prev,
        syncKey,
        lastSyncedRevision: data.revision ?? prev.lastSyncedRevision + 1,
        lastSyncedAt: data.updatedAt ?? new Date().toISOString(),
        lastRemoteDevice: data.deviceLabel ?? getDeviceLabel(),
        dirty: false,
      }))
      setConflict(null)
      setErrorMessage(null)
      setStatus('synced')
      if (!options.silent) {
        toast.success(`Đã đẩy bản đồng bộ lên Cloud (v${data.revision ?? 1}).`)
      }
      return 'pushed'
    },
    [commitConfig, exportSnapshot],
  )

  /**
   * Smart two-way sync:
   * - Checks remote metadata first (lightweight).
   * - If remote is newer AND local is clean -> pull remote automatically.
   * - If remote is newer AND local is dirty -> raise Conflict for user choice.
   * - If local is dirty (or remote is empty) -> push local with optimistic lock.
   */
  const runSync = useCallback(
    async (options?: { silent?: boolean; forceCheck?: boolean }) => {
      const cfg = configRef.current
      if (!cfg.syncKey) {
        setStatus('unconfigured')
        return
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setStatus('offline')
        return
      }
      if (inFlightRef.current) return
      inFlightRef.current = true
      setStatus('syncing')
      setErrorMessage(null)

      try {
        const creds = await deriveSyncCredentials(cfg.syncKey)
        const metaRes = await fetch(`${SYNC_ENDPOINT}?meta=1`, {
          method: 'GET',
          cache: 'no-store',
          headers: {
            'X-Sync-Vault': creds.vaultId,
            'X-Sync-Auth': creds.authToken,
          },
        })
        const meta = await parseJsonResponse<SyncGetMetaResponse>(metaRes)
        if (!metaRes.ok) {
          throw new Error(meta.message || `Lỗi kiểm tra Cloud (${metaRes.status}).`)
        }

        const remoteRev = meta.exists ? meta.revision : 0
        const localRev = cfg.lastSyncedRevision
        const isDirty = cfg.dirty

        if (meta.exists && remoteRev > localRev) {
          if (isDirty) {
            setConflict({
              serverRevision: remoteRev,
              serverUpdatedAt: meta.updatedAt ?? new Date().toISOString(),
              serverDeviceLabel: meta.deviceLabel ?? 'Thiết bị khác',
            })
            setStatus('conflict')
            if (!options?.silent) {
        toast.error('Dữ liệu trên máy và bản lưu trên mạng đều thay đổi — hãy chọn bản muốn giữ.')
            }
            return
          }
          await pullFullFromCloud(cfg.syncKey, options?.silent ?? true)
          return
        }

        if (!meta.exists || isDirty) {
          await pushToCloud(cfg.syncKey, {
            baseRevision: remoteRev,
            silent: options?.silent ?? true,
          })
          return
        }

        // Already up to date
        commitConfig((prev) => ({
          ...prev,
          lastSyncedRevision: remoteRev,
          lastSyncedAt: meta.updatedAt ?? prev.lastSyncedAt ?? new Date().toISOString(),
          lastRemoteDevice: meta.deviceLabel ?? prev.lastRemoteDevice,
          dirty: false,
        }))
        setConflict(null)
        setStatus('synced')
        if (!options?.silent) {
          toast.success(`Dữ liệu đã đồng bộ mới nhất (v${remoteRev}).`)
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Lỗi kết nối đồng bộ Cloud.'
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setStatus('offline')
          setErrorMessage(null)
        } else {
          setStatus('error')
          setErrorMessage(msg)
          if (!options?.silent) {
            toast.error(msg)
          }
        }
      } finally {
        inFlightRef.current = false
      }
    },
    [commitConfig, pullFullFromCloud, pushToCloud],
  )

  /**
   * Connect a new or existing Sync Key:
   * - If a vault already exists on Cloud for that key -> immediately pull & restore it.
   * - If no vault exists yet -> encrypt & push local data as revision 1.
   */
  const connectSyncKey = useCallback(
    async (rawKey: string) => {
      const normalized = normalizeSyncKey(rawKey)
      if (normalized.length < 8) {
        toast.error('Mã đồng bộ phải dài tối thiểu 8 ký tự.')
        return false
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        toast.error('Cần có kết nối Internet để kích hoạt đồng bộ Cloud.')
        return false
      }
      if (inFlightRef.current) return false
      inFlightRef.current = true
      setStatus('syncing')
      setErrorMessage(null)
      setConflict(null)

      try {
        const creds = await deriveSyncCredentials(normalized)
        const metaRes = await fetch(`${SYNC_ENDPOINT}?meta=1`, {
          method: 'GET',
          cache: 'no-store',
          headers: {
            'X-Sync-Vault': creds.vaultId,
            'X-Sync-Auth': creds.authToken,
          },
        })
        const meta = await parseJsonResponse<SyncGetMetaResponse>(metaRes)
        if (!metaRes.ok) {
          throw new Error(meta.message || `Không thể kết nối Cloud (${metaRes.status}).`)
        }

        if (meta.exists) {
          commitConfig((prev) => ({
            ...prev,
            syncKey: normalized,
            autoSync: true,
            dirty: false,
          }))
          await pullFullFromCloud(normalized, false)
        } else {
          commitConfig((prev) => ({
            ...prev,
            syncKey: normalized,
            autoSync: true,
            lastSyncedRevision: 0,
            dirty: true,
          }))
          await pushToCloud(normalized, { baseRevision: 0, force: true, silent: false })
        }
        return true
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không thể kích hoạt đồng bộ Cloud.'
        setStatus(configRef.current.syncKey ? 'error' : 'unconfigured')
        setErrorMessage(msg)
        toast.error(msg)
        return false
      } finally {
        inFlightRef.current = false
      }
    },
    [commitConfig, pullFullFromCloud, pushToCloud],
  )

  const resolveConflict = useCallback(
    async (strategy: 'pull' | 'push') => {
      const cfg = configRef.current
      if (!cfg.syncKey || inFlightRef.current) return
      inFlightRef.current = true
      setStatus('syncing')
      setErrorMessage(null)
      try {
        if (strategy === 'pull') {
          await pullFullFromCloud(cfg.syncKey, false)
        } else {
          await pushToCloud(cfg.syncKey, {
            baseRevision: conflict?.serverRevision ?? cfg.lastSyncedRevision,
            force: true,
            silent: false,
          })
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không thể xử lý xung đột đồng bộ.'
        setStatus('error')
        setErrorMessage(msg)
        toast.error(msg)
      } finally {
        inFlightRef.current = false
      }
    },
    [conflict?.serverRevision, pullFullFromCloud, pushToCloud],
  )

  const setAutoSync = useCallback(
    (enabled: boolean) => {
      commitConfig((prev) => ({ ...prev, autoSync: enabled }))
    },
    [commitConfig],
  )

  const disconnectSync = useCallback(() => {
    setConflict(null)
    setErrorMessage(null)
    setStatus('unconfigured')
    commitConfig(() => DEFAULT_CONFIG)
    toast.success('Đã ngắt kết nối đồng bộ Cloud trên thiết bị này.')
  }, [commitConfig])

  const deleteCloudVault = useCallback(async () => {
    const cfg = configRef.current
    if (!cfg.syncKey) return
    try {
      const creds = await deriveSyncCredentials(cfg.syncKey)
      const res = await fetch(SYNC_ENDPOINT, {
        method: 'DELETE',
        cache: 'no-store',
        headers: {
          'X-Sync-Vault': creds.vaultId,
          'X-Sync-Auth': creds.authToken,
        },
      })
      if (!res.ok) {
        const data = await parseJsonResponse<{ message?: string }>(res)
        throw new Error(data.message || 'Không thể xóa bản lưu trên Cloud.')
      }
      setConflict(null)
      setErrorMessage(null)
      setStatus('unconfigured')
      commitConfig(() => DEFAULT_CONFIG)
      toast.success('Đã xóa dữ liệu lưu trên đám mây và tắt đồng bộ.')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi xóa dữ liệu Cloud.'
      toast.error(msg)
    }
  }, [commitConfig])

  // 1. Track local store mutations -> mark dirty & schedule debounced auto-push (2.5s)
  useEffect(() => {
    if (loading) return
    if (localMutationSeq === prevMutationSeqRef.current) return
    prevMutationSeqRef.current = localMutationSeq

    const cfg = configRef.current
    if (!cfg.syncKey) return

    commitConfig((prev) => (prev.dirty ? prev : { ...prev, dirty: true }))

    if (!cfg.autoSync) return
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline')
      return
    }

    const timer = window.setTimeout(() => {
      void runSync({ silent: true })
    }, AUTO_PUSH_DEBOUNCE_MS)

    return () => window.clearTimeout(timer)
  }, [loading, localMutationSeq, commitConfig, runSync])

  // 2. Initial sync once store finishes loading
  const didInitialSyncRef = useRef(false)
  useEffect(() => {
    if (loading || didInitialSyncRef.current) return
    didInitialSyncRef.current = true
    if (configRef.current.syncKey && configRef.current.autoSync) {
      void runSync({ silent: true })
    }
  }, [loading, runSync])

  // 3. Auto-pull on tab focus / visibilitychange, reconnect online, and 60s lightweight poll
  useEffect(() => {
    if (loading || !config.syncKey || !config.autoSync) return

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runSync({ silent: true })
      }
    }
    const onOnline = () => {
      void runSync({ silent: true })
    }
    const onOffline = () => {
      setStatus('offline')
    }

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void runSync({ silent: true })
      }
    }, POLL_INTERVAL_MS)

    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      window.clearInterval(interval)
    }
  }, [loading, config.syncKey, config.autoSync, runSync])

  return {
    configured: Boolean(config.syncKey),
    syncKey: config.syncKey,
    autoSync: config.autoSync,
    status,
    revision: config.lastSyncedRevision,
    lastSyncedAt: config.lastSyncedAt,
    lastRemoteDevice: config.lastRemoteDevice,
    dirty: config.dirty,
    conflict,
    errorMessage,
    generateNewKey: generateSyncKey,
    connectSyncKey,
    syncNow: () => runSync({ silent: false, forceCheck: true }),
    resolveConflict,
    setAutoSync,
    disconnectSync,
    deleteCloudVault,
  }
}

export type CloudSyncController = ReturnType<typeof useCloudSync>
