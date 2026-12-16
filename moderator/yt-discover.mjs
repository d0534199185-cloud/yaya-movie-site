// One-off: reads Comedy Bar T.V titles to learn how comedian names appear in them.
const KEY = process.env.YOUTUBE_API_KEY
const API = 'https://www.googleapis.com/youtube/v3'
const yt = async (p, q) => (await fetch(`${API}/${p}?${new URLSearchParams({ ...q, key: KEY })}`)).json()
const ch = await yt('channels', { part: 'contentDetails', id: 'UCVbCUgpl_9DA0iUsS_rkIbQ' })
const uploads = ch.items[0].contentDetails.relatedPlaylists.uploads
const titles = []
let pageToken
do {
  const page = await yt('playlistItems', { part: 'snippet', playlistId: uploads, maxResults: '50', ...(pageToken ? { pageToken } : {}) })
  for (const it of page.items || []) titles.push([it.snippet.publishedAt.slice(0, 10), it.snippet.title])
  pageToken = page.nextPageToken
} while (pageToken)
console.log(`titles: ${titles.length}`)
for (const i of [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597, 2584, 3000, 3500, 3900, 4000]) if (titles[i]) console.log(`T ${titles[i][0]} ${titles[i][1]}`)
const seg = new Map()
for (const [, t] of titles) {
  for (const part of t.split(/\s[-–|]\s|[|]/)) {
    const p = part.trim()
    if (p.length >= 4 && p.length <= 22 && p.split(' ').length <= 3) seg.set(p, (seg.get(p) || 0) + 1)
  }
}
console.log('SEGMENTS')
for (const [p, n] of [...seg].sort((a, b) => b[1] - a[1]).slice(0, 150)) if (n >= 3) console.log(`S ${n} ${p}`)
