// node scripts/check-deck.mjs [chemin] [--live]
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const path = process.argv.slice(2).find(a => a !== '--live') ?? 'server/data/wrapped.mock.json'
const deck = JSON.parse(readFileSync(path, 'utf8'))
const {slides} = deck
assert(typeof deck.mock === 'boolean' && Array.isArray(slides) && slides.length, 'Deck invalide')
assert(Object.keys(deck).every(k=>['mock','slides'].includes(k)), 'Contenu inattendu à la racine')
if (process.argv.includes('--live')) assert.equal(deck.mock,false,'Le scénario est encore fictif')
const ids = new Set()
const modes = new Set()
const filled = str => typeof str==='string' && str.trim().length>0
let questions = 0
for (const s of slides) {
  const valid = (test, why) => assert(test, (s.id ?? '?')+' — '+why)
  valid(filled(s.id) && !ids.has(s.id),'identifiant vide ou dupliqué')
  ids.add(s.id)
  if (s.type==='chapter') valid(filled(s.title) && filled(s.subtitle),'titre ou sous-titre absent')
  else if (s.type==='stat') valid(filled(s.value) && filled(s.caption),'statistique incomplète')
  else if (s.type==='leaderboard') valid(Number.isInteger(s.limit) && s.limit>0,'limite invalide')
  else {
    valid(s.type==='question' && filled(s.prompt) && filled(s.explanation),'question ou explication invalide')
    valid(['choice','story','person','boolean','estimate'].includes(s.mode),'mode inconnu')
    modes.add(s.mode)
    questions++
    if (s.mode==='estimate') {
      valid([s.min,s.max,s.target].every(Number.isSafeInteger) && s.min<s.max && s.min<=s.target && s.target<=s.max,'bornes ou cible invalides')
      valid(!('options' in s || 'correctIndex' in s),'estimation avec options')
    } else {
      const o=s.options
      valid(Array.isArray(o) && o.length>=2 && o.every(filled) && new Set(o.map(v=>v.trim().toLowerCase())).size===o.length,'options invalides')
      valid(Number.isInteger(s.correctIndex) && s.correctIndex>=0 && s.correctIndex<o.length,'index de réponse invalide')
      valid(!('target' in s),'cible inattendue')
      if(s.mode==='boolean') valid(o.length===2 && o[0]==='Vrai' && o[1]==='Faux','ordre Vrai/Faux attendu')
      if(s.mode==='story') valid(filled(s.quote),'anecdote absente')
    }
  }
}
assert(questions>0 && slides.at(-1).type==='leaderboard','Prévoir des questions et un classement final')
console.log(deck.mock?'DÉMO':'RÉEL',slides.length,'slides,',questions,'questions,',modes.size,'formats')
