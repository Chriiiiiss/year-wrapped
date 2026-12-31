import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { Host } from './host'
import { Join, NotFound, Play } from './phone'
import { usePartySocket } from './party'
import './styles.css'

function App() {
  const { pathname } = useLocation()
  const actions = usePartySocket(pathname)
  return <Routes>
    <Route path="/host" element={<Host actions={actions} />} />
    <Route path="/" element={<Join actions={actions} />} />
    <Route path="/join" element={<Join actions={actions} />} />
    <Route path="/join/:code" element={<Join actions={actions} />} />
    <Route path="/play/:code" element={<Play actions={actions} />} />
    <Route path="*" element={<NotFound />} />
  </Routes>
}

const root = document.getElementById('root')
if (!root) throw new Error('Racine de l’application introuvable.')
createRoot(root).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>)
