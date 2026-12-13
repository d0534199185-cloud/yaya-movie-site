// Loads TikTok's embed player from a clean network and reports whether a video plays.
import { chromium, devices } from 'playwright'
const ids = (process.env.TIKTOK_IDS || '7718581938751081746,6718335390845095173').split(',')
const browser = await chromium.launch()
for (const [label, opts] of [['desktop', {}], ['android', devices['Pixel 7']]]) {
  const ctx = await browser.newContext(opts)
  const page = await ctx.newPage()
  for (const id of ids) {
    await page.setContent(`<iframe src="https://www.tiktok.com/player/v1/${id}?autoplay=1&muted=1" width="360" height="640" allow="autoplay"></iframe>`)
    await page.waitForTimeout(9000)
    const frame = page.frames().find((f) => f.url().includes('/player/v1/'))
    const info = frame
      ? await frame.evaluate(() => {
          const v = document.querySelector('video')
          return { hasVideo: !!v, src: v ? (v.currentSrc || '').slice(0, 60) : '', time: v ? v.currentTime : 0, text: document.body.innerText.slice(0, 80).replace(/\s+/g, ' ') }
        })
      : 'no frame'
    console.log(label, id, JSON.stringify(info))
  }
  await ctx.close()
}
await browser.close()
