// Device-local conversation only. Never store auth tokens or financial datasets.
export const ADVISOR_SESSION_TTL=24*60*60*1000
export const ADVISOR_HISTORY_LIMIT=20
export const ADVISOR_CONTEXT_LIMIT=6
const PREFIX="budgetkazpei:advisor-session:v1:"
const MAX_BYTES=120000
const memory=new Map()
function storage(){try{return globalThis.localStorage||null}catch{return null}}
function key(id){return PREFIX+String(id)}
function remove(id,store){memory.delete(id);try{store?.removeItem(key(id))}catch{}}
export function clearAdvisorSession(id,store=storage()){if(id)remove(id,store)}
// Explicit sign-out, account change and unauthenticated startup remove other users' data.
export function clearOtherAdvisorSessions(userId=null,store=storage()){
  for(const id of memory.keys())if(id!==userId)memory.delete(id)
  try{for(let i=store.length-1;i>=0;i--){const k=store.key(i);if(k?.startsWith(PREFIX)&&k!==key(userId))store.removeItem(k)}}catch{}
}
function valid(record,now){
  return record?.version===1&&Number.isFinite(record.expiresAt)&&record.expiresAt>now&&record.expiresAt<=now+ADVISOR_SESSION_TTL&&Array.isArray(record.history)&&record.history.length>0&&record.history.every(h=>h&&typeof h.question==="string"&&typeof h.answer==="string"&&typeof h.createdAt==="string")
}
export function readAdvisorSession(id,store=storage(),now=Date.now()){
  if(!id)return []
  let value
  try{if(store){const raw=store.getItem(key(id));if(raw&&raw.length<=MAX_BYTES)value=JSON.parse(raw);else if(!raw){memory.delete(id);return []}}else value=memory.get(id)}catch{value=memory.get(id)}
  if(!valid(value,now)){remove(id,store);return []}
  return value.history.slice(0,ADVISOR_HISTORY_LIMIT)
}
export function saveAdvisorSession(id,history,store=storage(),now=Date.now()){
  if(!id)return
  const rows=Array.isArray(history)?history.slice(0,ADVISOR_HISTORY_LIMIT):[]
  const newest=Date.parse(rows[0]?.createdAt||"")
  const expiresAt=newest+ADVISOR_SESSION_TTL
  if(!rows.length||!Number.isFinite(newest)||newest>now||expiresAt<=now){remove(id,store);return}
  const record={version:1,expiresAt,history:rows}
  // Drop oldest exchanges, never truncate the current question or answer.
  let encoded=JSON.stringify(record)
  while(encoded.length>MAX_BYTES&&record.history.length>1){record.history.pop();encoded=JSON.stringify(record)}
  memory.set(id,record)
  try{if(encoded.length<=MAX_BYTES)store?.setItem(key(id),encoded);else store?.removeItem(key(id))}catch{}
}
