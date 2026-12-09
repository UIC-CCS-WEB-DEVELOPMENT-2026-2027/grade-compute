import React from 'react'
import ReactDOM from 'react-dom/client'
import ModeToggle from './ModeToggle'
import Preview from './v2/Preview'
import './theme.css'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Preview />
    <ModeToggle />
  </React.StrictMode>,
)
