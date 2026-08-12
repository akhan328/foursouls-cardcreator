import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { CardCreator } from './CardCreator.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CardCreator />
  </StrictMode>,
)
