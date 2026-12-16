// Report: what the YouTube job has brought in so far (read-only).
import { cert, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) })
const db = getFirestore()
const count = async (q) => (await q.count().get()).data().count
const content = db.collection('content')
for (const t of ['movie', 'standup', 'short']) console.log(`T\t${t}\t${await count(content.where('type', '==', t))}\t${await count(content.where('type', '==', t).where('source', '==', 'youtube'))}`)
for (const st of ['ytpending', 'approved', 'rejected', 'review']) console.log(`Q\t${st}\t${await count(db.collection('submissions').where('status', '==', st))}`)
const srcs = await db.collection('youtubeSources').get()
for (const d of srcs.docs) {
  const x = d.data()
  console.log(`S\t${d.id}\t${x.name}\t${x.added || 0}\t${x.backfillDone ? 'done' : 'in progress'}`)
}
const b = (await db.doc('youtubeState/budget').get()).data()
console.log(`B\t${b?.day}\t${b?.reads}\t${b?.writes}`)
