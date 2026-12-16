export const MANUAL_SAVE_METHOD = "manual_save"

export function cloneShoppingListSnapshotItems(items = []) {
  if (!Array.isArray(items)) return []
  return JSON.parse(JSON.stringify(items))
}

export function isShoppingListSnapshotVisible(snapshot, currentTime = Date.now()) {
  const expiresAt = new Date(snapshot?.expiresAt || snapshot?.expires_at || "").getTime()
  return (snapshot?.status || "active") === "active"
    && Number.isFinite(expiresAt)
    && expiresAt > Number(currentTime)
}

// Per-editor serial queue: only one write can be in flight, and the newest
// pending version replaces intermediate versions. Never acknowledge a failed write.
export function createShoppingSnapshotAutosave({ persist, onState = () => {}, onSaved = () => {}, onPending = () => {} }) {
  let pending = null
  let running = null
  let sequence = 0
  function drain() {
    if (running) return running
    running = Promise.resolve().then(async () => {
      while (pending) {
        const job = pending
        onState("saving")
        try {
          const saved = await persist(job.payload)
          if (!saved) throw new Error("snapshot_update_not_saved")
          onSaved(saved, job.signature)
          if (pending?.sequence === job.sequence) {
            pending = null
            onPending(null)
          }
        } catch {
          onState("error")
          return false
        }
      }
      onState("saved")
      return true
    }).finally(() => { running = null })
    return running
  }
  return {
    enqueue(payload, signature) {
      pending = { payload, signature, sequence: ++sequence }
      onPending(pending)
      onState("saving")
      return drain()
    },
    retry: drain,
    hasPending: () => Boolean(pending),
  }
}

function pendingSnapshotKey(userId, id) {
  return "budgetkazpei:shopping-snapshot-pending:" + userId + ":" + id
}
export function readPendingShoppingSnapshot({ userId, id, storage } = {}) {
  if (!userId || !id) return null
  try {
    const key = pendingSnapshotKey(userId,id)
    const row = JSON.parse((storage ?? globalThis.localStorage)?.getItem(key) ?? (!storage ? globalThis.sessionStorage?.getItem(key) : null) ?? "null")
    return Array.isArray(row?.items) ? row.items : null
  } catch { return null }
}
export function writePendingShoppingSnapshot({ userId, id, items, storage } = {}) {
  if (!userId || !id) return false
  try {
    const target = storage ?? globalThis.localStorage
    if (!target) return false
    const key = pendingSnapshotKey(userId,id)
    if (items === null) target.removeItem(key)
    else target.setItem(key,JSON.stringify({items}))
    if (!storage) globalThis.sessionStorage?.removeItem(key)
    return true
  } catch { return false }
}
