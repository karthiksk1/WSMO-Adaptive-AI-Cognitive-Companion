import './globals.css'
import { SupabaseAuthProvider } from '../lib/SupabaseAuthContext'
import { Toaster } from 'react-hot-toast'

export const metadata = {
  title: 'WSMO AI',
  description: 'Your personal AI assistant with memory, learning modes, and document understanding.',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#6366f1" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="WSMO AI" />
      </head>
      <body>
        <SupabaseAuthProvider>
          {children}
          <Toaster position="top-right" />
        </SupabaseAuthProvider>
      </body>
    </html>
  )
}
