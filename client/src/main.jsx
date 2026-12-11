import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import './styles/fonts.css'
import './styles/index.css'
import App from './App.jsx'
import AuthProvider from './components/AuthProvider.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'

// A data router with one catch-all route: App keeps its own <Routes>, and links
// and navigate() calls that ask for `viewTransition` get the browser's View
// Transitions (a plain <BrowserRouter> ignores that option).
const router = createBrowserRouter([
  {
    path: '*',
    element: (
      <AuthProvider>
        <App />
      </AuthProvider>
    ),
  },
])

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary variant="app">
      <RouterProvider router={router} />
    </ErrorBoundary>
  </StrictMode>,
)
