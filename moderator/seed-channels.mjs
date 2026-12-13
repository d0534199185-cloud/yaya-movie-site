// One-off: creates the app's starter channels (admin-owned) if they don't exist.
// Run from the Actions tab: "AI moderation" → Run workflow → seed_channels.
import { cert, initializeApp } from 'firebase-admin/app'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'

initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) })
const db = getFirestore()

const CHANNELS = [
  { id: 'yaya-standup-il', name: 'סטנדאפ ישראלי', type: 'standup', bio: 'מופעי סטנדאפ וקטעים מהבמות בישראל.' },
  { id: 'yaya-comedy', name: 'קומדיה', type: 'standup', bio: 'מערכונים, קטעים מצחיקים וקומדיה מכל הסוגים.' },
  { id: 'yaya-family-movies', name: 'סרטי משפחה', type: 'movies', bio: 'סרטים לצפייה עם כל המשפחה.' },
]

for (const c of CHANNELS) {
  const ref = db.collection('comedians').doc(c.id)
  if ((await ref.get()).exists) {
    console.log(`exists: ${c.name}`)
    continue
  }
  await ref.set({
    name: c.name,
    nameLower: c.name.toLowerCase(),
    bio: c.bio,
    photo: null,
    banner: null,
    type: c.type,
    createdAt: FieldValue.serverTimestamp(),
  })
  console.log(`created: ${c.name}`)
}
