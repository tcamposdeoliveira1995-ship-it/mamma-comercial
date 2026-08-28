'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { StatusCliente } from '@/types'
import Badge from '@/components/ui/Badge'

type BadgeVariant = 'info' | 'warning' | 'danger' | 'success' | 'gold'

const statusVariant: Record<StatusCliente, BadgeVariant> = {
  ativo:    'success',
  inativo:  'warning',
  prospect: 'info',
  perdido:  'danger',
}

const statusLabel: Record<StatusCliente, string> = {
  ativo:    '🟢 Ativo',
  inativo:  '🟡 Inativo',
  prospect: '🔵 Prospect',
  perdido:  '🔴 Perdido',
}

const formInicial = {
  nome_empresa: '',
  cnpj: '',
  telefone: '',
  email: '',
  ramo_atuacao: '',
  cidade: '',
  estado: '',
  regiao: '',
  status: 'ativo' as StatusCliente,
  observacoes: '',
}

type AbaAtiva = 'lista' | 'historico'

export default function CarteiraPage() {
  const [clientes, setClientes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(formInicial)
  const [salvando, setSalvando] = useState(false)
  const [busca, setBusca] = useState('')
  const [filtroStatus, setFiltroStatus] = useState<StatusCliente | 'todos'>('todos')
  const [representantes, setRepresentantes] = useState<any[]>([])
  const [isGerente, setIsGerente] = useState(false)
  const [repFiltro, setRepFiltro] = useState('')
  const [clienteSelecionado, setClienteSelecionado] = useState<any | null>(null)
  const [abaAtiva, setAbaAtiva] = useState<AbaAtiva>('lista')
  const [historico, setHistorico] = useState<any[]>([])
  const [loadingHistorico, setLoadingHistorico] = useState(false)
  const [showTrocaModal, setShowTrocaModal] = useState(false)
  const [trocaForm, setTrocaForm] = useState({ representante_novo_id: '', motivo: '' })

  const supabase = createClient()

  useEffect(() => { init() }, [])

  async function init() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: p } = await supabase.from('perfis').select('perfil').eq('id', user.id).single()
    const gerente = ['gerente', 'admin', 'diretoria'].includes(p?.perfil ?? '')
    setIsGerente(gerente)
    if (gerente) {
      const { data: reps } = await supabase.from('perfis').select('id, nome').eq('ativo', true).in('perfil', ['representante', 'gerente'])
      setRepresentantes(reps ?? [])
    }
    await carregar()
  }

  async function carregar() {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: p } = await supabase.from('perfis').select('perfil').eq('id', user.id).single()
    const gerente = ['gerente', 'admin', 'diretoria'].includes(p?.perfil ?? '')

    let q = supabase
      .from('carteira_clientes')
      .select('*, perfis(nome)')
      .order('nome_empresa', { ascending: true })
    if (!gerente) q = q.eq('representante_id', user.id)
    if (repFiltro) q = q.eq('representante_id', repFiltro)
    const { data } = await q
    setClientes(data ?? [])
    setLoading(false)
  }

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault()
    setSalvando(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('carteira_clientes').insert({
      ...form,
      representante_id: user.id,
      criado_por: user.id,
    })
    setSalvando(false)
    setShowForm(false)
    setForm(formInicial)
    carregar()
  }

  async function atualizarStatus(id: string, status: StatusCliente) {
    await supabase.from('carteira_clientes').update({ status }).eq('id', id)
    carregar()
    if (clienteSelecionado?.id === id) setClienteSelecionado((c: any) => ({ ...c, status }))
  }

  async function abrirHistorico(cliente: any) {
    setClienteSelecionado(cliente)
    setAbaAtiva('historico')
    setLoadingHistorico(true)

    const [{ data: visitas }, { data: conversoes }, { data: trocas }] = await Promise.all([
      supabase.from('visitas').select('*').eq('nome_estabelecimento', cliente.nome_empresa).order('data', { ascending: false }).limit(20),
      supabase.from('historico_conversoes').select('*, perfis(nome)').eq('cliente_id', cliente.id).order('criado_em', { ascending: false }),
      supabase.from('historico_troca_representante')
        .select('*, ant:representante_anterior_id(nome), novo:representante_novo_id(nome)')
        .eq('cliente_id', cliente.id).order('trocado_em', { ascending: false }),
    ])

    setHistorico([
      ...(visitas ?? []).map((v: any) => ({ tipo: 'visita', data: v.data, ...v })),
      ...(conversoes ?? []).map((c: any) => ({ tipo: 'conversao', data: c.data_conversao, ...c })),
      ...(trocas ?? []).map((t: any) => ({ tipo: 'troca', data: t.trocado_em, ...t })),
    ].sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime()))

    setLoadingHistorico(false)
  }

  async function confirmarTroca() {
    if (!trocaForm.representante_novo_id) { alert('Selecione o novo representante.'); return }
    const { data: { user } } = await supabase.auth.getUser()
    if (!user || !clienteSelecionado) return

    await supabase.from('historico_troca_representante').insert({
      cliente_id: clienteSelecionado.id,
      representante_anterior_id: clienteSelecionado.representante_id,
      representante_novo_id: trocaForm.representante_novo_id,
      motivo: trocaForm.motivo,
      trocado_por: user.id,
    })
    await supabase.from('carteira_clientes').update({
      representante_id: trocaForm.representante_novo_id,
    }).eq('id', clienteSelecionado.id)

    setShowTrocaModal(false)
    setTrocaForm({ representante_novo_id: '', motivo: '' })
    carregar()
    abrirHistorico({ ...clienteSelecionado, representante_id: trocaForm.representante_novo_id })
  }

  const clientesFiltrados = clientes.filter(c => {
    const matchBusca = busca === '' ||
      c.nome_empresa?.toLowerCase().includes(busca.toLowerCase()) ||
      c.cidade?.toLowerCase().includes(busca.toLowerCase()) ||
      c.cnpj?.includes(busca)
    const matchStatus = filtroStatus === 'todos' || c.status === filtroStatus
    return matchBusca && matchStatus
  })

  const contadores = {
    ativo:    clientes.filter(c => c.status === 'ativo').length,
    inativo:  clientes.filter(c => c.status === 'inativo').length,
    prospect: clientes.filter(c => c.status === 'prospect').length,
    perdido:  clientes.filter(c => c.status === 'perdido').length,
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-mm-text">👜 Carteira de Clientes</h1>
          <p className="text-sm text-mm-text/50">Gestão de clientes por representante com histórico completo</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="mm-btn-primary text-sm">
          {showForm ? 'Cancelar' : '+ Novo Cliente'}
        </button>
      </div>

      {/* ── Contadores ── */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        {(Object.entries(contadores) as [StatusCliente, number][]).map(([s, v]) => (
          <button
            key={s}
            onClick={() => setFiltroStatus(filtroStatus === s ? 'todos' : s)}
            className={`mm-card flex items-center gap-3 transition-all ${filtroStatus === s ? 'ring-2 ring-mm-gold' : ''}`}
          >
            <span className="text-xl">{statusLabel[s].split(' ')[0]}</span>
            <div className="text-left">
              <p className="text-xl font-semibold text-mm-text">{v}</p>
              <p className="text-xs text-mm-text/50 capitalize">{s}</p>
            </div>
          </button>
        ))}
      </div>

      {/* ── Formulário ── */}
      {showForm && (
        <div className="mm-card mb-6">
          <p className="mm-section-title">Novo Cliente</p>
          <form onSubmit={handleSalvar} className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="mm-label">Nome da Empresa *</label>
              <input className="mm-input" value={form.nome_empresa}
                onChange={e => setForm(f => ({ ...f, nome_empresa: e.target.value }))} required />
            </div>
            <div>
              <label className="mm-label">CNPJ</label>
              <input className="mm-input" placeholder="00.000.000/0000-00" value={form.cnpj}
                onChange={e => setForm(f => ({ ...f, cnpj: e.target.value }))} />
            </div>
            <div>
              <label className="mm-label">Telefone</label>
              <input className="mm-input" value={form.telefone}
                onChange={e => setForm(f => ({ ...f, telefone: e.target.value }))} />
            </div>
            <div>
              <label className="mm-label">E-mail</label>
              <input type="email" className="mm-input" value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
            </div>
            <div>
              <label className="mm-label">Ramo de Atuação</label>
              <input className="mm-input" placeholder="Ex: Padaria, Lanchonete..." value={form.ramo_atuacao}
                onChange={e => setForm(f => ({ ...f, ramo_atuacao: e.target.value }))} />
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
            <div>
              <label className="mm-label">Região</label>
              <input className="mm-input" placeholder="Ex: Interior SP, Grande SP..." value={form.regiao}
                onChange={e => setForm(f => ({ ...f, regiao: e.target.value }))} />
            </div>
            <div>
              <label className="mm-label">Status</label>
              <select className="mm-input" value={form.status}
                onChange={e => setForm(f => ({ ...f, status: e.target.value as StatusCliente }))}>
                <option value="ativo">🟢 Ativo</option>
                <option value="inativo">🟡 Inativo</option>
                <option value="prospect">🔵 Prospect</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="mm-label">Observações</label>
              <textarea className="mm-input" rows={2} value={form.observacoes}
                onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} />
            </div>
            <div className="col-span-2 pt-2">
              <button type="submit" disabled={salvando} className="mm-btn-primary disabled:opacity-60">
                {salvando ? 'Salvando...' : '💾 Salvar Cliente'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Filtros de busca ── */}
      <div className="flex gap-3 mb-4">
        <input
          className="mm-input flex-1"
          placeholder="🔍 Buscar por nome, cidade ou CNPJ..."
          value={busca}
          onChange={e => setBusca(e.target.value)}
        />
        {isGerente && (
          <select className="mm-input w-48" value={repFiltro}
            onChange={e => { setRepFiltro(e.target.value); setTimeout(carregar, 100) }}>
            <option value="">Todos os representantes</option>
            {representantes.map(r => <option key={r.id} value={r.id}>{r.nome}</option>)}
          </select>
        )}
      </div>

      {/* ── Conteúdo principal ── */}
      {abaAtiva === 'lista' ? (
        <div className="mm-card overflow-x-auto">
          {loading ? (
            <p className="text-center py-8 text-mm-text/40">Carregando...</p>
          ) : clientesFiltrados.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-4xl mb-3">👜</p>
              <p className="text-mm-text/60">Nenhum cliente encontrado.</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-mm-border">
                  {['Empresa', 'Ramo', 'Cidade/UF', 'Telefone', 'Representante', 'Status', 'Ações'].map(h => (
                    <th key={h} className="text-left py-3 px-3 text-xs font-semibold text-mm-text/50 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {clientesFiltrados.map(c => (
                  <tr key={c.id} className="border-b border-mm-border/50 hover:bg-mm-bg1 transition-colors">
                    <td className="py-3 px-3">
                      <p className="font-medium text-mm-text">{c.nome_empresa}</p>
                      {c.cnpj && <p className="text-xs text-mm-text/40">{c.cnpj}</p>}
                    </td>
                    <td className="py-3 px-3 text-mm-text/70">{c.ramo_atuacao || '—'}</td>
                    <td className="py-3 px-3 text-mm-text/70">
                      {[c.cidade, c.estado].filter(Boolean).join(' / ') || '—'}
                    </td>
                    <td className="py-3 px-3 text-mm-text/70">{c.telefone || '—'}</td>
                    <td className="py-3 px-3 text-mm-text/60 text-xs">{c.perfis?.nome || '—'}</td>
                    <td className="py-3 px-3">
                      <Badge variant={statusVariant[c.status as StatusCliente]}>
                        {statusLabel[c.status as StatusCliente]}
                      </Badge>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => abrirHistorico(c)}
                          className="text-xs px-2 py-1 rounded bg-mm-gold-lt text-mm-gold-dk hover:bg-mm-gold/20 transition-colors"
                        >
                          📋 Histórico
                        </button>
                        {c.status === 'inativo' && (
                          <button
                            onClick={() => atualizarStatus(c.id, 'ativo')}
                            className="text-xs px-2 py-1 rounded bg-green-100 text-green-700 hover:bg-green-200 transition-colors"
                          >
                            Reativar
                          </button>
                        )}
                        {c.status === 'ativo' && (
                          <button
                            onClick={() => atualizarStatus(c.id, 'inativo')}
                            className="text-xs px-2 py-1 rounded bg-amber-100 text-amber-700 hover:bg-amber-200 transition-colors"
                          >
                            Inativar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        /* ── Painel de Histórico ── */
        <div>
          <div className="flex items-center gap-3 mb-4">
            <button
              onClick={() => { setAbaAtiva('lista'); setClienteSelecionado(null) }}
              className="mm-btn-secondary text-sm"
            >
              ← Voltar
            </button>
            <div>
              <p className="font-semibold text-mm-text">{clienteSelecionado?.nome_empresa}</p>
              <p className="text-xs text-mm-text/50">
                {[clienteSelecionado?.cidade, clienteSelecionado?.estado].filter(Boolean).join(' / ')}
                {clienteSelecionado?.ramo_atuacao ? ` · ${clienteSelecionado.ramo_atuacao}` : ''}
              </p>
            </div>
            <div className="ml-auto flex gap-2">
              <select
                className="mm-input text-sm w-auto"
                value={clienteSelecionado?.status}
                onChange={e => atualizarStatus(clienteSelecionado.id, e.target.value as StatusCliente)}
              >
                <option value="ativo">🟢 Ativo</option>
                <option value="inativo">🟡 Inativo</option>
                <option value="prospect">🔵 Prospect</option>
                <option value="perdido">🔴 Perdido</option>
              </select>
              {isGerente && (
                <button
                  onClick={() => setShowTrocaModal(true)}
                  className="mm-btn-secondary text-sm"
                >
                  🔄 Trocar Representante
                </button>
              )}
            </div>
          </div>

          {/* Ficha do cliente */}
          <div className="mm-card mb-4">
            <p className="mm-section-title">Dados do Cliente</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-3 text-sm">
              {[
                { label: 'CNPJ',          value: clienteSelecionado?.cnpj },
                { label: 'Telefone',      value: clienteSelecionado?.telefone },
                { label: 'E-mail',        value: clienteSelecionado?.email },
                { label: 'Ramo',          value: clienteSelecionado?.ramo_atuacao },
                { label: 'Cidade',        value: clienteSelecionado?.cidade },
                { label: 'Estado',        value: clienteSelecionado?.estado },
                { label: 'Região',        value: clienteSelecionado?.regiao },
                { label: 'Representante', value: clienteSelecionado?.perfis?.nome },
              ].map(item => item.value ? (
                <div key={item.label}>
                  <p className="text-xs text-mm-text/40 mb-0.5">{item.label}</p>
                  <p className="text-mm-text font-medium">{item.value}</p>
                </div>
              ) : null)}
            </div>
            {clienteSelecionado?.observacoes && (
              <div className="mt-3 pt-3 border-t border-mm-border">
                <p className="text-xs text-mm-text/40 mb-0.5">Observações</p>
                <p className="text-sm text-mm-text/70">{clienteSelecionado.observacoes}</p>
              </div>
            )}
          </div>

          {/* Timeline de histórico */}
          <div className="mm-card">
            <p className="mm-section-title mb-4">Histórico Completo</p>
            {loadingHistorico ? (
              <p className="text-center py-8 text-mm-text/40">Carregando histórico...</p>
            ) : historico.length === 0 ? (
              <p className="text-center py-8 text-mm-text/40">Nenhum registro encontrado.</p>
            ) : (
              <div className="space-y-3">
                {historico.map((item, i) => (
                  <div key={i} className="flex gap-3 pb-3 border-b border-mm-border/40 last:border-0">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-sm
                      bg-mm-bg1 border border-mm-border">
                      {item.tipo === 'visita' ? '📍' : item.tipo === 'conversao' ? '✅' : '🔄'}
                    </div>
                    <div className="flex-1 min-w-0">
                      {item.tipo === 'visita' && (
                        <>
                          <p className="text-sm font-medium text-mm-text">
                            Visita — {item.tipo_visita ? item.tipo_visita.replace(/_/g, ' ') : 'sem categoria'}
                          </p>
                          {item.observacoes && (
                            <p className="text-xs text-mm-text/60 mt-0.5 truncate">{item.observacoes}</p>
                          )}
                        </>
                      )}
                      {item.tipo === 'conversao' && (
                        <p className="text-sm font-medium text-green-700">Cliente convertido</p>
                      )}
                      {item.tipo === 'troca' && (
                        <p className="text-sm font-medium text-mm-text">
                          Representante alterado
                          {item.ant?.nome ? ` de ${item.ant.nome}` : ''}
                          {item.novo?.nome ? ` para ${item.novo.nome}` : ''}
                        </p>
                      )}
                      <p className="text-xs text-mm-text/40 mt-0.5">
                        {new Date(item.data).toLocaleDateString('pt-BR')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Modal troca de representante ── */}
      {showTrocaModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <p className="text-base font-semibold text-mm-text mb-1">🔄 Trocar Representante</p>
            <p className="text-sm text-mm-text/60 mb-4">
              O histórico será preservado após a troca.
            </p>
            <div className="space-y-3">
              <div>
                <label className="mm-label">Novo Representante *</label>
                <select className="mm-input" value={trocaForm.representante_novo_id}
                  onChange={e => setTrocaForm(f => ({ ...f, representante_novo_id: e.target.value }))}>
                  <option value="">Selecione...</option>
                  {representantes
                    .filter(r => r.id !== clienteSelecionado?.representante_id)
                    .map(r => <option key={r.id} value={r.id}>{r.nome}</option>)}
                </select>
              </div>
              <div>
                <label className="mm-label">Motivo</label>
                <textarea className="mm-input" rows={2}
                  placeholder="Ex: Mudança de território, saída do representante..."
                  value={trocaForm.motivo}
                  onChange={e => setTrocaForm(f => ({ ...f, motivo: e.target.value }))} />
              </div>
            </div>
            <div className="flex gap-3 mt-4">
              <button onClick={confirmarTroca} className="mm-btn-primary flex-1">Confirmar Troca</button>
              <button
                onClick={() => { setShowTrocaModal(false); setTrocaForm({ representante_novo_id: '', motivo: '' }) }}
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
