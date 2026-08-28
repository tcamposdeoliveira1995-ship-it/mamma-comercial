'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { StatusProspect } from '@/types'
import Badge from '@/components/ui/Badge'

type BadgeVariant = 'info' | 'warning' | 'danger' | 'success' | 'gold'

const statusVariant: Record<StatusProspect, BadgeVariant> = {
  pendente:   'warning',
  convertido: 'success',
  perdido:    'danger',
}

const statusLabel: Record<StatusProspect, string> = {
  pendente:   '⏳ Pendente',
  convertido: '✅ Convertido',
  perdido:    '❌ Perdido',
}

const formInicial = {
  nome_empresa: '',
  cnpj: '',
  telefone: '',
  email: '',
  ramo_atuacao: '',
  razao_social_concorrente: '',
  cidade: '',
  estado: '',
  observacoes: '',
}

export default function ProspectConcorrentePage() {
  const [lista, setLista] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(formInicial)
  const [salvando, setSalvando] = useState(false)
  const [selecionado, setSelecionado] = useState<any | null>(null)
  const [motivoPerda, setMotivoPerda] = useState('')
  const [showMotivoModal, setShowMotivoModal] = useState(false)
  const supabase = createClient()

  useEffect(() => { carregar() }, [])

  async function carregar() {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: perfil } = await supabase.from('perfis').select('perfil').eq('id', user.id).single()
    const isGerente = ['gerente', 'admin', 'diretoria'].includes(perfil?.perfil ?? '')

    let q = supabase.from('prospect_concorrente').select('*, perfis(nome)').order('criado_em', { ascending: false })
    if (!isGerente) q = q.eq('representante_id', user.id)
    const { data } = await q
    setLista(data ?? [])
    setLoading(false)
  }

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault()
    setSalvando(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('prospect_concorrente').insert({
      ...form,
      representante_id: user.id,
      status: 'pendente',
    })
    setSalvando(false)
    setShowForm(false)
    setForm(formInicial)
    carregar()
  }

  async function marcarConvertido(id: string) {
    await supabase.from('prospect_concorrente').update({
      status: 'convertido',
      data_primeiro_contato: new Date().toISOString().split('T')[0],
    }).eq('id', id)
    carregar()
  }

  async function confirmarPerda() {
    if (!motivoPerda.trim()) { alert('Informe o motivo da perda.'); return }
    await supabase.from('prospect_concorrente').update({
      status: 'perdido',
      motivo_perda: motivoPerda,
    }).eq('id', selecionado.id)
    setShowMotivoModal(false)
    setMotivoPerda('')
    setSelecionado(null)
    carregar()
  }

  const pendentes   = lista.filter(p => p.status === 'pendente')
  const convertidos = lista.filter(p => p.status === 'convertido')
  const perdidos    = lista.filter(p => p.status === 'perdido')

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-mm-text">🟣 Prospect Concorrente</h1>
          <p className="text-sm text-mm-text/50">Clientes atendidos por concorrentes — análise competitiva</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="mm-btn-primary text-sm">
          {showForm ? 'Cancelar' : '+ Novo Prospect'}
        </button>
      </div>

      {/* ── Contadores ── */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Pendentes',   value: pendentes.length,   cor: 'text-amber-600',  bg: 'bg-amber-50',  icon: '⏳' },
          { label: 'Convertidos', value: convertidos.length, cor: 'text-green-600',  bg: 'bg-green-50',  icon: '✅' },
          { label: 'Perdidos',    value: perdidos.length,    cor: 'text-red-600',    bg: 'bg-red-50',    icon: '❌' },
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

      {/* ── Formulário ── */}
      {showForm && (
        <div className="mm-card mb-6">
          <p className="mm-section-title">Novo Prospect Concorrente</p>
          <form onSubmit={handleSalvar} className="grid grid-cols-2 gap-4">

            <div className="col-span-2">
              <label className="mm-label">Nome da Empresa *</label>
              <input className="mm-input" value={form.nome_empresa}
                onChange={e => setForm(f => ({ ...f, nome_empresa: e.target.value }))} required />
            </div>

            <div>
              <label className="mm-label">CNPJ *</label>
              <input className="mm-input" placeholder="00.000.000/0000-00" value={form.cnpj}
                onChange={e => setForm(f => ({ ...f, cnpj: e.target.value }))} required />
            </div>

            <div>
              <label className="mm-label">Telefone *</label>
              <input className="mm-input" placeholder="(00) 00000-0000" value={form.telefone}
                onChange={e => setForm(f => ({ ...f, telefone: e.target.value }))} required />
            </div>

            <div>
              <label className="mm-label">E-mail *</label>
              <input type="email" className="mm-input" value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))} required />
            </div>

            <div>
              <label className="mm-label">Ramo de Atuação *</label>
              <input className="mm-input" placeholder="Ex: Padaria, Lanchonete..." value={form.ramo_atuacao}
                onChange={e => setForm(f => ({ ...f, ramo_atuacao: e.target.value }))} required />
            </div>

            <div className="col-span-2">
              <label className="mm-label">Razão Social do Concorrente *</label>
              <input className="mm-input" placeholder="Empresa concorrente que atende este cliente atualmente"
                value={form.razao_social_concorrente}
                onChange={e => setForm(f => ({ ...f, razao_social_concorrente: e.target.value }))} required />
            </div>

            <div>
              <label className="mm-label">Cidade</label>
              <input className="mm-input" value={form.cidade}
                onChange={e => setForm(f => ({ ...f, cidade: e.target.value }))} />
            </div>

            <div>
              <label className="mm-label">Estado</label>
              <input className="mm-input" maxLength={2} placeholder="SP" value={form.estado}
                onChange={e => setForm(f => ({ ...f, estado: e.target.value.toUpperCase() }))} />
            </div>

            <div className="col-span-2">
              <label className="mm-label">Observações</label>
              <textarea className="mm-input" rows={2} value={form.observacoes}
                onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} />
            </div>

            <div className="col-span-2 pt-2">
              <button type="submit" disabled={salvando} className="mm-btn-primary disabled:opacity-60">
                {salvando ? 'Salvando...' : '💾 Salvar Prospect'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Lista ── */}
      <div className="mm-card overflow-x-auto">
        {loading ? (
          <p className="text-center py-8 text-mm-text/40">Carregando...</p>
        ) : lista.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-4xl mb-3">🟣</p>
            <p className="text-mm-text/60">Nenhum prospect concorrente registrado.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-mm-border">
                {['Empresa', 'Concorrente', 'Ramo', 'Cidade/UF', 'Telefone', 'Status', 'Ações'].map(h => (
                  <th key={h} className="text-left py-3 px-3 text-xs font-semibold text-mm-text/50 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lista.map(p => (
                <tr key={p.id} className="border-b border-mm-border/50 hover:bg-mm-bg1 transition-colors">
                  <td className="py-3 px-3">
                    <p className="font-medium text-mm-text">{p.nome_empresa}</p>
                    <p className="text-xs text-mm-text/40">{p.cnpj}</p>
                  </td>
                  <td className="py-3 px-3 text-mm-text/70 max-w-[140px] truncate">{p.razao_social_concorrente}</td>
                  <td className="py-3 px-3 text-mm-text/70">{p.ramo_atuacao}</td>
                  <td className="py-3 px-3 text-mm-text/70">
                    {[p.cidade, p.estado].filter(Boolean).join(' / ') || '—'}
                  </td>
                  <td className="py-3 px-3 text-mm-text/70">{p.telefone}</td>
                  <td className="py-3 px-3">
                    <Badge variant={statusVariant[p.status as StatusProspect]}>
                      {statusLabel[p.status as StatusProspect]}
                    </Badge>
                    {p.status === 'perdido' && p.motivo_perda && (
                      <p className="text-xs text-mm-text/40 mt-0.5 max-w-[120px] truncate" title={p.motivo_perda}>
                        {p.motivo_perda}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    {p.status === 'pendente' && (
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => marcarConvertido(p.id)}
                          className="text-xs px-2 py-1 rounded bg-green-100 text-green-700 hover:bg-green-200 transition-colors"
                        >
                          ✅ Convertido
                        </button>
                        <button
                          onClick={() => { setSelecionado(p); setShowMotivoModal(true) }}
                          className="text-xs px-2 py-1 rounded bg-red-100 text-red-700 hover:bg-red-200 transition-colors"
                        >
                          ❌ Perdido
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

      {/* ── Modal motivo perda ── */}
      {showMotivoModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <p className="text-base font-semibold text-mm-text mb-1">❌ Registrar Perda</p>
            <p className="text-sm text-mm-text/60 mb-4">
              Informe o motivo da perda para <strong>{selecionado?.nome_empresa}</strong>.
            </p>
            <textarea
              className="mm-input w-full"
              rows={3}
              placeholder="Ex: Preço, prazo de entrega, relacionamento com concorrente..."
              value={motivoPerda}
              onChange={e => setMotivoPerda(e.target.value)}
            />
            <div className="flex gap-3 mt-4">
              <button onClick={confirmarPerda} className="mm-btn-primary flex-1">Confirmar</button>
              <button
                onClick={() => { setShowMotivoModal(false); setMotivoPerda(''); setSelecionado(null) }}
                className="mm-btn-secondary flex-1"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
