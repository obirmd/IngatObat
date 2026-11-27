import { AppShell } from '@/components/app/AppShell'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export default async function ProtectedAppLayout({ children }: { children: React.ReactNode }) {
  const session = getSession()
  const account = session.userId ? await prisma.user.findUnique({ where: { id: session.userId }, select: { name: true, photoUrl: true } }) : null
  return <AppShell role={session.role ?? 'family'} accountName={account?.name ?? ''} accountPhotoUrl={account?.photoUrl ?? null}>{children}</AppShell>
}
