import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { apiError } from '@/lib/apiErrors'

export async function GET() {
  try {
    await prisma.$connect()
    await prisma.$queryRaw`SELECT 1 AS ok`
    return NextResponse.json({
      status: 'ok',
      service: 'ingatobat-api',
      database: 'connected',
      serverTime: new Date().toISOString(),
    })
  } catch (error) {
    console.error('[api] health.check:', error)
    return apiError('Layanan sementara tidak tersedia', 503, 'SERVICE_UNAVAILABLE')
  }
}
