// The app's movie genres, guessed from YouTube's title, description and tags.
export const GENRES = [
  ['דוקומנטרי', ['documentary', 'docu', 'דוקו', 'תיעודי', 'biography', 'history']],
  ['משפחה', ['family', 'kids', 'children', 'animated', 'animation', 'cartoon', 'christmas', 'holiday', 'ילדים', 'משפחה', 'אנימציה']],
  ['אקשן', ['action', 'martial arts', 'kung fu', 'war ', 'western', 'adventure', 'אקשן', 'פעולה', 'מלחמה']],
  ['מתח', ['thriller', 'horror', 'crime', 'mystery', 'suspense', 'sci-fi', 'science fiction', 'מתח', 'אימה', 'פשע']],
  ['קומדיה', ['comedy', 'comedies', 'funny', 'rom-com', 'קומדיה', 'מצחיק']],
  ['דרמה', ['drama', 'romance', 'romantic', 'true story', 'דרמה', 'רומנטי']],
]
export function genreFor(snippet, fallback) {
  const text = `${snippet.title || ''} ${(snippet.tags || []).join(' ')} ${(snippet.description || '').slice(0, 600)}`.toLowerCase()
  let best = null
  let bestScore = 0
  for (const [g, words] of GENRES) {
    const score = words.reduce((n, w) => n + (text.split(w).length - 1), 0)
    if (score > bestScore) [best, bestScore] = [g, score]
  }
  return best || fallback || 'דרמה'
}
