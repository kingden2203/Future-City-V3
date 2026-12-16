import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import { useCity } from './store'

window.__city = useCity   // debug/testing handle (e.g. window.__city.getState().setMode('solar'))

createRoot(document.getElementById('root')).render(<App />)
