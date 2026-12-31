import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import type { Me, State } from '../../shared/contract'
import { Spark } from './art'
import { useParty } from './party'
import type { PartyActions } from './party'
import { Brand, letter, Notice } from './shared-ui'

type Open = Extract<State, { phase: 'open' }>

function PhoneHeader({ me }: { me?: Me | null }) {
  return <header className="phone-header">
    <div><Brand /><span className="demo-tag">Démo</span></div>
    {me && <span className="score" aria-label={`${me.score} points`}>{me.score} <small>pts</small></span>}
  </header>
}

export function Join({ actions }: { actions: PartyActions }) {
  const { code: routeCode } = useParams()
  const navigate = useNavigate()
  const { connection, pending, session } = useParty()
  const [code, setCode] = useState('')
  const [nickname, setNickname] = useState('')
  const fixedCode = routeCode && /^\d{4}$/.test(routeCode) ? routeCode : null
  const roomCode = fixedCode ?? code
  const canJoin = connection === 'ready' && !pending && /^\d{4}$/.test(roomCode) && !!nickname.trim()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (canJoin && await actions.join(roomCode, nickname)) navigate(`/play/${roomCode}`, { replace: true })
  }
  if (session?.role === 'player' && session.code === routeCode) return <Navigate to={`/play/${session.code}`} replace />

  return <main className="phone phone-join">
    <PhoneHeader />
    <section className="join-intro"><Spark className="join-spark" /><p className="eyebrow">L’album du Nouvel An</p><h1>Rejoins<br />la partie</h1></section>
    <form className="join-form" onSubmit={submit}>
      {fixedCode ? <p className="room-chip">Code <strong>{fixedCode}</strong></p> : <div>
        <label htmlFor="code">Code de la partie</label>
        <input id="code" type="text" inputMode="numeric" autoComplete="off" placeholder="4 chiffres" pattern="[0-9]{4}" maxLength={4} value={code} required onChange={event => setCode(event.currentTarget.value.replace(/\D/g, ''))} />
      </div>}
      <div><label htmlFor="nickname">Ton pseudo</label>
        <input id="nickname" autoComplete="nickname" placeholder="Comme on t’appelle" maxLength={20} required value={nickname} onChange={event => setNickname(event.currentTarget.value)} />
      </div>
      <button className="primary" disabled={!canJoin}>{pending ? 'Connexion…' : 'Rejoindre'}</button>
      <Notice />
    </form>
  </main>
}

function Vote({ state, me, actions }: { state: Open; me: Me | null; actions: PartyActions }) {
  const [selected, setSelected] = useState<number | null>(null)
  const { pending, connection } = useParty()
  const confirmed = me?.answer?.kind === 'option' ? me.answer.index : null
  const active = confirmed ?? selected
  const choices = state.slide.mode === 'choice' ? state.slide.options : []
  const enabled = connection === 'ready' && !pending && confirmed === null
  return <form className="vote-form" onSubmit={event => {
    event.preventDefault()
    if (enabled && selected !== null) void actions.vote(state.slideId, selected)
  }}>
    <p className="eyebrow">À toi de jouer</p><h1>{state.slide.prompt}</h1>
    <div className="phone-options" role="group" aria-label="Choix de réponse">
      {choices.map((option, index) => <button key={option} type="button" className={`phone-option${active === index ? ' selected' : ''}`}
        aria-pressed={active === index} disabled={!enabled} onClick={() => setSelected(index)}>
        <span className="option-letter">{letter(index)}</span><strong>{option}</strong>{active === index && <span className="phone-check" aria-hidden="true">✓</span>}
      </button>)}
    </div>
    <div className="vote-actions"><Notice />{confirmed === null
      ? <button className="primary" disabled={!enabled || selected === null}>{pending ? 'Envoi…' : 'Valider'}</button>
      : <p className="confirmed" role="status"><span aria-hidden="true">✓</span> Réponse enregistrée</p>}</div>
  </form>
}

export function Play({ actions }: { actions: PartyActions }) {
  const { code } = useParams()
  const { state, me, session, connection } = useParty()
  if (!session && connection === 'ready') return <Navigate to={`/join/${code ?? ''}`} replace />
  if (session && session.code !== code) return <Navigate to={`/play/${session.code}`} replace />
  if (!state || state.code !== code) return <main className="phone"><PhoneHeader /><Notice /></main>
  const currentMe = me?.version === state.version ? me : null
  const final = state.phase === 'display' && state.slide.type === 'leaderboard'
  return <main className={`phone phone-play${state.phase === 'revealed' ? ' phone-reveal' : ''}`}>
    <PhoneHeader me={me} />
    {state.phase === 'open' ? <Vote key={state.slideId} state={state} me={currentMe} actions={actions} /> : <>
      <section className="phone-wait">
        <Spark className="wait-spark" />
        {state.phase === 'revealed' ? <>
          <p className="eyebrow">Résultat de la manche</p>
          {currentMe?.points != null && <h1 className="gain">+{currentMe.points} <span>pts</span></h1>}
          {state.result.kind === 'option' && state.slide.mode === 'choice' && <p>Bonne réponse : <strong>{state.slide.options[state.result.correctIndex]}</strong></p>}
        </> : <>
          <p className="eyebrow">{state.phase === 'lobby' ? 'Tu es dans la partie' : final ? 'Fin de la partie' : 'La suite est sur grand écran'}</p>
          <h1>{final ? 'Podium sur la TV' : 'Regarde la TV'}</h1>
          {state.phase === 'lobby' && <p>La partie va commencer.</p>}
        </>}
      </section>
      <Notice />
    </>}
  </main>
}

export function NotFound() {
  return <main className="phone"><PhoneHeader /><h1>Page introuvable</h1><Link to="/">Rejoindre la partie</Link></main>
}
