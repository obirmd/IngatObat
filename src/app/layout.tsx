import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'IngatObat', template: '%s · IngatObat' },
  description: 'Catatan obat dan jadwal minum untuk keluarga dan lansia.',
  icons: {
    icon: [{ url: '/favicon.png', type: 'image/png', sizes: '512x512' }],
    shortcut: '/favicon.png',
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className="bg-gray-50 min-h-screen">{children}</body>
    </html>
  )
}
