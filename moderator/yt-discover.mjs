// One-off: looks for comedians' own YouTube channels (logs candidates; nothing is saved),
// and counts how many Comedy Bar videos already in the app mention each name.
import { cert, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
const NAMES = (process.env.NAMES || '').split(',').map((s) => s.trim()).filter(Boolean)
const KEY = process.env.YOUTUBE_API_KEY
const API = 'https://www.googleapis.com/youtube/v3'
const yt = async (p, q) => (await fetch(`${API}/${p}?${new URLSearchParams({ ...q, key: KEY })}`)).json()
initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) })
const db = getFirestore()
// Read only when a plain name is asked (thousands of reads), not for v:/pl:/@/live: lookups.
let clubCache
const clubDocs = async () => {
  if (!clubCache) {
    clubCache = await db.collection('content').where('comedianId', '==', 'yt-comedy-bar').select('title').get()
    console.log(`club items: ${clubCache.size}`)
  }
  return clubCache
}
const fmt = (v) => `V | ${v.id} | ${v.snippet.channelTitle} (${v.snippet.channelId}) | ${v.contentDetails.duration} | cap ${v.contentDetails.caption} | lic ${v.status.license} | embed ${v.status.embeddable} | ${v.snippet.defaultAudioLanguage || ''} | ${v.snippet.title}`
for (const name of NAMES) {
  if (name.startsWith('v:')) {
    const r = await yt('videos', { part: 'snippet,contentDetails,status', id: name.slice(2) })
    for (const v of r.items || []) console.log(fmt(v))
    if (!r.items?.length) console.log(`V | ${name} | not found`)
    continue
  }
  if (name.startsWith('pl:')) {
    const ids = []
    let pageToken
    do {
      const pg = await yt('playlistItems', { part: 'contentDetails', playlistId: name.slice(3), maxResults: '50', ...(pageToken ? { pageToken } : {}) })
      ids.push(...(pg.items || []).map((i) => i.contentDetails.videoId))
      pageToken = pg.nextPageToken
    } while (pageToken)
    console.log(`PL | ${name} | ${ids.length} videos`)
    for (let i = 0; i < ids.length; i += 50) {
      const r = await yt('videos', { part: 'snippet,contentDetails,status', id: ids.slice(i, i + 50).join(',') })
      for (const v of r.items || []) console.log(fmt(v))
    }
    continue
  }
  if (name.startsWith('live:')) {
    // Live broadcasts right now (TV channels' official YouTube streams).
    const r = await yt('search', { part: 'snippet', type: 'video', eventType: 'live', q: name.slice(5), maxResults: '8', regionCode: 'IL' })
    const ids = (r.items || []).map((i) => i.id.videoId)
    console.log(`LIVE | ${name} | ${ids.length} live now${r.error ? ` | error ${r.error.message}` : ''}`)
    if (ids.length) {
      const v = await yt('videos', { part: 'snippet,contentDetails,status', id: ids.join(',') })
      for (const it of v.items || []) console.log(fmt(it))
    }
    continue
  }
  if (name.startsWith('@')) {
    const h = await yt('channels', { part: 'snippet,statistics', forHandle: name })
    for (const ch of h.items || []) console.log(`C ${name} | ${ch.id} | ${ch.snippet.title} | subs ${ch.statistics.subscriberCount} | videos ${ch.statistics.videoCount} | ${(ch.snippet.description || "").replace(/\s+/g, " ").slice(0, 300)}`)
    if (!h.items?.length) console.log(`C ${name} | not found`)
    continue
  }
  const club = await clubDocs()
  const hits = club.docs.filter((d) => (d.data().title || '').includes(name))
  console.log(`M ${name}: ${hits.length} club videos${hits[0] ? ` e.g. "${hits[0].data().title}"` : ''}`)
  const r = await yt('search', { part: 'snippet', type: 'channel', q: name, maxResults: '5', regionCode: 'IL' })
  const ids = (r.items || []).map((i) => i.snippet.channelId)
  const info = ids.length ? await yt('channels', { part: 'snippet,statistics', id: ids.join(',') }) : { items: [] }
  for (const ch of info.items || []) console.log(`C ${name} | ${ch.id} | ${ch.snippet.title} | ${ch.snippet.customUrl || ''} | subs ${ch.statistics.subscriberCount} | videos ${ch.statistics.videoCount}`)
}
