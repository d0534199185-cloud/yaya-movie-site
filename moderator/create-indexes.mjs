// One-off: creates the Firestore composite indexes the app's paged queries need.
// Safe to run again (existing indexes are skipped).
import { cert, initializeApp } from 'firebase-admin/app'

const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
const app = initializeApp({ credential: cert(sa) })
const { access_token: token } = await app.options.credential.getAccessToken()
const base = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/collectionGroups`

const WANTED = [
  ['content', [['type', 'ASCENDING'], ['createdAt', 'DESCENDING']]],
  ['content', [['comedianId', 'ASCENDING'], ['createdAt', 'DESCENDING']]],
  ['content', [['comedianId', 'ASCENDING'], ['type', 'ASCENDING'], ['createdAt', 'DESCENDING']]],
]

const key = (fields) => fields.map(([f, o]) => `${f}:${o}`).join(',')
for (const group of new Set(WANTED.map(([g]) => g))) {
  const res = await fetch(`${base}/${group}/indexes`, { headers: { Authorization: `Bearer ${token}` } })
  const json = await res.json()
  if (!res.ok) throw new Error(`list indexes: ${res.status} ${JSON.stringify(json.error)}`)
  const have = new Set(
    (json.indexes || []).map((ix) => key(ix.fields.filter((f) => f.fieldPath !== '__name__').map((f) => [f.fieldPath, f.order]))),
  )
  for (const [g, fields] of WANTED.filter(([g]) => g === group)) {
    if (have.has(key(fields))) {
      console.log(`index exists: ${g} ${key(fields)}`)
      continue
    }
    const r = await fetch(`${base}/${g}/indexes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ queryScope: 'COLLECTION', fields: fields.map(([fieldPath, order]) => ({ fieldPath, order })) }),
    })
    const out = await r.json()
    console.log(r.ok ? `index creating: ${g} ${key(fields)}` : `index FAILED: ${g} ${key(fields)} ${r.status} ${JSON.stringify(out.error)}`)
  }
}
