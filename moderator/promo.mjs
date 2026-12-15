// "חודש PRO מתנה ל-25 הנרשמים הראשונים" (owner's decision, 15.12.2026).
// Runs with the moderator every 10 minutes. Signup order = Firebase Auth creation time.
// Progress lives in promos/first25 (admin only): { active, limit, months, given: [uid], done }.
// Each gift adds `months` to the user's PRO (pro/{uid}, plan "gift"). A user is gifted once.
import { cert, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore'
import { createHash } from 'node:crypto'

// Team accounts never take a slot (stored as SHA-256 of the email, so the emails stay private).
const EXCLUDED = new Set([
  'dd3594cec17d6ebf7260630fe67d14c3ead2234b20a9a0c3a29e423ce4b24900',
  'd791fe4cbcf288bc012b7910155eee57ed15cc68ce6387ac012c54212ede0d45',
  '5904e06eff8bf0346c3068c65c633a534ec83d988238fe80d801603add2d5436',
])
const isTeam = (email) => EXCLUDED.has(createHash('sha256').update((email || '').toLowerCase()).digest('hex'))
const DEFAULTS = { active: true, limit: 25, months: 1, given: [], done: false }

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

const given = new Set(promo.given)
let added = 0
for (const u of eligible) {
  if (given.has(u.uid)) continue
  const proRef = db.doc(`pro/${u.uid}`)
  await db.runTransaction(async (tx) => {
    const cur = await tx.get(proRef)
    const base = Math.max(Date.now(), cur.exists ? cur.data().until?.toMillis?.() ?? 0 : 0)
    const until = new Date(base)
    until.setMonth(until.getMonth() + promo.months)
    tx.set(proRef, { until: Timestamp.fromDate(until), plan: 'gift', updatedAt: FieldValue.serverTimestamp() })
    tx.update(ref, { given: FieldValue.arrayUnion(u.uid) })
  })
  given.add(u.uid)
  added += 1
  console.log(`gift: ${u.uid} (joined ${u.metadata.creationTime})`)
}
const done = given.size >= promo.limit
if (done) await ref.update({ done: true, doneAt: FieldValue.serverTimestamp() })
console.log(`promo first25: +${added}, ${given.size}/${promo.limit}${done ? ' – done' : ''}`)
