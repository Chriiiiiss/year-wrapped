import { useParty } from './party'

export const letter = (index: number) => String.fromCharCode(65 + index)

export function Brand() {
  return <span className="brand"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 8h14M5 16h14M8 5v14m8-14v14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"/><circle cx="12" cy="12" r="10.8" stroke="currentColor" strokeWidth="1.7"/></svg>Wrapped Party</span>
}

export function Notice() {
  const { connection, error } = useParty()
  if (connection !== 'ready') {
    return <p className="notice" role="status">{connection === 'offline' ? 'Connexion interrompue. La partie reprend au retour du réseau.' : 'Connexion à la partie…'}</p>
  }
  return error ? <p className="notice" role="alert">{error}</p> : null
}
