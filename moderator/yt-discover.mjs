// One-off: looks for each comedian's own YouTube channel (logs candidates; nothing is saved).
import { COMEDIANS } from './comedians.mjs'
const KEY = process.env.YOUTUBE_API_KEY
const API = 'https://www.googleapis.com/youtube/v3'
const yt = async (p, q) => (await fetch(`${API}/${p}?${new URLSearchParams({ ...q, key: KEY })}`)).json()
for (const c of COMEDIANS) {
  if (c.channelId) continue
  const r = await yt('search', { part: 'snippet', type: 'channel', q: c.name, maxResults: '3', regionCode: 'IL' })
  if (r.error) {
    console.log(`ERR ${c.name}: ${r.error.message}`)
    break
  }
  const ids = (r.items || []).map((i) => i.snippet.channelId)
  const info = ids.length ? await yt('channels', { part: 'snippet,statistics', id: ids.join(',') }) : { items: [] }
  for (const ch of info.items || []) {
    console.log(`C ${c.id} | ${ch.id} | ${ch.snippet.title} | ${ch.snippet.customUrl || ''} | subs ${ch.statistics.subscriberCount} | videos ${ch.statistics.videoCount}`)
  }
}
