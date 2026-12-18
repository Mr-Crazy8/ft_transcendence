import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { LanguageProvider } from './i18n-provider'
import { ThemeProvider } from './theme-provider'
import { ToastProvider } from './components/ui/ToastProvider'
import {bootstrapAuth} from './api/api'


void bootstrapAuth()

createRoot(document.getElementById('root')!).render(
  
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>

)
