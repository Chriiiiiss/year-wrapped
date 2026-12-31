import { loadDemoDeck } from './deck'
import { devConfig } from './dev-config'
import { createPartyServer } from './party'

const hostKey = process.env.HOST_KEY?.trim()
if (!hostKey || hostKey.length > 256) throw new Error('Définis HOST_KEY (1 à 256 caractères).')
const { origin, socketPort } = devConfig()
const { http } = createPartyServer({ deck: loadDemoDeck(), hostKey, origin: origin.origin })
http.listen(socketPort, '127.0.0.1')
