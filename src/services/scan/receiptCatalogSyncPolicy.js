// The paid total and the sum of product lines are not always the same:
 // use the printed article total, or the paid total plus the explicit discount.
 // This is a conservative client-side trigger; the server still verifies ownership,
 // receipt status, individual line confidence, identity and store before publication.
function cents(value) {
  if (value == null || value === "") return null
  const n = Number(String(value).replace(",", "."))
  return Number.isFinite(n) ? Math.round(n * 100) : null
}
export function canSyncBalancedReceiptCatalog(draft = {}, items = []) {
  const debug = draft.parser_debug || {}
  if (draft.is_food_ticket !== true || draft.duplicate_confirmed === true ||
      draft.duplicate_of_receipt_id || !Array.isArray(items) || !items.length) return false
  if (!["budget_ok_articles_ok", "budget_ok_articles_partial"].includes(draft.scan_status)) return false
  if (draft.python_scan_decision?.exploitable === false) return false
  const paid = cents(draft.total_amount)
  const printed = cents(debug.article_total)
  const discount = cents(debug.immediate_discount_total) ?? 0
  if (paid == null || paid <= 0 || discount < 0) return false
  const expected = printed ?? paid + discount
  if (expected <= 0 || Math.abs(expected - discount - paid) > 2) return false
  const values = items.map(i => cents(i.total_price))
  if (values.some(v => v == null || v <= 0)) return false
  if (Math.abs(values.reduce((a,b) => a+b, 0) - expected) > 2) return false
  const delta = cents(debug.unattributed_amount ?? draft.python_scan_decision?.unattributed_amount)
  if (delta != null && Math.abs(delta) > 2) return false
  const declared = Number(draft.declared_items_count ?? draft.expected_items_count ?? 0)
  const counted = Number(draft.counted_quantity ?? 0)
  if (declared > 0 && (!Number.isFinite(counted) || Math.abs(counted - declared) > 0.001)) return false
  return items.some(i => i.needs_review !== true &&
    ["trusted", "user_validated"].includes(i.item_status) &&
    i.eligible_for_courses !== false && Number(i.confidence_score || 0) >= 95)
}
