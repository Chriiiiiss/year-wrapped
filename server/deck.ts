import { readFileSync } from 'node:fs'
import { z } from 'zod'
import type { Deck } from '../shared/contract'

const text = z.string().trim().min(1)
const id = { id: text }
const question = { ...id, type: z.literal('question'), prompt: text, explanation: text }
const indexed = { options: z.array(text).min(2), correctIndex: z.number().int().nonnegative() }
const slide = z.union([
  z.strictObject({ ...id, type: z.literal('chapter'), title: text, subtitle: text }),
  z.strictObject({ ...id, type: z.literal('stat'), value: text, caption: text }),
  z.strictObject({ ...id, type: z.literal('leaderboard'), limit: z.number().int().positive() }),
  z.strictObject({ ...question, ...indexed, mode: z.enum(['choice', 'boolean', 'person']) }),
  z.strictObject({ ...question, ...indexed, mode: z.literal('story'), quote: text }),
  z.strictObject({ ...question, mode: z.literal('estimate'), min: z.int(), max: z.int(), target: z.int() }),
])
const schema = z.strictObject({ mock: z.boolean(), slides: z.array(slide).min(4) })

export function loadDeck(path: string | URL = 'server/data/wrapped.mock.json') {
  const deck: Deck = schema.parse(JSON.parse(readFileSync(path, 'utf8')))
  const ids = new Set<string>()
  for (const slide of deck.slides) {
    if (ids.has(slide.id)) throw new Error(`Identifiant de slide dupliqué : ${slide.id}`)
    ids.add(slide.id)
    if (slide.type !== 'question') continue
    if (slide.mode === 'estimate') {
      if (slide.min >= slide.max || slide.target < slide.min || slide.target > slide.max) {
        throw new Error(`Bornes invalides : ${slide.id}`)
      }
    } else if (slide.correctIndex >= slide.options.length ||
        new Set(slide.options.map(option => option.toLocaleLowerCase('fr'))).size !== slide.options.length ||
        (slide.mode === 'boolean' && slide.options.join('/') !== 'Vrai/Faux')) {
      throw new Error(`Choix ou réponse invalides : ${slide.id}`)
    }
  }
  if (deck.slides.at(-1)?.type !== 'leaderboard') throw new Error('Le scénario doit finir sur un classement.')
  return deck
}
