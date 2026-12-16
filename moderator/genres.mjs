// The app's movie genres, guessed from YouTube's title, description and tags.
export const GENRES = [
  ['דוקומנטרי', ['documentary', 'docu', 'דוקו', 'תיעודי', 'biography', 'history']],
  ['משפחה', ['family', 'kids', 'children', 'animated', 'animation', 'cartoon', 'christmas', 'holiday', 'ילדים', 'משפחה', 'אנימציה']],
  ['אקשן', ['action', 'martial arts', 'kung fu', 'war ', 'western', 'adventure', 'military', 'army', 'soldier', 'commando', 'mercenary', 'assassin', 'fight', 'אקשן', 'פעולה', 'מלחמה']],
  ['מתח', ['thriller', 'horror', 'crime', 'mystery', 'suspense', 'sci-fi', 'science fiction', 'מתח', 'אימה', 'פשע']],
  ['קומדיה', ['comedy', 'comedies', 'funny', 'rom-com', 'קומדיה', 'מצחיק']],
  ['דרמה', ['drama', 'romance', 'romantic', 'true story', 'דרמה', 'רומנטי']],
]
export function genreFor(snippet, fallback) {
  // A title that says "action" is an action movie, whatever else it says (owner wants many action movies).
  if (/\baction\b|אקשן/i.test(snippet.title || '')) return 'אקשן'
  // The title counts most (channels write the genre there: "Full Action Movie"), then tags, then the description.
  const parts = [
    [(snippet.title || '').toLowerCase(), 6],
    [(snippet.tags || []).join(' ').toLowerCase(), 2],
    [(snippet.description || '').slice(0, 600).toLowerCase(), 1],
  ]
  let best = null
  let bestScore = 0
  for (const [g, words] of GENRES) {
    const score = parts.reduce((n, [text, w]) => n + w * words.reduce((k, word) => k + (text.split(word).length - 1), 0), 0)
    if (score > bestScore) [best, bestScore] = [g, score]
  }
  return best || fallback || 'דרמה'
}
