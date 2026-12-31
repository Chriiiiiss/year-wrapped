export function devConfig() {
  const origin = new URL(process.env.PUBLIC_ORIGIN ?? 'http://localhost:5173')
  if (origin.protocol !== 'http:' || origin.pathname !== '/' || !origin.port ||
      origin.username || origin.password || origin.search || origin.hash || origin.hostname === '0.0.0.0') {
    throw new Error('PUBLIC_ORIGIN doit être une adresse HTTP locale avec un port explicite.')
  }
  return { origin, socketPort: 3100 }
}
