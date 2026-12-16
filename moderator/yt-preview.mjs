// Dry run: lists the movies the movie sources would send to moderation (nothing is written).
import { COMEDIANS } from './comedians.mjs'
import { genreFor } from './genres.mjs'
const KEY = process.env.YOUTUBE_API_KEY
const API = 'https://www.googleapis.com/youtube/v3'
const yt = async (p, q) => {
  const r = await fetch(`${API}/${p}?${new URLSearchParams({ ...q, key: KEY })}`)
  const j = await r.json()
  if (!r.ok) throw new Error(j?.error?.message)
  return j
}
const seconds = (iso) => {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || '')
  if (!m) return 0
  const [, d, h, mi, s] = m.map((x) => Number(x) || 0)
  return d * 86400 + h * 3600 + mi * 60 + s
}
for (const src of COMEDIANS.filter((c) => c.kind === 'movies')) {
  const ch = await yt('channels', { part: 'contentDetails', id: src.channelId })
  const uploads = ch.items[0].contentDetails.relatedPlaylists.uploads
  let pageToken
  let total = 0
  let kept = 0
  do {
    const page = await yt('playlistItems', { part: 'contentDetails', playlistId: uploads, maxResults: '50', ...(pageToken ? { pageToken } : {}) })
    const ids = page.items.map((i) => i.contentDetails.videoId)
    total += ids.length
    if (ids.length) {
      const vids = await yt('videos', { part: 'snippet,contentDetails,status', id: ids.join(',') })
      for (const v of vids.items) {
        const dur = seconds(v.contentDetails.duration)
        if (v.status.privacyStatus !== 'public' || v.status.embeddable === false || v.snippet.liveBroadcastContent !== 'none') continue
        if (dur < 40 * 60) continue
        if (src.requireCaptions && v.contentDetails.caption !== 'true') continue
        if (v.contentDetails.contentRating?.ytRating === 'ytAgeRestricted') continue
        kept += 1
        console.log(`P\t${src.name}\t${genreFor(v.snippet, src.defaultGenre)}\t${Math.round(dur / 60)}\t${v.snippet.publishedAt.slice(0, 10)}\t${v.id}\t${v.snippet.title.replace(/\t/g, ' ')}`)
      }
    }
    pageToken = page.nextPageToken
  } while (pageToken)
  console.log(`SUM\t${src.name}\t${kept}\t${total}`)
}
