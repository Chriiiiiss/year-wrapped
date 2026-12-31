import { loadDemoDeck } from './deck'
import { devConfig } from './dev-config'
import { createPartyServer } from './party'

const hostKey = process.env.HOST_KEY?.trim()
if (!hostKey || hostKey.length > 256) throw new Error('Définis HOST_KEY (1 à 256 caractères).')
const production = process.env.NODE_ENV === 'production'
const { origin, socketPort } = devConfig()
const port = production ? Number(process.env.PORT ?? 3100) : socketPort
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT invalide.')
const { http } = createPartyServer({ deck: loadDemoDeck(process.env.DECK_PATH), hostKey, origin: origin.origin, production })
http.listen(port, production ? '0.0.0.0' : '127.0.0.1')
