// Streams chosen comedians' YouTube videos into the app (owner's decision, 16.12.2026).
// Videos play only in YouTube's official embedded player; nothing is downloaded.
//   ≤ 60 seconds → "short" (שורטס)      > 60 seconds → "standup" (סטנדאפ)
// No AI moderation for these (owner's decision): they come from channels the owner picked.
//
// Each source either has a channelId, or a `search` used once to list candidate channels
// in the log (nothing is imported until a channelId is set here).
// State per source: youtubeSources/{id} (admin only). Items: content/yt_<videoId>.
// An item the admin deleted is never added again (youtubeSeen/{videoId}).
import { cert, initializeApp } from 'firebase-admin/app'
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore'

export const SOURCES = [
  {
    id: 'shahar-hason',
    name: 'שחר חסון',
    // His clips are published on the Comedy Bar T.V club channel, with other comedians.
    search: 'קומדי בר T.V',
    channelId: 'UCVbCUgpl_9DA0iUsS_rkIbQ', // קומדי בר T.V (@comedy_bar)
    titleIncludes: ['שחר חסון', 'חסון'],
  },
  {
    id: 'ori-hizkiya',
    name: 'אורי חזקיה',
    search: 'אורי חזקיה',
    channelId: 'UCg-f-fRx5FlpK05ZpsZmUoQ', // אורי חזקיה - Ori Hizkiah (@orihizkiah)
    titleIncludes: [],
  },
]

const KEY = process.env.YOUTUBE_API_KEY
const SHORT_MAX_SEC = 60
const MAX_NEW_PER_RUN = 200
const API = 'https://www.googleapis.com/youtube/v3'

if (!KEY) {
  console.log('youtube: YOUTUBE_API_KEY not set, skipping.')
  process.exit(0)
}

initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) })
const db = getFirestore()

async function yt(path, params) {
  const url = `${API}/${path}?${new URLSearchParams({ ...params, key: KEY })}`
  const res = await fetch(url)
  const json = await res.json()
  if (!res.ok) {
    const reason = json?.error?.errors?.[0]?.reason || json?.error?.status || res.status
    throw new Error(`YouTube API ${path}: ${reason} – ${json?.error?.message || ''}`)
  }
  return json
}

function seconds(iso) {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || '')
  if (!m) return 0
  const [, d, h, mi, s] = m.map((x) => Number(x) || 0)
  return d * 86400 + h * 3600 + mi * 60 + s
}

const bestThumb = (t = {}) => (t.maxres || t.standard || t.high || t.medium || t.default || {}).url || null

async function listCandidates(src) {
  const r = await yt('search', { part: 'snippet', type: 'channel', q: src.search, maxResults: '6', regionCode: 'IL' })
  const ids = r.items.map((i) => i.snippet.channelId)
  const info = ids.length ? await yt('channels', { part: 'snippet,statistics', id: ids.join(',') }) : { items: [] }
  console.log(`youtube: candidates for "${src.name}" (search "${src.search}"):`)
  for (const c of info.items) {
    console.log(
      `  ${c.id} | ${c.snippet.title} | ${c.snippet.customUrl || ''} | subs ${c.statistics.subscriberCount} | videos ${c.statistics.videoCount}`,
    )
  }
}

async function ensureComedian(src, channel) {
  const ref = db.doc(`comedians/yt-${src.id}`)
  const snap = await ref.get()
  if (snap.exists) return ref.id
  // A shared club channel's picture is not the comedian's, so only a personal channel gives the photo.
  const personal = !src.titleIncludes.length
  await ref.set({
    name: src.name,
    nameLower: src.name.toLowerCase(),
    bio: `קטעים של ${src.name} מיוטיוב.`,
    photo: personal ? bestThumb(channel.snippet.thumbnails) : null,
    banner: null,
    type: 'standup',
    source: 'youtube',
    createdAt: FieldValue.serverTimestamp(),
  })
  console.log(`youtube: created channel "${src.name}"`)
  return ref.id
}

async function syncSource(src) {
  const stateRef = db.doc(`youtubeSources/${src.id}`)
  const state = (await stateRef.get()).data() || {}
  const ch = await yt('channels', { part: 'snippet,contentDetails', id: src.channelId })
  const channel = ch.items?.[0]
  if (!channel) throw new Error(`channel ${src.channelId} not found`)
  const comedianId = await ensureComedian(src, channel)
  const uploads = channel.contentDetails.relatedPlaylists.uploads

  // Walk the uploads (newest first) until we reach what an earlier run already covered.
  // Until the first full pass is done (backfillDone), always walk the whole channel.
  const stopAt = state.backfillDone && state.newestPublishedAt ? Date.parse(state.newestPublishedAt) - 3 * 86400e3 : 0
  const wanted = []
  let newest = state.newestPublishedAt || null
  let pageToken
  let pages = 0
  outer: do {
    const page = await yt('playlistItems', { part: 'snippet,contentDetails', playlistId: uploads, maxResults: '50', ...(pageToken ? { pageToken } : {}) })
    pages += 1
    for (const it of page.items) {
      const at = it.contentDetails.videoPublishedAt || it.snippet.publishedAt
      if (!newest || Date.parse(at) > Date.parse(newest)) newest = at
      if (stopAt && Date.parse(at) < stopAt) break outer
      const title = it.snippet.title || ''
      if (src.titleIncludes.length && !src.titleIncludes.some((w) => title.includes(w))) continue
      wanted.push(it.contentDetails.videoId)
    }
    pageToken = page.nextPageToken
  } while (pageToken && pages < 200)

  // Skip videos we already have or that the admin deleted.
  const fresh = []
  for (let i = 0; i < wanted.length; i += 100) {
    const ids = wanted.slice(i, i + 100)
    const seen = await db.getAll(...ids.map((v) => db.doc(`youtubeSeen/${v}`)))
    ids.forEach((v, k) => !seen[k].exists && fresh.push(v))
  }
  const batchIds = fresh.slice(0, MAX_NEW_PER_RUN)

  let added = 0
  let skipped = 0
  for (let i = 0; i < batchIds.length; i += 50) {
    const vids = await yt('videos', { part: 'snippet,contentDetails,status', id: batchIds.slice(i, i + 50).join(',') })
    const batch = db.batch()
    for (const v of vids.items) {
      batch.set(db.doc(`youtubeSeen/${v.id}`), { source: src.id, at: FieldValue.serverTimestamp() })
      const dur = seconds(v.contentDetails.duration)
      if (
        v.status.privacyStatus !== 'public' ||
        v.status.embeddable === false ||
        v.snippet.liveBroadcastContent !== 'none' ||
        !dur
      ) {
        skipped += 1
        continue
      }
      const type = dur <= SHORT_MAX_SEC ? 'short' : 'standup'
      const url = `https://www.youtube.com/watch?v=${v.id}`
      const published = Timestamp.fromDate(new Date(v.snippet.publishedAt))
      batch.set(db.doc(`content/yt_${v.id}`), {
        type,
        title: (v.snippet.title || '').slice(0, 80),
        description: (v.snippet.description || '').slice(0, 400),
        category: type === 'short' ? 'שורטס' : 'סטנדאפ',
        comedianId,
        access: 'free',
        poster: bestThumb(v.snippet.thumbnails),
        durationSec: dur,
        video: { status: 'ready', provider: 'youtube', youtubeId: v.id, url, source: url },
        source: 'youtube',
        publishedAt: published,
        createdAt: published,
      })
      added += 1
    }
    await batch.commit()
  }
  await stateRef.set(
    {
      name: src.name,
      channelId: src.channelId,
      newestPublishedAt: newest,
      backfillDone: Boolean(state.backfillDone) || fresh.length <= MAX_NEW_PER_RUN,
      lastRunAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  )
  console.log(`youtube: ${src.name}: +${added} (skipped ${skipped}, ${fresh.length - batchIds.length} left for next run)`)
}

let failed = false
for (const src of SOURCES) {
  try {
    if (!src.channelId) await listCandidates(src)
    else await syncSource(src)
  } catch (err) {
    failed = true
    console.error(`youtube: ${src.name}: ${err.message}`)
  }
}
if (failed) process.exitCode = 1
