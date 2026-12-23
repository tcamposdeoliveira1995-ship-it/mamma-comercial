'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Perfil } from '@/types'

interface NavItem {
  href: string
  label: string
  icon: string
  perfis?: Perfil[]
  external?: boolean
}

const FICHAS_TECNICAS_URL = 'https://drive.google.com/drive/folders/1lf9-xEMrk3y7xF3rQHIy0_E-CbXhDq6o?usp=sharing'

const NAV: NavItem[] = [
  { href: '/dashboard',              label: 'Dashboard',            icon: '🏠' },
  { href: '/rotas',                  label: 'Rotas',                icon: '🗺️' },
  { href: '/visitas',                label: 'Visitas',              icon: '📍' },
  { href: '/prospects',              label: 'Prospects',            icon: '🔵' },
  { href: '/crm',                    label: 'CRM Lembretes',        icon: '🔔' },
  { href: '/amostras',               label: 'Amostras',             icon: '🎁' },
  { href: '/amostras/dashboard',     label: 'Dashboard Amostras',   icon: '📊', perfis: ['gerente','admin','diretoria'] },
  { href: '/indicadores',            label: 'Indicadores',          icon: '📈' },
  { href: '/funil',                  label: 'Funil',                icon: '🔽', perfis: ['gerente','admin','diretoria'] },
  { href: '/relatorios',             label: 'Relatórios',           icon: '📑' },
  { href: FICHAS_TECNICAS_URL,       label: 'Fichas Técnicas',      icon: '📄', external: true },
  { href: '/representantes',         label: 'Representantes',       icon: '👥', perfis: ['gerente','admin','diretoria'] },
  { href: '/diretoria',              label: 'Diretoria',            icon: '👔', perfis: ['admin','diretoria'] },
  { href: '/ajuda',                  label: 'Central de Ajuda',     icon: '❓' },
  { href: '/configuracoes',          label: 'Configurações',        icon: '⚙️' },
]

interface SidebarProps {
  perfil: Perfil
  nome: string
}

export default function Sidebar({ perfil, nome }: SidebarProps) {
  const pathname = usePathname()
  const router = useRouter()

  async function handleSair() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  const itensVisiveis = NAV.filter(item =>
    !item.perfis || item.perfis.includes(perfil)
  )

  return (
    <aside className="w-64 shrink-0 bg-mm-text flex flex-col h-screen sticky top-0">
      {/* Logo */}
      <div className="px-5 pt-6 pb-5 mx-4 mt-2 mb-2 border-b border-white/10">
        <div className="bg-white rounded-xl p-3">
          <img src="/logo.png" alt="Mamma Mia Alimentos" className="w-full h-auto object-contain" />
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-2 px-3 pb-4">
        {itensVisiveis.map(item => {
          if (item.external) {
            return (
              <a
                key={item.href}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[14.5px] font-medium mb-0.5 transition-colors text-white/70 hover:bg-white/5 hover:text-white"
              >
                <span className="text-base leading-none">{item.icon}</span>
                {item.label}
                <span className="ml-auto text-[10px] text-white/40">↗</span>
              </a>
            )
          }

          const ativo = pathname === item.href || pathname.startsWith(item.href + '/')
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[14.5px] mb-0.5 transition-colors ${
                ativo
                  ? 'bg-mm-gold text-white font-semibold'
                  : 'text-white/70 font-medium hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="text-base leading-none">{item.icon}</span>
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* Usuário + sair */}
      <div className="border-t border-white/10 px-4 py-4">
        <div className="mb-3">
          <p className="text-xs font-semibold text-white truncate">{nome}</p>
          <p className="text-[10px] text-white/50 capitalize">{perfil}</p>
        </div>
        <button
          onClick={handleSair}
          className="flex items-center gap-2 text-sm text-white/60 hover:text-mm-red transition-colors w-full"
        >
          <span>🚪</span> Sair
        </button>
      </div>
    </aside>
  )
}
