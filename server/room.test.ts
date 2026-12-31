import assert from 'node:assert/strict'
import test from 'node:test'
import { loadDeck } from './deck'
import { advance, createRoom, finished, privateState, publicState, submitVote } from './room'
import type { Room } from './room'

function roomWith(nicknames: string[]) {
  const room = createRoom(loadDeck())
  for (const nickname of nicknames) room.players.set(nickname, { nickname, score: 0, socketId: null })
  return room
}

function goTo(room: Room, slideId: string) {
  while (room.deck.slides[room.index]?.id !== slideId) assert.equal(advance(room, room.version), null)
}

// GAME_ENGINE.md : cible 5, votes 4, 6 et 9, gains respectifs 100, 100 et 0.
test('toutes les meilleures estimations ex æquo gagnent 100 points', () => {
  const room = roomWith(['Camille', 'Noé', 'Zoé'])
  goTo(room, 's15')
  const open = publicState(room)
  assert(open.phase === 'open' && open.slide.mode === 'estimate')
  assert.equal('target' in open.slide, false)
  assert.equal(submitVote(room, 'Camille', 's15', { kind: 'number', value: 4 }), null)
  assert.equal(submitVote(room, 'Noé', 's15', { kind: 'number', value: 6 }), null)
  assert.equal(submitVote(room, 'Zoé', 's15', { kind: 'number', value: 9 }), null)
  assert.equal(advance(room, room.version), null)
  const revealed = publicState(room)
  assert(revealed.phase === 'revealed')
  assert.deepEqual(revealed.result, { kind: 'number', explanation: 'Sur 14 réponses, 5 dans la tranche la plus haute.', target: 5, closestDistance: 1 })
  assert.deepEqual(['Camille', 'Noé', 'Zoé'].map(token => privateState(room, token, room.players.get(token)!).points), [100, 100, 0])
  assert.deepEqual([...room.players.values()].map(player => player.score), [100, 100, 0])
})

// GAME_ENGINE.md : sans aucun vote, closestDistance vaut null et personne ne marque.
test('une estimation sans vote ne donne aucun point', () => {
  const room = roomWith(['Camille'])
  goTo(room, 's23')
  assert.equal(advance(room, room.version), null)
  const revealed = publicState(room)
  assert(revealed.phase === 'revealed' && revealed.result.kind === 'number')
  assert.equal(revealed.result.closestDistance, null)
  assert.equal(room.players.get('Camille')!.score, 0)
})

// GAME_ENGINE.md : refuser une réponse d’un autre type, hors bornes ou déjà reçue.
test('une estimation refuse un choix, un nombre hors bornes et un second envoi', () => {
  const room = roomWith(['Camille'])
  goTo(room, 's15')
  assert.notEqual(submitVote(room, 'Camille', 's15', { kind: 'option', index: 0 }), null)
  assert.notEqual(submitVote(room, 'Camille', 's15', { kind: 'number', value: 15 }), null)
  assert.notEqual(submitVote(room, 'Camille', 's15', { kind: 'number', value: -1 }), null)
  assert.equal(submitVote(room, 'Camille', 's15', { kind: 'number', value: 14 }), null)
  assert.notEqual(submitVote(room, 'Camille', 's15', { kind: 'number', value: 5 }), null)
  assert.deepEqual(privateState(room, 'Camille', room.players.get('Camille')!).answer, { kind: 'number', value: 14 })
})

// PRODUCT.md : classement intermédiaire après un chapitre, podium final en dernière slide.
test('le classement intermédiaire laisse la partie continuer et seul le dernier est final', () => {
  const room = roomWith(['Camille'])
  goTo(room, 's12')
  const middle = publicState(room)
  assert('ranking' in middle && middle.position < middle.total)
  assert.equal(finished(room), false)
  assert.equal(advance(room, room.version), null)
  assert.equal(room.deck.slides[room.index]?.id, 's13')
  goTo(room, 's24')
  assert.equal(finished(room), true)
  assert.notEqual(advance(room, room.version), null)
})

// PRODUCT.md : l’anecdote reprend la citation sur le téléphone, sans la solution avant révélation.
test('une anecdote publie sa citation et ses prénoms sans la bonne réponse', () => {
  const room = roomWith([])
  goTo(room, 's04')
  const open = publicState(room)
  assert(open.phase === 'open' && open.slide.mode === 'story')
  assert.deepEqual(Object.keys(open.slide).sort(), ['mode', 'options', 'prompt', 'quote', 'type'])
  assert.equal(open.slide.quote, 'J’ai pris un train pour Vienne. Je voulais aller en Autriche, j’ai fini en Isère.')
})
