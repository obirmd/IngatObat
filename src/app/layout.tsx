import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'IngatObat',
  description: 'Aplikasi pengingat minum obat',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className="bg-gray-50 min-h-screen">{children}</body>
    </html>
  )
}
