// A compact list of all content (searchIndex/part<N>), so the app can search and list
// thousands of items with 2–3 reads instead of one read per item (Firestore free plan).
// Each part holds a JSON string of short entries:
//   { i: id, t: title, y: type, c: comedianId, p: poster (not for YouTube – derived from the id),
//     v: provider, s: video status, g: category, a: access, d: Drive file id }
// The YouTube job appends what it adds; a full rebuild runs once a day (catches edits and
// deletions made in the app).
import { FieldValue } from 'firebase-admin/firestore'

const PART_BYTES = 700_000

export function entryOf(id, d) {
  const e = { i: id, t: d.title || '', y: d.type || '' }
  if (d.comedianId) e.c = d.comedianId
  const prov = d.video?.provider
  if (prov) e.v = prov
  if (prov !== 'youtube' && d.poster) e.p = d.poster
  if (d.video?.status && d.video.status !== 'ready') e.s = d.video.status
  if (!d.video?.status) e.s = 'none'
  if (d.category && d.type !== 'short') e.g = d.category
  if (d.access && d.access !== 'free') e.a = d.access
  if (d.video?.driveId) e.d = d.video.driveId
  return e
}

function split(entries) {
  const parts = []
  let cur = []
  let size = 2
  for (const e of entries) {
    const n = JSON.stringify(e).length + 1
    if (size + n > PART_BYTES && cur.length) {
      parts.push(cur)
      cur = []
      size = 2
    }
    cur.push(e)
    size += n
  }
  parts.push(cur)
  return parts
}

async function writeParts(db, parts, oldCount) {
  const batch = db.batch()
  parts.forEach((p, k) => batch.set(db.doc(`searchIndex/part${k}`), { data: JSON.stringify(p), count: p.length }))
  for (let k = parts.length; k < oldCount; k++) batch.delete(db.doc(`searchIndex/part${k}`))
  batch.set(
    db.doc('searchIndex/meta'),
    { parts: parts.length, total: parts.reduce((n, p) => n + p.length, 0), updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  )
  await batch.commit()
  return parts.length + 1
}

/** Adds entries to the end of the index. Returns { reads, writes }. */
export async function appendToIndex(db, entries) {
  if (!entries.length) return { reads: 0, writes: 0 }
  const meta = (await db.doc('searchIndex/meta').get()).data()
  if (!meta?.parts) return { reads: 1, writes: 0 } // no index yet: the daily rebuild creates it
  const last = meta.parts - 1
  const lastDoc = (await db.doc(`searchIndex/part${last}`).get()).data()
  const tail = lastDoc ? JSON.parse(lastDoc.data) : []
  const seen = new Set(tail.map((e) => e.i))
  const parts = split([...tail, ...entries.filter((e) => !seen.has(e.i))])
  const batch = db.batch()
  parts.forEach((p, k) => batch.set(db.doc(`searchIndex/part${last + k}`), { data: JSON.stringify(p), count: p.length }))
  batch.set(
    db.doc('searchIndex/meta'),
    { parts: last + parts.length, total: FieldValue.increment(entries.length), updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  )
  await batch.commit()
  return { reads: 2, writes: parts.length + 1 }
}

/** Rebuilds the whole index from the content collection (one read per item). */
export async function rebuildIndex(db) {
  const meta = (await db.doc('searchIndex/meta').get()).data()
  const snap = await db.collection('content').select('title', 'type', 'comedianId', 'video', 'poster', 'category', 'access').get()
  const entries = snap.docs.map((d) => entryOf(d.id, d.data()))
  entries.sort((a, b) => a.t.localeCompare(b.t, 'he'))
  const writes = await writeParts(db, split(entries), meta?.parts || 0)
  await db.doc('searchIndex/meta').set({ rebuiltAt: FieldValue.serverTimestamp() }, { merge: true })
  return { reads: snap.size + 1, writes: writes + 1, total: entries.length }
}
