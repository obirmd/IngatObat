import { ElderlyProfileWorkspace } from '@/components/elderly/ElderlyProfileWorkspace'
import { getSession } from '@/lib/auth'

export default function ElderlyProfilePage() {
  const session = getSession()
  return <ElderlyProfileWorkspace role={session.role ?? 'family'} />
}
