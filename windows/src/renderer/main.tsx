import React from 'react'
import ReactDOM from 'react-dom/client'
import './styles/gta.css'
import { OverlayApp } from './components/OverlayApp'
import { MiniPlayerApp } from './components/MiniPlayerApp'
import { EdgeHandleApp } from './components/EdgeHandleApp'
import { SettingsApp } from './components/SettingsApp'

function RootRouter() {
  const route = window.location.hash.replace(/^#/, '') || 'settings'

  switch (route) {
    case 'overlay':
      return <OverlayApp />
    case 'mini':
      return <MiniPlayerApp />
    case 'edge':
      return <EdgeHandleApp />
    case 'settings':
    default:
      return <SettingsApp />
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RootRouter />
  </React.StrictMode>
)
