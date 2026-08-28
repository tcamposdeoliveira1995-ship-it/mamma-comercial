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
  cidade: '',
  estado: '',
}

export default function ProspectsPage() {
  const [lista, setLista] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(formInicial)
  const [salvando, setSalvando] = useState(false)
  const [convertendoId, setConvertendoId] = useState<string | null>(null)
  const [selecionado, setSelecionado] = useState<any | null>(null)
  const [motivoPerda, setMotivoPerda] = useState('')
  const [showMotivoModal, setShowMotivoModal] = useState(false)
  const [isGerente, setIsGerente] = useState(false)
  const supabase = createClient()

  useEffect(() => { carregar() }, [])

  async function carregar() {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: perfil } = await supabase.from('perfis').select('perfil').eq('id', user.id).single()
    const gerente = ['gerente', 'admin', 'diretoria'].includes(perfil?.perfil ?? '')
    setIsGerente(gerente)

    let q = supabase.from('prospects').select('*, perfis(nome)').order('criado_em', { ascending: false })
    if (!gerente) q = q.eq('representante_id', user.id)
    const { data } = await q
    setLista(data ?? [])
    setLoading(false)
  }

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault()
    setSalvando(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setSalvando(false); return }
    const { error } = await supabase.from('prospects').insert({
      ...form,
      representante_id: user.id,
      status: 'pendente',
    })
    setSalvando(false)
    if (error) { alert('Erro ao salvar prospect: ' + error.message); return }
    setShowForm(false)
    setForm(formInicial)
    carregar()
  }

  // Converter um prospect em cliente: cria o registro na Carteira de Clientes,
  // registra o histórico de conversão e atualiza o próprio prospect.
  async function marcarConvertido(p: any) {
    if (!confirm(`Converter "${p.nome_empresa}" em cliente na Carteira? Isso cria um novo registro em Carteira de Clientes.`)) return
    setConvertendoId(p.id)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setConvertendoId(null); return }

    const hoje = new Date().toISOString().split('T')[0]

    const { data: cliente, error: erroCliente } = await supabase
      .from('carteira_clientes')
      .insert({
        nome_empresa: p.nome_empresa,
        cnpj: p.cnpj,
        telefone: p.telefone,
        email: p.email,
        cidade: p.cidade,
        estado: p.estado,
        status: 'ativo',
        representante_id: p.representante_id,
        criado_por: user.id,
      })
      .select()
      .single()

    if (erroCliente || !cliente) {
      alert('Erro ao criar cliente na Carteira: ' + (erroCliente?.message ?? 'desconhecido'))
      setConvertendoId(null)
      return
    }

    const { error: erroHistorico } = await supabase.from('historico_conversoes').insert({
      representante_id: p.representante_id,
      prospect_id: p.id,
      cliente_id: cliente.id,
      data_conversao: hoje,
    })
    if (erroHistorico) {
      alert('Cliente criado, mas houve um erro ao registrar o histórico de conversão: ' + erroHistorico.message)
    }

    const { error: erroProspect } = await supabase.from('prospects').update({
      status: 'convertido',
      cliente_id: cliente.id,
      data_conversao: hoje,
    }).eq('id', p.id)
    if (erroProspect) {
      alert('Cliente criado, mas houve um erro ao atualizar o status do prospect: ' + erroProspect.message)
    }

    setConvertendoId(null)
    carregar()
  }

  async function confirmarPerda() {
    if (!motivoPerda.trim()) { alert('Informe o motivo da perda.'); return }
    await supabase.from('prospects').update({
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

  // Dias entre duas datas (só a parte de data, sem hora, pra não variar por fuso)
  function diasEntre(inicio: string, fim: string) {
    const a = new Date(inicio.split('T')[0] + 'T00:00:00')
    const b = new Date(fim.split('T')[0] + 'T00:00:00')
    return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86400000))
  }

  const hojeStr = new Date().toISOString().split('T')[0]

  // Texto + cor do contador de dias, dependendo do status do prospect
  function infoDias(p: any) {
    if (p.status === 'convertido' && p.data_conversao) {
      const dias = diasEntre(p.data_primeiro_contato, p.data_conversao)
      return { texto: `Fechou em ${dias}d`, pill: 'bg-green-100 text-green-700' }
    }
    if (p.status === 'perdido') {
      const dias = diasEntre(p.data_primeiro_contato, p.atualizado_em ?? hojeStr)
      return { texto: `${dias}d até perder`, pill: 'bg-mm-bg1 text-mm-text/50' }
    }
    const dias = diasEntre(p.data_primeiro_contato, hojeStr)
    if (dias >= 3) return { texto: `${dias} dia${dias === 1 ? '' : 's'}`, pill: 'bg-red-100 text-red-700 font-semibold' }
    return { texto: `${dias} dia${dias === 1 ? '' : 's'}`, pill: 'bg-mm-bg1 text-mm-text/60' }
  }

  // Iniciais para o "avatar" do representante na tabela (ex: "Edson Munhoz" → "EM")
  function iniciais(nome?: string) {
    if (!nome) return '—'
    const partes = nome.trim().split(/\s+/)
    return ((partes[0]?.[0] ?? '') + (partes[1]?.[0] ?? '')).toUpperCase()
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-mm-text">🔵 Prospects</h1>
          <p className="text-sm text-mm-text/50">Prospecção de novos clientes — converta para a Carteira quando fechar</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="mm-btn-primary text-sm">
          {showForm ? 'Cancelar' : '+ Novo Prospect'}
        </button>
      </div>

      {/* ── Contadores ── */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Pendentes',   value: pendentes.length,   cor: 'text-amber-700',  bg: 'bg-amber-50',  border: 'border-amber-300', badge: 'bg-amber-100', icon: '⏳' },
          { label: 'Convertidos', value: convertidos.length, cor: 'text-green-700',  bg: 'bg-green-50',  border: 'border-green-300', badge: 'bg-green-100', icon: '✅' },
          { label: 'Perdidos',    value: perdidos.length,    cor: 'text-red-700',    bg: 'bg-red-50',    border: 'border-red-300',   badge: 'bg-red-100',   icon: '❌' },
        ].map(c => (
          <div key={c.label} className={`mm-card flex items-center gap-4 ${c.bg} border-l-4 ${c.border}`}>
            <span className={`w-11 h-11 rounded-full flex items-center justify-center text-lg shrink-0 ${c.badge}`}>
              {c.icon}
            </span>
            <div>
              <p className={`text-2xl font-semibold leading-tight ${c.cor}`}>{c.value}</p>
              <p className="text-xs text-mm-text/60">{c.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Formulário ── */}
      {showForm && (
        <div className="mm-card mb-6">
          <p className="mm-section-title">Novo Prospect</p>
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
              <input className="mm-input" placeholder="(00) 00000-0000" value={form.telefone}
                onChange={e => setForm(f => ({ ...f, telefone: e.target.value }))} />
            </div>

            <div>
              <label className="mm-label">E-mail</label>
              <input type="email" className="mm-input" value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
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

            <div className="col-span-2 pt-2">
              <button type="submit" disabled={salvando} className="mm-btn-primary disabled:opacity-60">
                {salvando ? 'Salvando...' : '💾 Salvar Prospect'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Lista ── */}
      <div className="mm-card overflow-x-auto p-0">
        {loading ? (
          <p className="text-center py-8 text-mm-text/40">Carregando...</p>
        ) : lista.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-4xl mb-3">🔵</p>
            <p className="text-mm-text/60">Nenhum prospect registrado.</p>
          </div>
        ) : (
          <table className="w-full min-w-[900px] text-sm border-separate border-spacing-0">
            <thead>
              <tr>
                {[
                  'Empresa', 'Data', 'Dias em aberto', 'Cidade/UF', 'Telefone',
                  ...(isGerente ? ['Representante'] : []),
                  'Status', 'Ações',
                ].map(h => (
                  <th key={h} className="text-left py-3 px-4 text-[11px] font-semibold text-mm-text/50 uppercase tracking-wide bg-mm-bg1 border-b border-mm-border first:rounded-tl-xl last:rounded-tr-xl">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lista.map(p => (
                <tr key={p.id} className="group hover:bg-mm-gold-lt/40 transition-colors">
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle max-w-[220px]">
                    <p className="font-medium text-mm-text truncate" title={p.nome_empresa}>{p.nome_empresa}</p>
                    {p.cnpj && <p className="text-xs text-mm-text/40 truncate">{p.cnpj}</p>}
                  </td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle text-mm-text/70 whitespace-nowrap">
                    {new Date(p.data_primeiro_contato + 'T00:00:00').toLocaleDateString('pt-BR')}
                  </td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle whitespace-nowrap">
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs ${infoDias(p).pill}`}>
                      {infoDias(p).texto}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle text-mm-text/70">
                    {[p.cidade, p.estado].filter(Boolean).join(' / ') || '—'}
                  </td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle text-mm-text/70 whitespace-nowrap">
                    {p.telefone || '—'}
                  </td>
                  {isGerente && (
                    <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-mm-gold-lt text-mm-gold-dk text-[10px] font-semibold flex items-center justify-center shrink-0">
                          {iniciais(p.perfis?.nome)}
                        </span>
                        <span className="text-xs text-mm-text/70 whitespace-nowrap">{p.perfis?.nome || '—'}</span>
                      </div>
                    </td>
                  )}
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle">
                    <Badge variant={statusVariant[p.status as StatusProspect]}>
                      {statusLabel[p.status as StatusProspect]}
                    </Badge>
                    {p.status === 'perdido' && p.motivo_perda && (
                      <p className="text-xs text-mm-text/40 mt-0.5 max-w-[140px] truncate" title={p.motivo_perda}>
                        {p.motivo_perda}
                      </p>
                    )}
                  </td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle">
                    {p.status === 'pendente' && (
                      <div className="flex gap-1.5 whitespace-nowrap">
                        <button
                          onClick={() => marcarConvertido(p)}
                          disabled={convertendoId === p.id}
                          className="text-xs px-2.5 py-1.5 rounded-md bg-green-100 text-green-700 hover:bg-green-200 transition-colors disabled:opacity-60"
                        >
                          {convertendoId === p.id ? 'Convertendo...' : '✅ Convertido'}
                        </button>
                        <button
                          onClick={() => { setSelecionado(p); setShowMotivoModal(true) }}
                          className="text-xs px-2.5 py-1.5 rounded-md bg-red-100 text-red-700 hover:bg-red-200 transition-colors"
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
              placeholder="Ex: Preço, prazo de entrega, sem interesse..."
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
