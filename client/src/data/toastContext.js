import { createContext } from 'react'

/** `{ showToast, dismissToast }` from ToastProvider. */
export const ToastContext = createContext(null)

/** How long a toast stays when the pointer and keyboard focus are elsewhere. */
export const TOAST_MS = 8000
