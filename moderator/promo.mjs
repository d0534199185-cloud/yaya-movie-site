// "חודש PRO מתנה ל-25 הנרשמים הראשונים" (owner's decision, 15.12.2026).
// Runs with the moderator every 10 minutes. Signup order = Firebase Auth creation time.
// Progress lives in promos/first25 (admin only): { active, limit, months, given: [uid], done }.
// Progress also holds `candidates` (next in line) and `declined`. The job never grants PRO itself:
// the admin approves each gift in the app (owner's decision), which adds `months` to pro/{uid} (plan "gift").
import { cert, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { createHash } from 'node:crypto'

// Team accounts never take a slot (stored as SHA-256 of the email, so the emails stay private).
const EXCLUDED = new Set([
  'dd3594cec17d6ebf7260630fe67d14c3ead2234b20a9a0c3a29e423ce4b24900',
  'd791fe4cbcf288bc012b7910155eee57ed15cc68ce6387ac012c54212ede0d45',
  '5904e06eff8bf0346c3068c65c633a534ec83d988238fe80d801603add2d5436',
])
const isTeam = (email) => EXCLUDED.has(createHash('sha256').update((email || '').toLowerCase()).digest('hex'))
const DEFAULTS = { active: true, limit: 25, months: 1, given: [], declined: [], candidates: [], done: false }

initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) })
const db = getFirestore()
const ref = db.doc('promos/first25')

const snap = await ref.get()
const promo = { ...DEFAULTS, ...(snap.exists ? snap.data() : {}) }
if (!snap.exists) await ref.set({ ...DEFAULTS, startedAt: FieldValue.serverTimestamp() })
if (!promo.active || promo.done) {
  console.log(`promo first25: ${promo.done ? 'done' : 'off'} (${promo.given.length}/${promo.limit})`)
  process.exit(0)
}

// All accounts, oldest first.
const users = []
let pageToken
do {
  const page = await getAuth().listUsers(1000, pageToken)
  users.push(...page.users)
  pageToken = page.pageToken
} while (pageToken)
users.sort((a, b) => Date.parse(a.metadata.creationTime) - Date.parse(b.metadata.creationTime))
const eligible = users.filter((u) => !isTeam(u.email)).slice(0, promo.limit)

// Owner's decision (15.12.2026, 20:03): nobody gets PRO without the owner's approval.
// This job only lists who is next in line; the admin approves each gift in the app.
const given = new Set(promo.given)
const declined = new Set(promo.declined || [])
const slots = Math.max(0, promo.limit - given.size)
const candidates = users
  .filter((u) => !isTeam(u.email))
  .slice(0, promo.limit + declined.size)
  .filter((u) => !given.has(u.uid) && !declined.has(u.uid))
  .slice(0, slots)
  .map((u) => ({ uid: u.uid, joinedAt: u.metadata.creationTime }))
await ref.update({ candidates, checkedAt: FieldValue.serverTimestamp() })
console.log(`promo first25: ${given.size}/${promo.limit} given, ${candidates.length} waiting for the owner's approval`)
