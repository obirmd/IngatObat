import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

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
    return NextResponse.json(
      {
        status: 'error',
        service: 'ingatobat-api',
        database: 'disconnected',
        serverTime: new Date().toISOString(),
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 503 }
    )
  }
}
