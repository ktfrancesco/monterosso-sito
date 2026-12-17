import React from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import '@fontsource/figtree/400.css'
import '@fontsource/figtree/500.css'
import '@fontsource/figtree/600.css'
import '@fontsource/figtree/700.css'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/cormorant-garamond/700.css'
import '@fontsource/cormorant-garamond/600-italic.css'
import './styles.css'
import { AppProvider } from './lib/app'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <React.StrictMode><HashRouter><AppProvider><App /></AppProvider></HashRouter></React.StrictMode>,
)
