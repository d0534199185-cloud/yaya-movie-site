// Diagnostic: lists every catalog item's video source and checks it can be read.
import { cert, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { probeDuration } from './media.mjs'

initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) })
const db = getFirestore()
const snap = await db.collection('content').get()
console.log(`items: ${snap.size}`)
for (const d of snap.docs) {
  const it = d.data()
  const v = it.video || {}
  const url = v.url || ''
  let probe = '-'
  if (v.status === 'ready' && v.provider !== 'tiktok' && url) {
    try {
      const dur = await probeDuration(url)
      probe = `OK ${Math.round(dur || 0)}s`
    } catch (e) {
      probe = `FAIL ${String(e.stderr || e.message).split('\n').filter(Boolean).slice(-1)[0]?.slice(0, 160)}`
    }
  }
  const shown = url.replace(/key=[^&]+/, 'key=***')
  console.log(`${d.id} | ${it.type} | ${it.title} | status=${v.status} provider=${v.provider || '-'} | ${shown.slice(0, 120)} | ${probe}`)
}
