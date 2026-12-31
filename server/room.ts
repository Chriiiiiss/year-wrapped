import { randomInt, randomUUID } from 'node:crypto'
import type { Answer, Me, Rank, Result, State } from '../shared/contract'
import type { DemoDeck } from './deck'

export type Player = { nickname: string; score: number; socketId: string | null }
type Round = {
  votes: Map<string, number>
  result: Extract<Result, { kind: 'option' }> | null
}
const newRound = (): Round => ({ votes: new Map(), result: null })

export function createRoom(deck: DemoDeck) {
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
export const currentSlide = (room: Room) => room.deck[room.index]

export function advance(room: Room, version: number) {
  if (version !== room.version) return 'La présentation a déjà avancé.'
  const slide = currentSlide(room)
  if (slide?.type === 'question' && !room.round.result) {
    const counts = slide.options.map(() => 0)
    for (const [token, index] of room.round.votes) {
      counts[index] = (counts[index] ?? 0) + 1
      const player = room.players.get(token)
      if (player && index === slide.correctIndex) player.score += 100
    }
    room.round.result = { kind: 'option', explanation: slide.explanation, correctIndex: slide.correctIndex, counts }
  } else {
    if (room.index === room.deck.length - 1) return 'Le podium est final.'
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
  if (answer.kind !== 'option' || answer.index < 0 || answer.index >= slide.options.length) {
    return 'Ce choix est invalide.'
  }
  room.round.votes.set(token, answer.index)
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

export function publicState(room: Room): State {
  const base = { code: room.code, version: room.version, mock: true, playerCount: room.players.size }
  const slide = currentSlide(room)
  if (!slide) return { ...base, phase: 'lobby', players: [...room.players.values()].map(player => player.nickname) }
  const progress = { ...base, slideId: slide.id, position: room.index + 1, total: room.deck.length }
  switch (slide.type) {
    case 'chapter':
      return { ...progress, phase: 'display', slide: { type: 'chapter', title: slide.title, subtitle: slide.subtitle } }
    case 'stat':
      return { ...progress, phase: 'display', slide: { type: 'stat', value: slide.value, caption: slide.caption } }
    case 'leaderboard':
      return { ...progress, phase: 'display', slide: { type: 'leaderboard', limit: slide.limit }, ranking: ranking(room, slide.limit) }
    case 'question': {
      const view = { ...progress, slide: { type: 'question', mode: slide.mode, prompt: slide.prompt, options: slide.options } as const, voteCount: room.round.votes.size }
      return room.round.result
        ? { ...view, phase: 'revealed', result: room.round.result }
        : { ...view, phase: 'open' }
    }
  }
}

export function privateState(room: Room, token: string, player: Player): Me {
  const option = room.round.votes.get(token)
  return {
    version: room.version,
    nickname: player.nickname,
    score: player.score,
    slideId: currentSlide(room)?.id ?? null,
    answer: option === undefined ? null : { kind: 'option', index: option },
    points: room.round.result ? option === room.round.result.correctIndex ? 100 : 0 : null,
  }
}
