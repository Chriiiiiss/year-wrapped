// Ce module ne contient aucune donnée du questionnaire.
export type Chapter = { type: 'chapter', title: string, subtitle: string }
export type Stat = { type: 'stat', value: string, caption: string }
export type Leaderboard = { type: 'leaderboard', limit: number }
export type Options = (
  | { mode: 'story', quote: string }
  | { mode: 'choice' | 'boolean' | 'person' }
) & { options: string[] }
export type Estimate = { mode: 'estimate', min: number, max: number }
type QuestionBase = { type: 'question', prompt: string }
export type PublicQuestion = QuestionBase & (Options | Estimate)
export type ServerQuestion = QuestionBase & { explanation: string } & (
  | (Options & { correctIndex: number })
  | (Estimate & { target: number })
)
export type Screen = Chapter | Stat | Leaderboard
export type Deck = { mock: boolean, slides: Array<{ id: string } & (Screen | ServerQuestion)> }
export type Answer = { kind: 'option', index: number } | { kind: 'number', value: number }
export type Result = { explanation: string } & (
  | { kind: 'option', correctIndex: number, counts: number[] }
  | { kind: 'number', target: number, closestDistance: number | null }
)
export type Rank = { nickname: string, score: number, rank: number }
type Progress = { slideId: string, position: number, total: number }
export type State = {
  code: string, version: number, mock: boolean, playerCount: number
} & (
  | { phase: 'lobby', players: string[] }
  | (Progress & { phase: 'display', slide: Chapter | Stat })
  | (Progress & { phase: 'display', slide: Leaderboard, ranking: Rank[] })
  | (Progress & { phase: 'open', slide: PublicQuestion, voteCount: number })
  | (Progress & { phase: 'revealed', slide: PublicQuestion, voteCount: number, result: Result })
)
export type Me = {
  version: number, nickname: string, score: number, slideId: string | null,
  answer: Answer | null, points: 0 | 100 | null
}
type Ack<T = undefined> = (result: { ok: true, data: T } | { ok: false, error: string }) => void
export interface ClientToServerEvents {
  'host:create': (input: { hostKey: string }, ack: Ack<{ code: string, hostToken: string }>) => void
  'player:join': (input: { code: string, nickname: string }, ack: Ack<{ playerToken: string }>) => void
  'resume': (input: { code: string, token: string }, ack: Ack) => void
  'host:advance': (input: { version: number }, ack: Ack) => void
  'player:answer': (input: { slideId: string, answer: Answer }, ack: Ack) => void
}
export interface ServerToClientEvents {
  'state': (value: State) => void
  'me': (value: Me) => void
}
