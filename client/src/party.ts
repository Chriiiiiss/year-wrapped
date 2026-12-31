import { useEffect, useRef } from 'react'
import { io } from 'socket.io-client'
import type { Socket } from 'socket.io-client'
import { create } from 'zustand'
import type { ClientToServerEvents, Me, ServerToClientEvents, State } from '../../shared/contract'

type Connection = 'connecting' | 'syncing' | 'ready' | 'offline'
type Role = 'host' | 'player'
type Session = { code: string; token: string; role: Role }
type PartySocket = Socket<ServerToClientEvents, ClientToServerEvents>
type Reply<T> = { ok: true; data: T } | { ok: false; error: string }
const hostRoom = 'wrapped:host:room'
const sessionKey = (role: Role, code: string) => `wrapped:${role}:${code}`

function initialSession(pathname: string): Session | null {
  const role = (/^\/host\/?$/).test(pathname) ? 'host' : 'player'
  const code = role === 'host' ? sessionStorage.getItem(hostRoom) : pathname.match(/^\/(?:play|join)\/(\d{4})\/?$/)?.[1]
  if (!code) return null
  const token = sessionStorage.getItem(sessionKey(role, code))
  return token ? { code, token, role } : null
}

export const useParty = create<{
  state: State | null
  me: Me | null
  connection: Connection
  session: Session | null
  pending: boolean
  error: string | null
}>(() => ({ state: null, me: null, connection: 'connecting', session: null, pending: false, error: null }))
const set = useParty.setState

export function usePartySocket(pathname: string) {
  const firstPath = useRef(pathname)
  const socketRef = useRef<PartySocket | null>(null)
  const sessionRef = useRef<Session | null>(null)

  function remember(session: Session) {
    sessionStorage.setItem(sessionKey(session.role, session.code), session.token)
    if (session.role === 'host') sessionStorage.setItem(hostRoom, session.code)
    sessionRef.current = session
    set({ session })
  }

  useEffect(() => {
    const socket: PartySocket = io({ autoConnect: false })
    const session = initialSession(firstPath.current)
    sessionRef.current = session
    set({ connection: 'connecting', session, state: null, me: null, error: null, pending: false })
    socketRef.current = socket
    let live = true
    let generation = 0

    async function onConnect() {
      const attempt = ++generation
      const session = sessionRef.current
      if (!session) {
        set({ connection: 'ready' })
        return
      }
      set({ connection: 'syncing' })
      try {
        const result = await socket.timeout(4000).emitWithAck('resume', { code: session.code, token: session.token })
        if (!live || attempt !== generation) return
        if (!result.ok) {
          sessionStorage.removeItem(sessionKey(session.role, session.code))
          if (session.role === 'host') sessionStorage.removeItem(hostRoom)
          sessionRef.current = null
          set({ error: result.error, session: null, me: null, state: null })
        }
        set({ connection: 'ready' })
      } catch {
        if (live && attempt === generation) set({ connection: 'offline' })
      }
    }

    function onOffline() {
      generation++
      set({ connection: 'offline' })
    }
    function onState(state: State) { set({ state }) }
    function onMe(me: Me) { set({ me }) }
    function retryWhenVisible() {
      if (document.visibilityState !== 'visible' || useParty.getState().connection !== 'offline') return
      if (socket.connected) void onConnect()
      else if (socket.active) socket.connect()
    }

    socket.on('connect', onConnect).on('disconnect', onOffline).on('connect_error', onOffline)
      .on('state', onState).on('me', onMe)
    document.addEventListener('visibilitychange', retryWhenVisible)
    socket.connect()
    return () => {
      live = false
      document.removeEventListener('visibilitychange', retryWhenVisible)
      socket.off('connect', onConnect).off('disconnect', onOffline).off('connect_error', onOffline)
        .off('state', onState).off('me', onMe)
      socket.disconnect()
      socketRef.current = null
    }
  }, [])

  async function send<T>(request: (socket: PartySocket) => Promise<Reply<T>>, recoverVote = false): Promise<T | null> {
    const socket = socketRef.current
    const { pending, connection } = useParty.getState()
    if (!socket?.connected || pending || connection !== 'ready') return null
    set({ pending: true, error: null })
    try {
      const result = await request(socket)
      if (result.ok) return result.data
      set({ error: result.error })
    } catch {
      const session = sessionRef.current
      if (recoverVote && session && socket.connected) {
        try {
          await socket.timeout(4000).emitWithAck('resume', { code: session.code, token: session.token })
          if (useParty.getState().me?.answer) return null
        } catch { /* Leave the selection available if the server did not confirm it. */ }
      }
      set({ error: 'Le serveur n’a pas confirmé. Réessaie dans un instant.' })
    } finally {
      set({ pending: false })
    }
    return null
  }

  return {
    async create(hostKey: string) {
      const data = await send<{ code: string; hostToken: string }>(socket => socket.timeout(4000).emitWithAck('host:create', { hostKey }))
      if (data) remember({ code: data.code, token: data.hostToken, role: 'host' })
    },
    async join(code: string, nickname: string) {
      const data = await send<{ playerToken: string }>(socket => socket.timeout(4000).emitWithAck('player:join', { code, nickname }))
      if (data) remember({ code, token: data.playerToken, role: 'player' })
      return Boolean(data)
    },
    advance(version: number) {
      return send(socket => socket.timeout(4000).emitWithAck('host:advance', { version }))
    },
    vote(slideId: string, index: number) {
      return send(socket => socket.timeout(4000).emitWithAck('player:answer', { slideId, answer: { kind: 'option', index } }), true)
    },
  }
}

export type PartyActions = ReturnType<typeof usePartySocket>
