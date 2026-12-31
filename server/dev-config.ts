export function devConfig() {
  const production = process.env.NODE_ENV === 'production'
  if (production && !process.env.PUBLIC_ORIGIN) throw new Error('Définis PUBLIC_ORIGIN.')
  const origin = new URL(process.env.PUBLIC_ORIGIN ?? 'http://localhost:5173')
  if (!['http:', 'https:'].includes(origin.protocol) || origin.pathname !== '/' ||
      origin.username || origin.password || origin.search || origin.hash || origin.hostname === '0.0.0.0' ||
      (!production && (origin.protocol !== 'http:' || !origin.port))) {
    throw new Error('PUBLIC_ORIGIN doit être une origine HTTP(S) valide.')
  }
  return { origin, socketPort: 3100 }
}
