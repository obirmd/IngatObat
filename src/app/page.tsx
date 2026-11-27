'use client'
import { useEffect, useState } from 'react'

export default function HomePage() {
  const [status, setStatus] = useState<'loading' | 'ok' | 'error'>('loading')

  useEffect(() => {
    fetch('/api/health')
      .then((res) => {
        if (!res.ok) return 'error'
        return res.json()
      })
      .then((json: { status: string }) => {
        setStatus(json.status === 'ok' ? 'ok' : 'error')
      })
      .catch(() => setStatus('error'))
  }, [])

  return (
    <main className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold text-gray-900">IngatObat</h1>
      <p className="mt-2 text-gray-600">Aplikasi pengingat minum obat.</p>
      <div className="mt-6 rounded-xl border p-4">
        <p className="text-sm text-gray-500">Status koneksi database</p>
        <p
          className={`mt-1 text-lg font-semibold ${
            status === 'ok'
              ? 'text-green-700'
              : status === 'error'
                ? 'text-red-700'
                : 'text-gray-500'
          }`}
        >
          {status === 'loading'
            ? 'Memeriksa...'
            : status === 'ok'
              ? 'Terhubung ke PostgreSQL'
              : 'Terputus dari PostgreSQL'}
        </p>
      </div>
    </main>
  )
}
