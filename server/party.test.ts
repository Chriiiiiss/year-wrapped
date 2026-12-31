import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { io } from 'socket.io-client'
import type { Socket } from 'socket.io-client'
import type { ClientToServerEvents, Me, ServerToClientEvents, State } from '../shared/contract'
import { loadDeck } from './deck'
import { createPartyServer } from './party'

type Client = Socket<ServerToClientEvents, ClientToServerEvents>

function observe<T>(subscribe: (receive: (value: T) => void) => void) {
  let latest: T | undefined
  const listeners = new Set<(value: T) => void>()
  subscribe(value => {
    latest = value
    listeners.forEach(listener => listener(value))
  })
  return (matches: (value: T) => boolean): Promise<T> => {
    if (latest !== undefined && matches(latest)) return Promise.resolve(latest)
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        listeners.delete(onValue)
        reject(new Error('État attendu non reçu.'))
      }, 2000)
      function onValue(value: T) {
        if (!matches(value)) return
        listeners.delete(onValue)
        clearTimeout(timeout)
        resolve(value)
      }
      listeners.add(onValue)
    })
  }
}

// ROADMAP.md, M1 : jouer Japon contre Italie, reprendre les deux rôles et rejouer la version périmée.
// GAME_ENGINE.md : autorité de l’hôte, réponse unique et projection sans solution avant révélation.
// ROADMAP.md, M3 : le scénario complet reste accessible jusqu’au podium final.
test('la reprise conserve le vote, la révélation ne marque qu’une fois et la TV retrouve le podium', async () => {
  const hostKey = 'demo-test-organisateur'
  const deck = loadDeck()
  const { http, io: server } = createPartyServer({ deck, hostKey, origin: 'http://localhost:5173' })
  const clients: Client[] = []
  try {
    http.listen(0, '127.0.0.1')
    await once(http, 'listening')
    const address = http.address()
    assert(address && typeof address !== 'string')

    async function connect() {
      assert(address && typeof address !== 'string')
      const socket: Client = io(`http://127.0.0.1:${address.port}`, { forceNew: true, reconnection: false, autoConnect: false })
      clients.push(socket)
      const state = observe<State>(receive => socket.on('state', receive))
      const me = observe<Me>(receive => socket.on('me', receive))
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve).once('connect_error', reject).connect()
      })
      return { socket, send: socket.timeout(2000), state, me }
    }

    const host = await connect()
    assert.equal((await host.send.emitWithAck('host:create', { hostKey: 'incorrecte' })).ok, false)
    const made = await host.send.emitWithAck('host:create', { hostKey })
    assert(made.ok)
    const { code, hostToken } = made.data
    assert.match(code, /^\d{4}$/)
    assert.equal((await host.send.emitWithAck('host:create', { hostKey })).ok, false)

    const first = await connect()
    const second = await connect()
    const firstJoin = await first.send.emitWithAck('player:join', { code, nickname: ' Camille ' })
    assert(firstJoin.ok)
    assert.equal((await second.send.emitWithAck('player:join', { code, nickname: 'camille' })).ok, false)
    assert.equal((await second.send.emitWithAck('player:join', { code, nickname: 'Noé' })).ok, true)
    const lobby = await host.state(state => state.phase === 'lobby' && state.playerCount === 2)
    assert(lobby.phase === 'lobby')
    assert.deepEqual(lobby.players, ['Camille', 'Noé'])
    assert.equal((await first.send.emitWithAck('host:advance', { version: lobby.version })).ok, false)

    assert.equal((await host.send.emitWithAck('host:advance', { version: lobby.version })).ok, true)
    const chapter = await host.state(state => state.phase === 'display' && state.slide.type === 'chapter')
    assert('slideId' in chapter)
    assert.equal(chapter.slideId, 's01')
    assert.equal((await host.send.emitWithAck('host:advance', { version: chapter.version })).ok, true)
    const stat = await host.state(state => state.phase === 'display' && state.slide.type === 'stat')
    assert('slideId' in stat)
    assert.equal(stat.slideId, 's02')
    assert.equal((await host.send.emitWithAck('host:advance', { version: stat.version })).ok, true)
    const open = await first.state(state => state.phase === 'open')
    assert(open.phase === 'open' && open.slide.mode === 'choice')
    assert.equal(open.slideId, 's03')
    assert.equal(open.total, deck.slides.length)
    assert.deepEqual(Object.keys(open).sort(), ['code', 'mock', 'phase', 'playerCount', 'position', 'slide', 'slideId', 'total', 'version', 'voteCount'])
    assert.deepEqual(Object.keys(open.slide).sort(), ['mode', 'options', 'prompt', 'type'])
    const japan = open.slide.options.indexOf('Japon')
    const italy = open.slide.options.indexOf('Italie')
    assert(japan >= 0 && italy >= 0)

    assert.equal((await first.send.emitWithAck('player:answer', { slideId: 's02', answer: { kind: 'option', index: japan } })).ok, false)
    assert.equal((await first.send.emitWithAck('player:answer', { slideId: open.slideId, answer: { kind: 'number', value: 0 } })).ok, false)
    assert.equal((await first.send.emitWithAck('player:answer', { slideId: open.slideId, answer: { kind: 'option', index: open.slide.options.length } })).ok, false)
    assert.equal((await first.send.emitWithAck('player:answer', { slideId: open.slideId, answer: { kind: 'option', index: japan } })).ok, true)
    assert.equal((await first.send.emitWithAck('player:answer', { slideId: open.slideId, answer: { kind: 'option', index: italy } })).ok, false)
    assert.equal((await second.send.emitWithAck('player:answer', { slideId: open.slideId, answer: { kind: 'option', index: italy } })).ok, true)

    first.socket.disconnect()
    const reloaded = await connect()
    assert.equal((await reloaded.send.emitWithAck('resume', { code, token: firstJoin.data.playerToken })).ok, true)
    assert.deepEqual(await reloaded.me(me => me.slideId === open.slideId), {
      version: open.version, nickname: 'Camille', slideId: 's03', answer: { kind: 'option', index: japan }, score: 0, points: null,
    })
    const voted = await host.state(state => state.phase === 'open' && state.voteCount === 2)
    assert.equal(voted.playerCount, 2)
    assert.equal(voted.version, open.version)
    assert.equal((await host.send.emitWithAck('host:advance', { version: open.version })).ok, true)
    const reveal = await host.state(state => state.phase === 'revealed')
    assert(reveal.phase === 'revealed' && reveal.result.kind === 'option')
    assert.equal(reveal.slideId, open.slideId)
    assert.equal(reveal.result.correctIndex, japan)
    assert.deepEqual(reveal.result.counts, [1, 0, 0, 1])
    assert.equal((await reloaded.me(me => me.version === reveal.version)).points, 100)
    assert.equal((await second.me(me => me.version === reveal.version)).points, 0)

    const replay = await host.send.emitWithAck('host:advance', { version: open.version })
    assert.equal(replay.ok, false)
    const last = deck.slides.at(-1)?.id
    let current: State = reveal
    while (!('slideId' in current && current.slideId === last)) {
      const version: number = current.version
      assert.equal((await host.send.emitWithAck('host:advance', { version })).ok, true)
      current = await host.state(state => state.version === version + 1)
    }
    const final = current
    assert('ranking' in final)
    assert.equal((await host.send.emitWithAck('host:advance', { version: final.version })).ok, false)
    host.socket.disconnect()
    const newHost = await connect()
    assert.equal((await newHost.send.emitWithAck('resume', { code, token: hostToken })).ok, true)
    const podium = await newHost.state(state => 'ranking' in state)
    assert('ranking' in podium)
    assert.deepEqual(podium.ranking, [
      { nickname: 'Camille', rank: 1, score: 100 },
      { nickname: 'Noé', rank: 2, score: 0 },
    ])
    const finished = await reloaded.me(me => me.version === podium.version)
    assert.equal(finished.answer, null)
    assert.equal(finished.points, null)
  } finally {
    clients.forEach(socket => socket.disconnect())
    await server.close()
  }
})

// DEPLOY.md §5 : limiter les essais de clé organisateur répétés, sans bloquer la bonne clé avant le seuil.
test('la sixième tentative de clé organisateur en une minute est refusée même avec la bonne clé', async () => {
  const hostKey = 'demo-test-organisateur'
  const { http, io: server } = createPartyServer({ deck: loadDeck(), hostKey, origin: 'http://localhost:5173' })
  http.listen(0, '127.0.0.1')
  await once(http, 'listening')
  const address = http.address()
  assert(address && typeof address !== 'string')
  const socket: Client = io(`http://127.0.0.1:${address.port}`, { forceNew: true, reconnection: false })
  try {
    await new Promise<void>(resolve => socket.once('connect', resolve))
    const send = socket.timeout(2000)
    for (let i = 0; i < 5; i++) assert.equal((await send.emitWithAck('host:create', { hostKey: 'mauvaise' })).ok, false)
    const blocked = await send.emitWithAck('host:create', { hostKey })
    assert.equal(blocked.ok, false)
  } finally {
    socket.disconnect()
    await server.close()
  }
})
