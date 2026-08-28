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
  { href: '/prospect-concorrente',   label: 'Prospect Concorrente', icon: '🟣' },
  { href: '/crm',                    label: 'CRM Lembretes',        icon: '🔔' },
  { href: '/carteira',               label: 'Carteira de Clientes', icon: '👜' },
  { href: '/amostras',               label: 'Amostras',             icon: '🎁' },
  { href: '/amostras/dashboard',     label: 'Dashboard Amostras',   icon: '📊', perfis: ['gerente','admin','diretoria'] },
  { href: '/indicadores',            label: 'Indicadores',          icon: '📈' },
  { href: '/metas',                  label: 'Metas',                icon: '🎯', perfis: ['gerente','admin','diretoria'] },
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
    <aside className="w-60 shrink-0 bg-white border-r border-mm-border flex flex-col h-screen sticky top-0">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-mm-border">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-mm-gold flex items-center justify-center shrink-0 overflow-hidden">
            <img src="/logo.png" alt="Mamma Mia" className="w-full h-full object-contain p-0.5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-mm-text leading-tight">Mamma Rota</p>
            <p className="text-[10px] text-mm-text/50">Inteligente</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-2">
        {itensVisiveis.map(item => {
          if (item.external) {
            return (
              <a
                key={item.href}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm mb-0.5 transition-colors text-mm-text/70 hover:bg-mm-bg1 hover:text-mm-text"
              >
                <span className="text-base leading-none">{item.icon}</span>
                {item.label}
                <span className="ml-auto text-[10px] text-mm-text/40">↗</span>
              </a>
            )
          }

          const ativo = pathname === item.href || pathname.startsWith(item.href + '/')
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm mb-0.5 transition-colors ${
                ativo
                  ? 'bg-mm-gold-lt text-mm-gold-dk font-medium'
                  : 'text-mm-text/70 hover:bg-mm-bg1 hover:text-mm-text'
              }`}
            >
              <span className="text-base leading-none">{item.icon}</span>
              {item.label}
              {ativo && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-mm-gold" />}
            </Link>
          )
        })}
      </nav>

      {/* Usuário + sair */}
      <div className="border-t border-mm-border px-4 py-4">
        <div className="mb-3">
          <p className="text-xs font-medium text-mm-text truncate">{nome}</p>
          <p className="text-[10px] text-mm-text/50 capitalize">{perfil}</p>
        </div>
        <button
          onClick={handleSair}
          className="flex items-center gap-2 text-sm text-mm-text/60 hover:text-red-600 transition-colors w-full"
        >
          <span>🚪</span> Sair
        </button>
      </div>
    </aside>
  )
}
