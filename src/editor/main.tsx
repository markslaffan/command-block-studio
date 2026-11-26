import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../styles/global.css'
import { Editor } from './Editor'

const container = document.getElementById('root')
if (!container) throw new Error('Editor root element not found')

createRoot(container).render(
  <StrictMode>
    <Editor />
  </StrictMode>,
)
