import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'My Agent Office — Your AI workforce. One virtual office.',
  icons: {
    icon: [
      { url: '/favicon-v2.ico', sizes: 'any' },
      { url: '/my-agent-office-icon-v2.png', type: 'image/png' },
    ],
    apple: '/my-agent-office-icon-v2.png',
  },
  description:
    'Your AI workforce. One virtual office. Hire agents, walk the floor, approve finished work.',
}

/**
 * Next sudah mengirim width=device-width & initial-scale=1 sendiri; yang ditambahkan:
 * - viewportFit cover: tanpa ini env(safe-area-inset-*) selalu 0, jadi HP berponi /
 *   gesture bar tidak bisa dihormati oleh CSS.
 * - interactiveWidget resizes-content: di Chrome Android keyboard layar mengecilkan
 *   viewport (dan 100dvh), sehingga input chat terdorong naik, bukan tertutup.
 * Zoom pengguna sengaja TIDAK dikunci; masalah auto-zoom iOS diselesaikan dengan
 * font input 16px di globals.css.
 */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: '#0f1418',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
