import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Sidebar from '@/components/layout/Sidebar'
import { Perfil } from '@/types'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: perfil } = await supabase
    .from('perfis')
    .select('nome, perfil')
    .eq('id', user.id)
    .single()

  return (
    <div className="flex min-h-screen bg-mm-bg1">
      <Sidebar
        perfil={(perfil?.perfil as Perfil) ?? 'representante'}
        nome={perfil?.nome ?? user.email ?? 'Usuário'}
      />
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  )
}
