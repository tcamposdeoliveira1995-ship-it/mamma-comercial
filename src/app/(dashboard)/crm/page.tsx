'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { StatusLembrete } from '@/types'
import Badge from '@/components/ui/Badge'

type BadgeVariant = 'info' | 'warning' | 'danger' | 'success' | 'gold'

const statusVariant: Record<StatusLembrete, BadgeVariant> = {
  pendente:  'warning',
  realizado: 'success',
  cancelado: 'danger',
}

const statusLabel: Record<StatusLembrete, string> = {
  pendente:  '⏳ Pendente',
  realizado: '✅ Realizado',
  cancelado: '❌ Cancelado',
}

export default function CrmPage() {
  const [lembretes, setLembretes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [filtro, setFiltro] = useState<'todos' | 'pendente' | 'realizado' | 'cancelado'>('pendente')
  const supabase = createClient()

  useEffect(() => { carregar() }, [])

  async function carregar() {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: perfil } = await supabase.from('perfis').select('perfil').eq('id', user.id).single()
    const isGerente = ['gerente', 'admin', 'diretoria'].includes(perfil?.perfil ?? '')

    let q = supabase
      .from('crm_lembretes')
      .select('*, perfis(nome)')
      .order('data_retorno', { ascending: true })
    if (!isGerente) q = q.eq('representante_id', user.id)
    const { data } = await q
    setLembretes(data ?? [])
    setLoading(false)
  }

  async function atualizarStatus(id: string, status: StatusLembrete) {
    await supabase.from('crm_lembretes').update({ status }).eq('id', id)
    carregar()
  }

  const hoje = new Date().toISOString().split('T')[0]

  const filtrados = filtro === 'todos'
    ? lembretes
    : lembretes.filter(l => l.status === filtro)

  const vencidos  = lembretes.filter(l => l.status === 'pendente' && l.data_retorno < hoje)
  const hoje_list = lembretes.filter(l => l.status === 'pendente' && l.data_retorno === hoje)
  const futuros   = lembretes.filter(l => l.status === 'pendente' && l.data_retorno > hoje)

  function corData(data: string, status: string) {
    if (status !== 'pendente') return 'text-mm-text/50'
    if (data < hoje) return 'text-red-600 font-semibold'
    if (data === hoje) return 'text-amber-600 font-semibold'
    return 'text-mm-text/70'
  }

  function labelData(data: string, status: string) {
    if (status !== 'pendente') return new Date(data + 'T00:00:00').toLocaleDateString('pt-BR')
    if (data < hoje) return `🔴 ${new Date(data + 'T00:00:00').toLocaleDateString('pt-BR')} (atrasado)`
    if (data === hoje) return `🟡 Hoje`
    return `🔵 ${new Date(data + 'T00:00:00').toLocaleDateString('pt-BR')}`
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-mm-text">🔔 CRM — Lembretes de Retorno</h1>
          <p className="text-sm text-mm-text/50">Acompanhe os retornos agendados aos clientes</p>
        </div>
      </div>

      {/* ── Contadores ── */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Atrasados', value: vencidos.length,  bg: 'bg-red-50',    cor: 'text-red-600',    icon: '🔴' },
          { label: 'Hoje',      value: hoje_list.length, bg: 'bg-amber-50',  cor: 'text-amber-600',  icon: '🟡' },
          { label: 'Futuros',   value: futuros.length,   bg: 'bg-blue-50',   cor: 'text-blue-600',   icon: '🔵' },
        ].map(c => (
          <div key={c.label} className={`mm-card flex items-center gap-4 ${c.bg}`}>
            <span className="text-2xl">{c.icon}</span>
            <div>
              <p className={`text-2xl font-semibold ${c.cor}`}>{c.value}</p>
              <p className="text-xs text-mm-text/60">{c.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Filtros ── */}
      <div className="flex gap-2 mb-4">
        {(['pendente', 'realizado', 'cancelado', 'todos'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFiltro(f)}
            className={`px-3 py-1.5 rounded-lg text-sm border transition-colors capitalize ${
              filtro === f
                ? 'bg-mm-gold text-white border-mm-gold'
                : 'border-mm-border text-mm-text/60 hover:border-mm-gold'
            }`}
          >
            {f === 'todos' ? 'Todos' : statusLabel[f]}
          </button>
        ))}
      </div>

      {/* ── Lista ── */}
      <div className="mm-card overflow-x-auto">
        {loading ? (
          <p className="text-center py-8 text-mm-text/40">Carregando...</p>
        ) : filtrados.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-4xl mb-3">🔔</p>
            <p className="text-mm-text/60">Nenhum lembrete encontrado.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-mm-border">
                {['Data Retorno', 'Cliente', 'Representante', 'Observações', 'Status', 'Ações'].map(h => (
                  <th key={h} className="text-left py-3 px-3 text-xs font-semibold text-mm-text/50 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtrados.map(l => (
                <tr key={l.id} className="border-b border-mm-border/50 hover:bg-mm-bg1 transition-colors">
                  <td className={`py-3 px-3 whitespace-nowrap text-sm ${corData(l.data_retorno, l.status)}`}>
                    {labelData(l.data_retorno, l.status)}
                  </td>
                  <td className="py-3 px-3 font-medium text-mm-text">{l.cliente_nome}</td>
                  <td className="py-3 px-3 text-mm-text/60">{l.perfis?.nome ?? '—'}</td>
                  <td className="py-3 px-3 text-mm-text/60 max-w-[200px] truncate">{l.observacoes ?? '—'}</td>
                  <td className="py-3 px-3">
                    <Badge variant={statusVariant[l.status as StatusLembrete]}>
                      {statusLabel[l.status as StatusLembrete]}
                    </Badge>
                  </td>
                  <td className="py-3 px-3">
                    {l.status === 'pendente' && (
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => atualizarStatus(l.id, 'realizado')}
                          className="text-xs px-2 py-1 rounded bg-green-100 text-green-700 hover:bg-green-200 transition-colors"
                        >
                          ✅ Feito
                        </button>
                        <button
                          onClick={() => atualizarStatus(l.id, 'cancelado')}
                          className="text-xs px-2 py-1 rounded bg-red-100 text-red-700 hover:bg-red-200 transition-colors"
                        >
                          ❌ Cancelar
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
