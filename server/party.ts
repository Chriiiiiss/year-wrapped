import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import express from 'express'
import { Server } from 'socket.io'
import { z } from 'zod'
import type { ClientToServerEvents, ServerToClientEvents } from '../shared/contract'
import type { DemoDeck } from './deck'
import { advance, createRoom, currentSlide, privateState, publicState, submitVote } from './room'
import type { Room } from './room'

type Session = { role: 'host' | 'player'; token: string }
type SocketData = { session?: Session }
type Ack<T = undefined> = (result: { ok: true; data: T } | { ok: false; error: string }) => void
const failure = <T>(ack: Ack<T>, error: string) => ack({ ok: false, error })
const code = z.string().regex(/^\d{4}$/)
const bearer = z.uuid()
const createInput = z.strictObject({ hostKey: z.string().min(1).max(256) })
const joinInput = z.strictObject({ code, nickname: z.string().trim().min(1).max(20).regex(/^[^\p{Cc}]+$/u) })
const resumeInput = z.strictObject({ code, token: bearer })
const advanceInput = z.strictObject({ version: z.int().nonnegative() })
const answerInput = z.strictObject({ slideId: z.string().min(1).max(100), answer: z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('option'), index: z.int().nonnegative() }),
  z.strictObject({ kind: z.literal('number'), value: z.int() }),
]) })

export function createPartyServer({ deck, hostKey, origin, production = false }: { deck: DemoDeck; hostKey: string; origin: string; production?: boolean }) {
  const app = express()
  app.disable('x-powered-by')
  app.get('/api/health', (_req, res) => res.json({ ok: true }))
  app.get('/api/config', (_req, res) => res.json({ publicOrigin: origin }))
  if (production) {
    const client = resolve('dist/client')
    app.use(express.static(client))
    app.get('/{*path}', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io/')) return next()
      res.sendFile(resolve(client, 'index.html'))
    })
  }
  const http = createServer(app)
  const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(http, {
    allowRequest: (request, callback) => callback(null, !request.headers.origin || request.headers.origin === origin),
    maxHttpBufferSize: 4096,
  })
  let room: Room | undefined
  const group = (room: Room) => `party:${room.code}`
  const publish = (room: Room) => io.to(group(room)).emit('state', publicState(room))
  const sendMe = (room: Room, token: string) => {
    const player = room.players.get(token)
    if (player?.socketId) io.to(player.socketId).emit('me', privateState(room, token, player))
  }

  const failures = new Map<string, number[]>()
  function limited(socket: { handshake: { headers: Record<string, string | string[] | undefined>; address: string } }, kind: string, max: number) {
    const forwarded = production ? String(socket.handshake.headers['x-forwarded-for'] ?? '').split(',').pop()?.trim() : ''
    const key = `${kind}:${forwarded || socket.handshake.address}`
    const now = Date.now()
    const recent = (failures.get(key) ?? []).filter(time => now - time < 60_000)
    failures.set(key, recent)
    return { blocked: recent.length >= max, fail: () => failures.set(key, [...recent, now]) }
  }

  io.on('connection', socket => {
    function bind(room: Room, session: Session) {
      const player = session.role === 'player' ? room.players.get(session.token) : undefined
      const previous = session.role === 'host' ? room.hostSocketId : player?.socketId
      socket.data.session = session
      socket.join(group(room))
      if (session.role === 'host') room.hostSocketId = socket.id
      else if (player) player.socketId = socket.id
      if (previous && previous !== socket.id) io.sockets.sockets.get(previous)?.disconnect(true)
    }

    socket.on('host:create', (input, ack) => {
      if (typeof ack !== 'function') return
      const attempts = limited(socket, 'create', 5)
      if (attempts.blocked) return failure(ack, 'Trop de tentatives. Réessaie dans une minute.')
      const parsed = createInput.safeParse(input)
      if (!parsed.success || parsed.data.hostKey !== hostKey) {
        attempts.fail()
        return failure(ack, 'Clé organisateur incorrecte.')
      }
      if (room) return failure(ack, 'Une partie est déjà en cours.')
      room = createRoom(deck)
      bind(room, { role: 'host', token: room.hostToken })
      publish(room)
      ack({ ok: true, data: { code: room.code, hostToken: room.hostToken } })
    })

    socket.on('player:join', (input, ack) => {
      if (typeof ack !== 'function') return
      const attempts = limited(socket, 'join', 30)
      if (attempts.blocked) return failure(ack, 'Trop de tentatives. Réessaie dans une minute.')
      const parsed = joinInput.safeParse(input)
      if (!parsed.success) return failure(ack, 'Saisis un code à quatre chiffres et un pseudo de 1 à 20 caractères.')
      if (!room || room.code !== parsed.data.code) {
        attempts.fail()
        return failure(ack, 'Ce code ne correspond à aucune partie.')
      }
      if (socket.data.session) return failure(ack, 'Ce navigateur est déjà dans la partie.')
      if (currentSlide(room)?.type === 'leaderboard') return failure(ack, 'Cette partie est terminée.')
      const { nickname } = parsed.data
      if ([...room.players.values()].some(player => player.nickname.toLocaleLowerCase('fr') === nickname.toLocaleLowerCase('fr'))) {
        return failure(ack, 'Ce pseudo est déjà pris.')
      }
      const token = randomUUID()
      room.players.set(token, { nickname, score: 0, socketId: null })
      bind(room, { role: 'player', token })
      publish(room)
      sendMe(room, token)
      ack({ ok: true, data: { playerToken: token } })
    })

    socket.on('resume', (input, ack) => {
      if (typeof ack !== 'function') return
      const parsed = resumeInput.safeParse(input)
      if (!parsed.success || !room || room.code !== parsed.data.code) return failure(ack, 'Cette partie n’est plus disponible.')
      const { token } = parsed.data
      const role = token === room.hostToken ? 'host' : room.players.has(token) ? 'player' : null
      if (!role || (socket.data.session && socket.data.session.token !== token)) {
        return failure(ack, 'Cette session n’est plus disponible.')
      }
      bind(room, { role, token })
      socket.emit('state', publicState(room))
      if (role === 'player') sendMe(room, token)
      ack({ ok: true, data: undefined })
    })

    socket.on('host:advance', (input, ack) => {
      if (typeof ack !== 'function') return
      if (!room || socket.data.session?.role !== 'host' || room.hostSocketId !== socket.id) {
        return failure(ack, 'Seul l’organisateur peut avancer.')
      }
      const parsed = advanceInput.safeParse(input)
      if (!parsed.success) return failure(ack, 'Commande invalide.')
      const error = advance(room, parsed.data.version)
      if (error) {
        socket.emit('state', publicState(room))
        return failure(ack, error)
      }
      publish(room)
      for (const token of room.players.keys()) sendMe(room, token)
      ack({ ok: true, data: undefined })
    })

    socket.on('player:answer', (input, ack) => {
      if (typeof ack !== 'function') return
      const session = socket.data.session
      if (!room || session?.role !== 'player' || room.players.get(session.token)?.socketId !== socket.id) {
        return failure(ack, 'Rejoins la partie avant de voter.')
      }
      const parsed = answerInput.safeParse(input)
      if (!parsed.success) return failure(ack, 'Ce choix est invalide.')
      const error = submitVote(room, session.token, parsed.data.slideId, parsed.data.answer)
      if (error) {
        socket.emit('state', publicState(room))
        sendMe(room, session.token)
        return failure(ack, error)
      }
      publish(room)
      sendMe(room, session.token)
      ack({ ok: true, data: undefined })
    })

    socket.on('disconnect', () => {
      if (!room) return
      if (room.hostSocketId === socket.id) room.hostSocketId = null
      const token = socket.data.session?.token
      const player = token ? room.players.get(token) : undefined
      if (player?.socketId === socket.id) player.socketId = null
    })
  })

  return { http, io }
}
