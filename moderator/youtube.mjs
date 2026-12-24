// Streams Israeli stand-up comedians' YouTube videos into the app (owner's decisions, 16.12.2026):
//   all comedians, all their videos; ≤ 60 s → "short", longer → "standup"; no AI moderation.
// Videos play only in YouTube's official embedded player; nothing is downloaded.
//
// Sources (moderator/comedians.mjs):
//   • the Comedy Bar T.V club channel – each video goes to the comedian named in its title
//     (no name → the "קומדי בר T.V" channel in the app);
//   • comedians' own channels (checked by hand) – imported in full.
// Each source is walked page by page with a saved cursor, so a run never re-reads the whole
// channel. After the first full pass only new uploads are read.
//
// Firestore free plan (Spark): ~50K reads and 20K writes a day for the whole app, so this job
// keeps its own daily budget (youtubeState/budget) and simply continues tomorrow.
//
// Data: content/yt_<videoId>, comedians/yt-<comedianId>, youtubeSources/<sourceId> (cursor),
// youtubeDeleted/<videoId> (written by the app when an admin deletes a YouTube item: never re-added).
import { cert, initializeApp } from 'firebase-admin/app'
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore'
import { COMEDIANS, COMEDY_BAR, EXTRA_VIDEOS } from './comedians.mjs'
import { genreFor, titleKey } from './genres.mjs'
import { appendToIndex, entryOf, rebuildIndex } from './search-index.mjs'

const KEY = process.env.YOUTUBE_API_KEY
const API = 'https://www.googleapis.com/youtube/v3'
const SHORT_MAX_SEC = 60
const DAILY_READS = 15000
const DAILY_WRITES = 7000
const PAGES_PER_SOURCE_PER_RUN = 6 // 300 videos
const CLUB = { id: 'yt-comedy-bar', name: 'קומדי בר T.V' }
const MOVIE_MIN_SEC = 40 * 60



if (!KEY) {
  console.log('youtube: YOUTUBE_API_KEY not set, skipping.')
  process.exit(0)
}

initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) })
const db = getFirestore()

/* ── Daily budget ── */
const budgetRef = db.doc('youtubeState/budget')
const today = new Date().toISOString().slice(0, 10)
const b0 = (await budgetRef.get()).data()
const budget = b0?.day === today ? { ...b0 } : { day: today, reads: 0, writes: 0 }
budget.reads += 1
const canRead = (n) => budget.reads + n <= DAILY_READS
const canWrite = (n) => budget.writes + n <= DAILY_WRITES

/* ── YouTube API ── */
async function yt(path, params) {
  const res = await fetch(`${API}/${path}?${new URLSearchParams({ ...params, key: KEY })}`)
  const json = await res.json()
  if (!res.ok) {
    const reason = json?.error?.errors?.[0]?.reason || res.status
    throw Object.assign(new Error(`YouTube API ${path}: ${reason} – ${json?.error?.message || ''}`), { reason })
  }
  return json
}
const seconds = (iso) => {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || '')
  if (!m) return 0
  const [, d, h, mi, s] = m.map((x) => Number(x) || 0)
  return d * 86400 + h * 3600 + mi * 60 + s
}
const bestThumb = (t = {}) => (t.maxres || t.standard || t.high || t.medium || t.default || {}).url || null

/* ── Comedians in the app ── */
// Longest names first so a full name wins over a shorter name inside a title.
const MATCHERS = COMEDIANS.flatMap((c) => [c.name, ...(c.aliases || [])].map((n) => [n, c])).sort(
  (a, b) => b[0].length - a[0].length,
)
const comedianFor = (title) => MATCHERS.find(([n]) => title.includes(n))?.[1] || null

const ensured = new Set()
const newEntries = [] // for the search index
const seenKeys = new Set() // movie titles handled in this run
async function ensureComedian(appId, name, photo, personal, type = 'standup') {
  if (ensured.has(appId)) return
  ensured.add(appId)
  const ref = db.doc(`comedians/${appId}`)
  const snap = await ref.get()
  budget.reads += 1
  if (!snap.exists) {
    await ref.set({
      name,
      nameLower: name.toLowerCase(),
      bio: type === 'standup' ? `סטנדאפ וקטעים של ${name} מיוטיוב.` : `סרטונים מהערוץ ${name} ביוטיוב.`,
      photo: photo || null,
      banner: null,
      type,
      source: 'youtube',
      createdAt: FieldValue.serverTimestamp(),
    })
    budget.writes += 1
    console.log(`youtube: created channel "${name}"`)
  } else if (personal && photo && !snap.data().photo) {
    await ref.update({ photo })
    budget.writes += 1
  }
}

/* ── One source ── */
async function syncSource(src) {
  const stateRef = db.doc(`youtubeSources/${src.id}`)
  const state = (await stateRef.get()).data() || {}
  budget.reads += 1
  const ch = await yt('channels', { part: 'snippet,contentDetails', id: src.channelId })
  const channel = ch.items?.[0]
  if (!channel) throw new Error(`channel ${src.channelId} not found`)
  // A comedian's Shorts playlist ("UUSH…", YouTube's own) when only their shorts are wanted from it.
  const uploads = src.playlist || channel.contentDetails.relatedPlaylists.uploads
  const maxAgeCut = !src.onlyShorts && src.comedian?.maxAgeDays ? Date.now() - src.comedian.maxAgeDays * 86400e3 : 0
  if (src.personal) {
    const shared = src.comedian.titleIncludes?.length // a network's logo is not the comedian's picture
    await ensureComedian(`yt-${src.comedian.id}`, src.comedian.name, shared ? null : bestThumb(channel.snippet.thumbnails), !shared, src.comedian.channelType || 'standup')
  }

  const backfilling = !state.backfillDone
  let pageToken = backfilling ? state.cursor || undefined : undefined
  const stopAt = !backfilling && state.newestPublishedAt ? Date.parse(state.newestPublishedAt) - 3 * 86400e3 : 0
  let newest = state.newestPublishedAt || null
  let added = 0
  let pages = 0
  let reachedEnd = false
  let firstThumb = null
  let ageEnd = false

  // A shared channel is mostly skipped by title (no Firestore cost), so it may read more pages.
  const maxPages = src.comedian?.titleIncludes?.length ? 50 : PAGES_PER_SOURCE_PER_RUN
  while (pages < maxPages) {
    if (!canRead(150) || !canWrite(120)) {
      console.log(`youtube: daily budget reached (reads ${budget.reads}, writes ${budget.writes}) – continuing tomorrow`)
      break
    }
    const page = await yt('playlistItems', { part: 'snippet,contentDetails', playlistId: uploads, maxResults: '50', ...(pageToken ? { pageToken } : {}) })
    pages += 1
    let old = false
    const ids = []
    for (const it of page.items) {
      const at = it.contentDetails.videoPublishedAt || it.snippet.publishedAt
      if (!newest || Date.parse(at) > Date.parse(newest)) newest = at
      if (stopAt && Date.parse(at) < stopAt) {
        old = true
        break
      }
      if (maxAgeCut && Date.parse(at) < maxAgeCut) {
        // Older than the owner wants from this channel: the first pass ends here.
        old = true
        ageEnd = true
        break
      }
      // A shared channel (e.g. Kevin Hart's network): only videos with the comedian's name.
      const inc = src.comedian?.titleIncludes
      if (inc?.length && !inc.some((w) => (it.snippet.title || '').toLowerCase().includes(w.toLowerCase()))) continue
      ids.push(it.contentDetails.videoId)
    }
    // Already in the app, or deleted by an admin? (2 reads per video)
    const fresh = []
    if (ids.length) {
      // Moderated sources also check the moderation queue (submissions/yt_<id>).
      const per = src.comedian?.moderated ? 3 : 2
      const refs = ids.flatMap((v) => [
        db.doc(`content/yt_${v}`),
        db.doc(`youtubeDeleted/${v}`),
        ...(per === 3 ? [db.doc(`submissions/yt_${v}`)] : []),
      ])
      const snaps = await db.getAll(...refs)
      budget.reads += refs.length
      ids.forEach((v, k) => snaps.slice(per * k, per * k + per).every((x) => !x.exists) && fresh.push(v))
    }
    if (fresh.length) {
      const vids = await yt('videos', { part: 'snippet,contentDetails,status', id: fresh.join(',') })
      const batch = db.batch()
      let n = 0
      for (const v of vids.items) {
        const dur = seconds(v.contentDetails.duration)
        if (v.status.privacyStatus !== 'public' || v.status.embeddable === false || v.snippet.liveBroadcastContent !== 'none' || !dur) continue
        if (src.onlyShorts && dur > SHORT_MAX_SEC) continue
        const isMovies = src.comedian?.kind === 'movies'
        if (isMovies) {
          if (dur < MOVIE_MIN_SEC) continue // trailers and clips
          if (src.comedian.requireCaptions && v.contentDetails.caption !== 'true') continue // owner: only translated movies
          if (v.contentDetails.contentRating?.ytRating === 'ytAgeRestricted') continue // 18+ on YouTube
        }
        const title = v.snippet.title || ''
        let comedianId
        if (src.personal) comedianId = `yt-${src.comedian.id}`
        else {
          const c = comedianFor(title)
          comedianId = c ? `yt-${c.id}` : CLUB.id
          // A club comedian's first picture is a frame from one of their videos (an admin can change it).
          await ensureComedian(comedianId, c ? c.name : CLUB.name, c ? bestThumb(v.snippet.thumbnails) : bestThumb(channel.snippet.thumbnails), false)
        }
        // The same movie on two channels goes in once (owner's request): same title key → skip.
        const key = isMovies ? titleKey(v.snippet.title) : null
        if (key) {
          if (seenKeys.has(key)) continue
          const [inContent, inQueue] = await Promise.all([
            db.collection('content').where('titleKey', '==', key).limit(1).get(),
            db.collection('submissions').where('titleKey', '==', key).limit(1).get(),
          ])
          budget.reads += 2
          seenKeys.add(key)
          if (!inContent.empty || !inQueue.empty) continue
        }
        const type = isMovies ? 'movie' : dur <= SHORT_MAX_SEC ? 'short' : 'standup'
        const url = `https://www.youtube.com/watch?v=${v.id}`
        const published = Timestamp.fromDate(new Date(v.snippet.publishedAt))
        const doc = {
          type,
          title: title.slice(0, 80),
          description: (v.snippet.description || '').slice(0, 400),
          category: type === 'short' ? 'שורטס' : type === 'movie' ? genreFor(v.snippet, src.comedian.defaultGenre) : 'סטנדאפ',
          comedianId,
          access: 'free',
          poster: bestThumb(v.snippet.thumbnails),
          durationSec: dur,
          video: { status: 'ready', provider: 'youtube', youtubeId: v.id, url, source: url },
          source: 'youtube',
          ...(src.comedian?.subtitles ? { subtitles: src.comedian.subtitles } : {}),
          ...(key ? { titleKey: key } : {}),
          publishedAt: published,
          createdAt: published,
        }
        if (!firstThumb) firstThumb = bestThumb(v.snippet.thumbnails)
        if (src.comedian?.moderated) {
          // Waits for the AI moderator (moderate.mjs, status "ytpending"); published as content/yt_<id> if approved.
          batch.set(db.doc(`submissions/yt_${v.id}`), {
            type,
            title: doc.title,
            description: doc.description,
            category: doc.category,
            channelId: comedianId,
            ownerUid: null,
            poster: doc.poster,
            video: doc.video,
            source: 'youtube',
            ...(key ? { titleKey: key } : {}),
            youtube: {
              durationSec: dur,
              publishedAt: published,
              tags: (v.snippet.tags || []).slice(0, 20),
              ...(doc.subtitles ? { subtitles: doc.subtitles } : {}),
            },
            status: 'ytpending',
            createdAt: FieldValue.serverTimestamp(),
          })
        } else {
          batch.set(db.doc(`content/yt_${v.id}`), doc)
          newEntries.push(entryOf(`yt_${v.id}`, doc))
        }
        n += 1
      }
      if (n) {
        await batch.commit()
        budget.writes += n
        added += n
      }
    }
    pageToken = page.nextPageToken
    if (ageEnd) {
      reachedEnd = true
      break
    }
    if (old || !pageToken) {
      reachedEnd = !pageToken
      break
    }
  }

  // A comedian from a shared channel gets a frame from their own video as a picture.
  if (src.comedian?.titleIncludes?.length && firstThumb) {
    const ref = db.doc(`comedians/yt-${src.comedian.id}`)
    const snap = await ref.get()
    budget.reads += 1
    if (snap.exists && !snap.data().photo) {
      await ref.update({ photo: firstThumb })
      budget.writes += 1
    }
  }

  const done = state.backfillDone || (backfilling && reachedEnd)
  await stateRef.set(
    {
      channelId: src.channelId,
      name: src.comedian?.name || CLUB.name,
      newestPublishedAt: newest,
      backfillDone: Boolean(done),
      cursor: backfilling && !reachedEnd ? pageToken || null : null,
      lastRunAt: FieldValue.serverTimestamp(),
      ...(added ? { added: FieldValue.increment(added) } : {}),
    },
    { merge: true },
  )
  budget.writes += 1
  console.log(`youtube: ${src.comedian?.name || CLUB.name}: +${added} (${backfilling ? (done ? 'first pass done' : 'first pass continues') : 'new uploads'})`)
  return added
}

const SOURCES = [
  { id: 'comedy-bar', channelId: COMEDY_BAR, personal: false },
  ...COMEDIANS.filter((c) => c.channelId).map((c) => ({ id: `ch-${c.id}`, channelId: c.channelId, personal: true, comedian: c })),
  ...COMEDIANS.filter((c) => c.channelId && c.shortsAll).map((c) => ({
    id: `sh-${c.id}`,
    channelId: c.channelId,
    playlist: `UUSH${c.channelId.slice(2)}`,
    onlyShorts: true,
    personal: true,
    comedian: c,
  })),
]

// Newly added comedians first (so a request like "add X" shows up today), then the rest.
const states = await db.getAll(...SOURCES.map((x) => db.doc(`youtubeSources/${x.id}`)))
budget.reads += SOURCES.length
const isNew = new Map(SOURCES.map((x, k) => [x.id, !states[k].exists]))
SOURCES.sort((a, b) => isNew.get(b.id) - isNew.get(a.id))

let failed = false
let total = 0
for (const src of SOURCES) {
  if (!canRead(200) || !canWrite(150)) {
    console.log('youtube: daily budget reached – the rest continues tomorrow')
    break
  }
  try {
    total += await syncSource(src)
  } catch (err) {
    console.error(`youtube: ${src.id}: ${err.message}`)
    if (err.reason === 'quotaExceeded') break
    failed = true
  }
}
/* ── Single videos the owner picked (comedians.mjs EXTRA_VIDEOS) ── */
try {
  const refs = EXTRA_VIDEOS.flatMap((x) => [db.doc(`content/yt_${x.id}`), db.doc(`youtubeDeleted/${x.id}`)])
  const snaps = await db.getAll(...refs)
  budget.reads += refs.length
  const todo = EXTRA_VIDEOS.filter((x, k) => !snaps[2 * k].exists && !snaps[2 * k + 1].exists)
  if (todo.length) {
    const vids = await yt('videos', { part: 'snippet,contentDetails,status', id: todo.map((x) => x.id).join(',') })
    const batch = db.batch()
    for (const v of vids.items) {
      const x = todo.find((t) => t.id === v.id)
      if (v.status.embeddable === false || v.status.privacyStatus !== 'public') continue
      const chId = `yt-${x.channel.id}`
      await ensureComedian(chId, x.channel.name, null, false, x.type === 'movie' ? 'movies' : 'standup')
      const url = `https://www.youtube.com/watch?v=${v.id}`
      const published = Timestamp.fromDate(new Date(v.snippet.publishedAt))
      const doc = {
        type: x.type,
        title: (v.snippet.title || '').slice(0, 80),
        description: (v.snippet.description || '').slice(0, 400),
        category: x.category,
        comedianId: chId,
        access: 'free',
        poster: bestThumb(v.snippet.thumbnails),
        durationSec: seconds(v.contentDetails.duration),
        video: { status: 'ready', provider: 'youtube', youtubeId: v.id, url, source: url },
        source: 'youtube',
        titleKey: titleKey(v.snippet.title),
        publishedAt: published,
        createdAt: published,
      }
      batch.set(db.doc(`content/yt_${v.id}`), doc)
      newEntries.push(entryOf(`yt_${v.id}`, doc))
      budget.writes += 1
      total += 1
    }
    await batch.commit()
    console.log(`youtube: extra videos +${todo.length}`)
  }
} catch (err) {
  console.error(`youtube: extra videos: ${err.message}`)
}

// Search index: a full rebuild once a day, otherwise append what was added now.
try {
  const meta = (await db.doc('searchIndex/meta').get()).data()
  budget.reads += 1
  const age = Date.now() - (meta?.rebuiltAt?.toMillis?.() ?? 0)
  if (age > 20 * 3600e3) {
    // Not counted in the import budget: it is the app's own daily cost (one read per item).
    const r = await rebuildIndex(db)
    console.log(`search index: rebuilt (${r.total} items, ${r.reads} reads)`)
  } else if (newEntries.length) {
    const r = await appendToIndex(db, newEntries)
    budget.reads += r.reads
    budget.writes += r.writes
  }
} catch (err) {
  console.error(`search index: ${err.message}`)
}
await budgetRef.set({ ...budget, updatedAt: FieldValue.serverTimestamp() })
console.log(`youtube: run done, +${total}; today reads ${budget.reads}/${DAILY_READS}, writes ${budget.writes}/${DAILY_WRITES}`)
if (failed) process.exitCode = 1
