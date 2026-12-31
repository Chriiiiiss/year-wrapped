import { randomInt, randomUUID } from 'node:crypto'
import type { Answer, Deck, Me, PublicQuestion, Rank, Result, ServerQuestion, State } from '../shared/contract'

export type Player = { nickname: string; score: number; socketId: string | null }
type Round = {
  votes: Map<string, Answer>
  result: Result | null
  points: Map<string, 100>
}
const newRound = (): Round => ({ votes: new Map(), result: null, points: new Map() })

export function createRoom(deck: Deck) {
  return {
    code: String(randomInt(10_000)).padStart(4, '0'),
    hostToken: randomUUID(),
    hostSocketId: null as string | null,
    players: new Map<string, Player>(),
    deck,
    index: -1,
    version: 0,
    round: newRound(),
  }
}

export type Room = ReturnType<typeof createRoom>
export const currentSlide = (room: Room) => room.deck.slides[room.index]
export const finished = (room: Room) => room.index === room.deck.slides.length - 1

// Calcule une seule fois les gains de la manche : bonne option, ou toutes les estimations à la distance minimale.
function reveal(slide: ServerQuestion, votes: Map<string, Answer>): { result: Result, winners: string[] } {
  if (slide.mode === 'estimate') {
    const distances = [...votes].flatMap(([token, answer]) =>
      answer.kind === 'number' ? [[token, Math.abs(answer.value - slide.target)] as const] : [])
    const closestDistance = distances.length ? Math.min(...distances.map(([, distance]) => distance)) : null
    return {
      result: { kind: 'number', explanation: slide.explanation, target: slide.target, closestDistance },
      winners: distances.filter(([, distance]) => distance === closestDistance).map(([token]) => token),
    }
  }
  const counts = slide.options.map(() => 0)
  const winners: string[] = []
  for (const [token, answer] of votes) {
    if (answer.kind !== 'option') continue
    counts[answer.index] = (counts[answer.index] ?? 0) + 1
    if (answer.index === slide.correctIndex) winners.push(token)
  }
  return { result: { kind: 'option', explanation: slide.explanation, correctIndex: slide.correctIndex, counts }, winners }
}

export function advance(room: Room, version: number) {
  if (version !== room.version) return 'La présentation a déjà avancé.'
  const slide = currentSlide(room)
  if (slide?.type === 'question' && !room.round.result) {
    const { result, winners } = reveal(slide, room.round.votes)
    for (const token of winners) {
      const player = room.players.get(token)
      if (!player) continue
      player.score += 100
      room.round.points.set(token, 100)
    }
    room.round.result = result
  } else {
    if (finished(room)) return 'Le podium est final.'
    room.index++
    room.round = newRound()
  }
  room.version++
  return null
}

export function submitVote(room: Room, token: string, slideId: string, answer: Answer) {
  const slide = currentSlide(room)
  if (slide?.type !== 'question' || slide.id !== slideId || room.round.result) return 'Ce vote est fermé.'
  if (room.round.votes.has(token)) return 'Ta réponse est déjà enregistrée.'
  if (slide.mode === 'estimate') {
    if (answer.kind !== 'number' || answer.value < slide.min || answer.value > slide.max) {
      return `Saisis un nombre entier entre ${slide.min} et ${slide.max}.`
    }
  } else if (answer.kind !== 'option' || answer.index < 0 || answer.index >= slide.options.length) {
    return 'Ce choix est invalide.'
  }
  room.round.votes.set(token, answer)
  return null
}

function ranking(room: Room, limit: number): Rank[] {
  const players = [...room.players.values()].sort((a, b) =>
    b.score - a.score || a.nickname.localeCompare(b.nickname, 'fr'))
  let rank = 0
  let previousScore: number | undefined
  return players.flatMap(({ nickname, score }, index) => {
    if (score !== previousScore) rank = index + 1
    previousScore = score
    return rank <= limit ? [{ nickname, score, rank }] : []
  })
}

// Liste explicite des champs publics : ni solution, ni explication avant la révélation.
function publicQuestion(slide: ServerQuestion): PublicQuestion {
  const { type, prompt } = slide
  switch (slide.mode) {
    case 'estimate': return { type, prompt, mode: slide.mode, min: slide.min, max: slide.max }
    case 'story': return { type, prompt, mode: slide.mode, quote: slide.quote, options: [...slide.options] }
    default: return { type, prompt, mode: slide.mode, options: [...slide.options] }
  }
}

export function publicState(room: Room): State {
  const base = { code: room.code, version: room.version, mock: room.deck.mock, playerCount: room.players.size }
  const slide = currentSlide(room)
  if (!slide) return { ...base, phase: 'lobby', players: [...room.players.values()].map(player => player.nickname) }
  const progress = { ...base, slideId: slide.id, position: room.index + 1, total: room.deck.slides.length }
  switch (slide.type) {
    case 'chapter':
      return { ...progress, phase: 'display', slide: { type: 'chapter', title: slide.title, subtitle: slide.subtitle } }
    case 'stat':
      return { ...progress, phase: 'display', slide: { type: 'stat', value: slide.value, caption: slide.caption } }
    case 'leaderboard':
      return { ...progress, phase: 'display', slide: { type: 'leaderboard', limit: slide.limit }, ranking: ranking(room, slide.limit) }
    case 'question': {
      const view = { ...progress, slide: publicQuestion(slide), voteCount: room.round.votes.size }
      return room.round.result
        ? { ...view, phase: 'revealed', result: room.round.result }
        : { ...view, phase: 'open' }
    }
  }
}

export function privateState(room: Room, token: string, player: Player): Me {
  return {
    version: room.version,
    nickname: player.nickname,
    score: player.score,
    slideId: currentSlide(room)?.id ?? null,
    answer: room.round.votes.get(token) ?? null,
    points: room.round.result ? room.round.points.get(token) ?? 0 : null,
  }
}
