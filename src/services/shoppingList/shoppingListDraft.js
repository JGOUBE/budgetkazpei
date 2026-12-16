const DRAFT_PREFIX = "budgetkazpei:shopping-list-draft:"

function storageKey(userId) {
  return `${DRAFT_PREFIX}${String(userId || "anonymous")}`
}

export function loadShoppingListDraft({ userId, storage } = {}) {
  try {
    const key = storageKey(userId)
    const parsed = JSON.parse((storage ?? globalThis.localStorage)?.getItem(key) ?? (!storage ? globalThis.sessionStorage?.getItem(key) : null) ?? "[]")
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveShoppingListDraft({ userId, items = [], storage } = {}) {
  try {
    const target = storage ?? globalThis.localStorage
    if (!target) return false
    const key = storageKey(userId)
    target.setItem(key, JSON.stringify(Array.isArray(items) ? items : []))
    if (!storage) globalThis.sessionStorage?.removeItem(key)
    return true
  } catch {
    return false
  }
}
