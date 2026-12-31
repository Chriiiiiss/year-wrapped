import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { motion, useReducedMotion } from 'motion/react'
import type { Chapter as ChapterSlide, State } from '../../shared/contract'
import { Plane, Spark } from './art'
import { useParty } from './party'
import type { PartyActions } from './party'
import { Brand, letter, Notice } from './shared-ui'

type Display<T extends string> = Extract<State, { phase: 'display'; slide: { type: T } }>
type Question = Extract<State, { phase: 'open' | 'revealed' }>

function Lobby({ state }: { state: Extract<State, { phase: 'lobby' }> }) {
  const [origin, setOrigin] = useState<string | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/config', { signal: controller.signal }).then(response => {
      if (!response.ok) throw new Error('Configuration indisponible')
      return response.json() as Promise<{ publicOrigin: string }>
    }).then(config => setOrigin(config.publicOrigin)).catch(() => {})
    return () => controller.abort()
  }, [])
  const url = origin ? new URL(`/join/${state.code}`, origin) : null
  return <section className="lobby-content" aria-labelledby="lobby-title">
    <div className="lobby-main">
      <div className="album-title">
        <p className="eyebrow">L’album du Nouvel An</p>
        <h1 id="lobby-title">Notre année <span>2026<Spark className="year-spark" /></span></h1>
        <p className="album-note">Le récap qu’on joue ensemble.</p>
      </div>
      {url && <div className="invite">
        <div className="qr-frame"><QRCodeSVG value={url.href} size={160} marginSize={4} title="Scanner pour rejoindre la partie" /></div>
        <div className="invite-text">
          <p>Scanne pour jouer</p>
          <a href={url.href}>{url.host}</a>
          <strong aria-label={`Code ${state.code.split('').join(' ')}`}>{state.code}</strong>
        </div>
      </div>}
    </div>
    <div className="lobby-guests">
      <h2>{state.playerCount ? `${state.playerCount} ${state.playerCount === 1 ? 'invité' : 'invités'}` : 'En attente des invités'}</h2>
      {!!state.players.length && <ul aria-label="Invités inscrits">{state.players.map(nickname => <li key={nickname}>{nickname}</li>)}</ul>}
    </div>
  </section>
}

function Chapter({ title, subtitle }: ChapterSlide) {
  return <section className="chapter-content">
    <div className="chapter-copy"><p className="eyebrow">Le chapitre</p><h1>{title}</h1><p>{subtitle}</p></div>
    <div className="travel-art"><Spark className="travel-spark" /><Plane className="travel-plane" /></div>
  </section>
}

function Stat({ value, caption }: { value: string; caption: string }) {
  const fraction = /^(\d+)( sur \d+)$/.exec(value)
  return <section className="stat-content">
    <p className="eyebrow">Dans les chiffres</p>
    <h1 className="stat-number">{fraction ? <>{fraction[1]}<span>{fraction[2]}</span></> : value}</h1>
    <p className="stat-caption">{caption}</p>
    <Plane className="stat-plane" />
  </section>
}

function QuestionScreen({ state }: { state: Question }) {
  const { slide } = state
  return <section className="question-content">
    <div className="question-top"><p className="eyebrow">{state.phase === 'revealed' ? 'La réponse' : 'À vous de jouer'}</p><p className="vote-tally" role="status">Votes <strong>{state.voteCount}/{state.playerCount}</strong></p></div>
    <h1 className={slide.prompt.length > 70 ? 'long' : undefined}>{slide.prompt}</h1>
    {slide.mode === 'story' && <blockquote className="tv-quote">« {slide.quote} »</blockquote>}
    {slide.mode === 'estimate' ? <Estimate state={state} min={slide.min} max={slide.max} /> : <Choices state={state} options={slide.options} lettered={slide.mode !== 'boolean'} />}
    {state.phase === 'revealed' && <p className="solution-note">{state.result.explanation}</p>}
  </section>
}

function Choices({ state, options, lettered }: { state: Question; options: string[]; lettered: boolean }) {
  const result = state.phase === 'revealed' && state.result.kind === 'option' ? state.result : null
  return <ol className={`tv-options${options.length > 6 ? ' many' : ''}`}>
    {options.map((option, index) => <li key={option} className={index === result?.correctIndex ? 'correct' : ''}>
      {lettered && <span className="option-letter">{letter(index)}</span>}<strong>{option}</strong>
      {index === result?.correctIndex && <span className="tv-check" aria-label="Bonne réponse">✓</span>}
      {result && <span className="option-count" aria-label={`${result.counts[index] ?? 0} votes`}>{result.counts[index] ?? 0}</span>}
    </li>)}
  </ol>
}

function Estimate({ state, min, max }: { state: Question; min: number; max: number }) {
  const result = state.phase === 'revealed' && state.result.kind === 'number' ? state.result : null
  if (!result) return <p className="tv-bounds">Un nombre entier entre <strong>{min}</strong> et <strong>{max}</strong></p>
  const distance = result.closestDistance
  return <div className="tv-target">
    <strong>{result.target.toLocaleString('fr-FR')}</strong>
    <p>{distance === null ? 'Aucune estimation reçue.' : distance === 0 ? 'Au moins une estimation exacte.' : `Meilleur écart : ${distance.toLocaleString('fr-FR')}`}</p>
  </div>
}

// Origine du chronomètre gardée par room dans l’onglet hôte, pour survivre à la veille et au rechargement.
function useElapsedMinutes(code: string | undefined, started: boolean) {
  const [start, setStart] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!code || !started) return setStart(null)
    const key = `wrapped:host:start:${code}`
    const saved = Number(sessionStorage.getItem(key))
    const value = Number.isFinite(saved) && saved > 0 ? saved : Date.now()
    sessionStorage.setItem(key, String(value))
    setStart(value)
  }, [code, started])
  useEffect(() => {
    if (start === null) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 5000)
    return () => clearInterval(timer)
  }, [start])
  return start === null ? 0 : Math.max(0, Math.floor((now - start) / 60_000))
}

function Ranking({ state, final }: { state: Display<'leaderboard'>; final: boolean }) {
  return <section className="podium-content"><div className={`podium-title${final ? '' : ' midway'}`}><p className="eyebrow">{final ? 'Fin de la partie' : 'À mi-parcours'}</p><h1>{final ? 'Le podium' : 'Le classement'}</h1><Spark className="podium-spark" /></div>
    {state.ranking.length ? <ol className={`ranking${state.ranking.length > 6 ? ' compact' : ''}`}>
      {state.ranking.map(({ nickname, rank, score }) => <li key={nickname} data-rank={rank}>
        <span className="rank-number" aria-label={`Rang ${rank}`}>{String(rank).padStart(2, '0')}</span><strong>{nickname}</strong><span>{score} <small>pts</small></span>
      </li>)}
    </ol> : <p>Aucun invité dans cette partie.</p>}
  </section>
}

function Setup({ actions }: { actions: PartyActions }) {
  const { connection, pending, session } = useParty()
  const [key, setKey] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!key.trim()) return
    await actions.create(key.trim())
  }
  return <main className="setup-bg"><div className="setup-card">
    <Brand /><p className="eyebrow">Espace organisateur</p><h1>Ouvrir la partie</h1>
    {!session && <form onSubmit={submit}>
      <label htmlFor="host-key">Clé organisateur</label>
      <input id="host-key" type="password" autoComplete="off" required maxLength={256} value={key} onChange={event => setKey(event.currentTarget.value)} />
      <button className="primary" disabled={connection !== 'ready' || pending || !key.trim()}>{pending ? 'Ouverture…' : 'Créer la partie'}</button>
    </form>}
    <Notice />
  </div><Spark className="setup-spark" /></main>
}

export function Host({ actions }: { actions: PartyActions }) {
  const { connection, pending, session, state } = useParty()
  const reduced = useReducedMotion()
  const final = state?.phase === 'display' && state.slide.type === 'leaderboard' && state.position === state.total
  const minutes = useElapsedMinutes(state?.code, !!state && state.phase !== 'lobby')
  // Une seule salve, à l’arrivée sur le podium final depuis la slide précédente, jamais après un rechargement.
  const previousSlide = useRef<string | null | undefined>(undefined)
  const [celebrate, setCelebrate] = useState(false)
  const slideId = state ? 'slideId' in state ? state.slideId : null : undefined
  useEffect(() => {
    if (slideId === undefined) return
    setCelebrate(final && previousSlide.current !== undefined && previousSlide.current !== slideId)
    previousSlide.current = slideId
  }, [slideId, final])
  const canAdvance = connection === 'ready' && !pending && !!state && session?.role === 'host' && !final
  const advance = actions.advance
  const version = state?.version
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.code !== 'Space' || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.target instanceof Element && event.target.closest('input,textarea,select,button,a,[contenteditable]')) return
      if (!canAdvance || version === undefined) return
      event.preventDefault()
      void advance(version)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [canAdvance, version, advance])

  if (!state || session?.role !== 'host') return <Setup actions={actions} />
  const tone = state.phase === 'lobby' ? 'lobby' : state.phase === 'open' ? 'question' : state.phase === 'revealed' ? 'reveal' : state.slide.type
  const label = state.phase === 'lobby' ? 'Démarrer' : state.phase === 'open' ? 'Révéler la réponse' : 'Continuer'
  let body
  if (state.phase === 'lobby') body = <Lobby state={state} />
  else if (state.phase === 'open' || state.phase === 'revealed') body = <QuestionScreen state={state} />
  else if (state.slide.type === 'chapter') body = <Chapter {...state.slide} />
  else if (state.slide.type === 'stat') body = <Stat {...state.slide} />
  else if ('ranking' in state) body = <Ranking state={state} final={final} />

  return <main className={`stage ${tone}`}>
    <header className="stage-header"><Brand />{state.mock && <span className="demo-tag">Démo</span>}</header>
    <motion.div className="stage-body" key={state.version} initial={reduced ? false : { opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .24 }}>
      {body}
      {celebrate && !reduced && <div className="confetti" aria-hidden="true">{Array.from({ length: 10 }, (_, index) => <i key={index} style={{ left: `${7 + index * 9}%`, animationDelay: `${(index % 4) * 29}ms` }} />)}</div>}
    </motion.div>
    <footer className="stage-footer">{state.phase !== 'lobby' && <p className="stage-progress" aria-label={`Slide ${state.position} sur ${state.total}, ${minutes} minutes écoulées`}>
      <span>{state.position}/{state.total}</span><span>{minutes} min</span></p>}<Notice />{!final && <button className="advance" disabled={!canAdvance} onClick={() => void advance(state.version)}>{label} <kbd>Espace</kbd></button>}</footer>
  </main>
}
