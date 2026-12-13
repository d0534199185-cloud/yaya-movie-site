// YAYA MOVIE AI moderator. Runs every few minutes in GitHub Actions.
//  1. Reviews uploads waiting in `submissions` (status "pending") with Gemini:
//     approve → copied to `content` (public); reject → reason shown to the uploader;
//     review → waits for the admin in the panel ("ממתינים").
//  2. Gives a cover picture, taken from the video, to items that have none.
//
// Secrets (GitHub repo settings): FIREBASE_SERVICE_ACCOUNT (JSON), GEMINI_API_KEY.
// Run with --check to only print whether there is work (used to skip installing ffmpeg).
import { cert, initializeApp } from 'firebase-admin/app'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { askGemini, buildPrompt } from './gemini.mjs'
import { coverAt, dataUrlToBuffer, fetchBuffer, sampleVideo } from './media.mjs'

const MAX_PER_RUN = 8
const MAX_ATTEMPTS = 3

initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) })
const db = getFirestore()

const pendingQuery = () => db.collection('submissions').where('status', '==', 'pending').limit(MAX_PER_RUN)
const posterlessQuery = () => db.collection('content').where('poster', '==', null).limit(MAX_PER_RUN)

if (process.argv.includes('--selftest')) {
  // Confirms the Gemini key works (run manually from the Actions tab).
  const out = await askGemini('Reply with decision "approve", reasonHe "בדיקה", adminNoteHe "בדיקה", whatItIs "בדיקה".', [], null)
  console.log(`Gemini OK: ${out.decision}`)
  process.exit(0)
}

if (process.argv.includes('--check')) {
  const [a, b] = await Promise.all([pendingQuery().get(), posterlessQuery().get()])
  const work = !a.empty || !b.empty
  console.log(`pending=${a.size} posterless=${b.size}`)
  if (process.env.GITHUB_OUTPUT) {
    const { appendFile } = await import('node:fs/promises')
    await appendFile(process.env.GITHUB_OUTPUT, `work=${work}\n`)
  }
  process.exit(0)
}

const isTikTok = (video) => video?.provider === 'tiktok'
const playable = (video) => (video?.status === 'ready' && !isTikTok(video) ? video.url : null)

async function tiktokInfo(video) {
  const res = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(video.source || `https://www.tiktok.com/video/${video.tiktokId}`)}`)
  if (!res.ok) throw new Error(`TikTok oEmbed HTTP ${res.status}`)
  const j = await res.json()
  return { title: j.title || '', author: j.author_name || '', thumb: j.thumbnail_url || null }
}

async function publish(ref, s, poster, note) {
  const contentRef = db.collection('content').doc()
  await db.runTransaction(async (tx) => {
    const fresh = await tx.get(ref)
    if (!fresh.exists || fresh.data().status !== 'pending') return // deleted or handled meanwhile
    tx.set(contentRef, {
      type: s.type,
      title: s.title,
      description: s.description || '',
      category: s.type === 'short' ? 'שורטס' : s.category || 'אחר',
      comedianId: s.channelId,
      ownerUid: s.ownerUid,
      access: 'free',
      poster: poster || null,
      video: s.video,
      submissionId: ref.id,
      createdAt: FieldValue.serverTimestamp(),
    })
    tx.update(ref, { status: 'approved', contentId: contentRef.id, reason: null, aiNote: note, reviewedBy: 'ai', poster: poster || null })
  })
}

async function moderateOne(doc, mode) {
  const s = doc.data()
  const ref = doc.ref
  const channelSnap = await db.collection('comedians').doc(s.channelId).get()
  const channel = channelSnap.data()
  if (s.type === 'movie') {
    // Movies are uploaded by the admin only (owner's decision).
    await ref.update({ status: 'rejected', reason: 'העלאת סרטים שמורה למנהל האפליקציה. אפשר להעלות סטנדאפ ושורטס.', reviewedBy: 'ai' })
    return 'rejected (movie)'
  }
  if (!channel || channel.blocked) {
    await ref.update({ status: 'rejected', reason: 'הערוץ לא פעיל.', reviewedBy: 'ai' })
    return 'rejected (channel)'
  }

  // Gather what the AI can look at.
  let images = []
  let audio = null
  let poster = s.poster || null
  let tt = null
  const url = playable(s.video)
  if (url) {
    const sample = await sampleVideo(url)
    images = sample.images
    audio = sample.audio
    if (!poster && images.length) {
      try {
        poster = await coverAt(url, sample.coverTime, s.type === 'short')
      } catch (err) {
        console.warn('cover failed', err.message)
      }
    }
  } else if (isTikTok(s.video)) {
    tt = await tiktokInfo(s.video).catch((err) => {
      console.warn(err.message)
      return null
    })
    if (tt?.thumb) images.push(await fetchBuffer(tt.thumb).catch(() => null))
  }
  const cover = dataUrlToBuffer(s.poster)
  if (cover) images.push(cover)
  images = images.filter(Boolean)

  if (!images.length && !audio) {
    await ref.update({
      status: 'review',
      aiNote: 'לא הצלחנו לפתוח את הסרטון לבדיקה (ייתכן שהקישור לא משותף לכולם). צריך לבדוק ידנית.',
      reviewedBy: 'ai',
    })
    return 'review (unreadable)'
  }

  const prompt = buildPrompt({ mode, channel, item: s, hasFrames: Boolean(url && images.length), hasAudio: Boolean(audio), tiktokInfo: tt })
  const out = await askGemini(prompt, images, audio)
  const note = `${out.whatItIs ? `${out.whatItIs}. ` : ''}${out.adminNoteHe || ''}`.slice(0, 500)

  if (out.decision === 'approve') {
    await publish(ref, s, poster, note)
  } else if (out.decision === 'reject') {
    await ref.update({ status: 'rejected', reason: (out.reasonHe || 'לא מתאים לערוץ.').slice(0, 300), aiNote: note, reviewedBy: 'ai' })
  } else {
    await ref.update({ status: 'review', aiNote: note, reviewedBy: 'ai', ...(poster && !s.poster ? { poster } : {}) })
  }
  return out.decision
}

async function fillPoster(doc) {
  const it = doc.data()
  const url = playable(it.video)
  if (!url) {
    await doc.ref.update({ poster: FieldValue.delete() }) // nothing to take a frame from; stop retrying
    return
  }
  try {
    const t = it.type === 'short' ? 1 : 20
    const poster = await coverAt(url, t, it.type === 'short').catch(() => coverAt(url, 0, it.type === 'short'))
    await doc.ref.update({ poster })
    console.log(`cover added: ${it.title}`)
  } catch (err) {
    console.warn(`cover failed for ${it.title}: ${err.message}`)
    await doc.ref.update({ poster: FieldValue.delete() })
  }
}

const mode = (await db.collection('settings').doc('moderation').get()).data()?.mode || 'channelType'
console.log(`mode: ${mode}`)

const pending = await pendingQuery().get()
for (const doc of pending.docs) {
  const attempts = (doc.data().aiAttempts || 0) + 1
  try {
    const result = await moderateOne(doc, mode)
    console.log(`${doc.id}: ${result}`)
  } catch (err) {
    if (err.status === 429 || err.status === 503) {
      console.log('Gemini is busy or out of quota; stopping this run (will retry next run).')
      break
    }
    console.error(`${doc.id}: failed (${attempts}/${MAX_ATTEMPTS})`, err.message)
    const giveUp = attempts >= MAX_ATTEMPTS
    await doc.ref
      .update({
        aiAttempts: attempts,
        ...(giveUp ? { status: 'review', aiNote: `הבדיקה האוטומטית נכשלה ${attempts} פעמים (${String(err.message).slice(0, 120)}). צריך לבדוק ידנית.` } : {}),
      })
      .catch(() => {})
  }
}

for (const doc of (await posterlessQuery().get()).docs) await fillPoster(doc)
console.log('done')
