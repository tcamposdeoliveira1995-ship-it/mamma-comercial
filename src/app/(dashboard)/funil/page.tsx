'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

interface DadosFunil {
  amostras: number
  total: number
  prospect: number
  ativo: number
  perdido: number
  inativo: number
}

function FunilSVG({ dados }: { dados: DadosFunil }) {
  const etapas = [
    { label: 'Amostras Justificadas', valor: dados.amostras, cor: '#7C6A46' },
    { label: 'Total na Carteira', valor: dados.total,    cor: '#C8A46A' },
    { label: 'Em Prospecção',     valor: dados.prospect, cor: '#A88752' },
    { label: 'Convertido (Ativo)',valor: dados.ativo,    cor: '#5A4428' },
  ]
  const max = Math.max(dados.amostras, dados.total, 1)
  const larguraPerdido = Math.max((dados.perdido / max) * 100, 8)
  const larguraInativo = Math.max((dados.inativo / max) * 100, 8)
  const pctPerdido = dados.total > 0 ? ((dados.perdido / dados.total) * 100).toFixed(0) + '% do total' : null
  const pctInativo = dados.total > 0 ? ((dados.inativo / dados.total) * 100).toFixed(0) + '% do total' : null

  return (
    <div className="flex flex-col gap-2 w-full max-w-md mx-auto py-4">
      {etapas.map((e, i) => {
        const larguraPct = Math.max((e.valor / max) * 100, 8)
        const pctAnterior = i > 0 && etapas[i-1].valor > 0
          ? ((e.valor / etapas[i-1].valor) * 100).toFixed(0) + '%'
          : null
        return (
          <div key={e.label} className="flex flex-col items-center gap-1">
            {pctAnterior && (
              <div className="text-xs text-mm-text/40 flex items-center gap-1">
                <span className="w-px h-4 bg-mm-border" />
                <span>{pctAnterior} do estágio anterior</span>
              </div>
            )}
            <div
              className="h-12 rounded-lg flex items-center justify-between px-4 text-white text-sm font-medium transition-all"
              style={{ width: `${larguraPct}%`, minWidth: '160px', backgroundColor: e.cor }}
            >
              <span>{e.label}</span>
              <span className="text-white/80 text-base font-semibold">{e.valor}</span>
            </div>
          </div>
        )
      })}

      {/* Perdido e Inativo: fora do fluxo sequencial, mostrados separadamente */}
      <div className="flex flex-col items-center gap-3 mt-3 pt-3 border-t border-mm-border/40 w-full">
        <div className="flex flex-col items-center gap-1 w-full">
          {pctPerdido && (
            <div className="text-xs text-mm-text/40">{pctPerdido}</div>
          )}
          <div
            className="h-12 rounded-lg flex items-center justify-between px-4 text-white text-sm font-medium transition-all bg-red-800"
            style={{ width: `${larguraPerdido}%`, minWidth: '160px' }}
          >
            <span>🔴 Perdido</span>
            <span className="text-white/80 text-base font-semibold">{dados.perdido}</span>
          </div>
        </div>
        <div className="flex flex-col items-center gap-1 w-full">
          {pctInativo && (
            <div className="text-xs text-mm-text/40">{pctInativo}</div>
          )}
          <div
            className="h-12 rounded-lg flex items-center justify-between px-4 text-white text-sm font-medium transition-all bg-amber-700"
            style={{ width: `${larguraInativo}%`, minWidth: '160px' }}
          >
            <span>🟡 Inativo</span>
            <span className="text-white/80 text-base font-semibold">{dados.inativo}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function FunilPage() {
  const [dados, setDados] = useState<DadosFunil>({ amostras:0, total:0, prospect:0, ativo:0, perdido:0, inativo:0 })
  const [representantes, setRepresentantes] = useState<any[]>([])
  const [filtroRep, setFiltroRep] = useState('')
  const [filtroPeriodo, setFiltroPeriodo] = useState('todos')
  const [somentePerdido, setSomentePerdido] = useState(false)
  const [perfil, setPerfil] = useState('representante')
  const supabase = createClient()

  useEffect(() => { init() }, [])
  useEffect(() => { carregarFunil() }, [filtroRep, filtroPeriodo, somentePerdido])

  async function init() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: p } = await supabase.from('perfis').select('perfil').eq('id', user.id).single()
    setPerfil(p?.perfil ?? 'representante')
    if (['gerente','admin','diretoria'].includes(p?.perfil ?? '')) {
      const { data: reps } = await supabase.from('perfis').select('id, nome').eq('perfil','representante').eq('ativo',true)
      setRepresentantes(reps ?? [])
    }
    await carregarFunil()
  }

  async function carregarFunil() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const hoje = new Date()
    let dataInicio = ''
    if (filtroPeriodo === 'mes') dataInicio = `${hoje.getFullYear()}-${String(hoje.getMonth()+1).padStart(2,'0')}-01`
    else if (filtroPeriodo === '7d') dataInicio = new Date(Date.now()-7*86400000).toISOString().split('T')[0]
    else if (filtroPeriodo === '30d') dataInicio = new Date(Date.now()-30*86400000).toISOString().split('T')[0]

    let q = supabase.from('carteira_clientes').select('status, representante_id, criado_em')
    if (dataInicio) q = q.gte('criado_em', dataInicio)
    if (filtroRep) q = q.eq('representante_id', filtroRep)
    else if (!['gerente','admin','diretoria'].includes(perfil)) q = q.eq('representante_id', user.id)
    if (somentePerdido) q = q.eq('status', 'perdido')

    // Funil lincado às amostras: base do funil é a amostra que já foi
    // justificada (entrega confirmada), origem dos prospects na carteira.
    let qAmostras = supabase.from('amostras').select('id, representante_id, criado_em, status').neq('status', 'pendente')
    if (dataInicio) qAmostras = qAmostras.gte('criado_em', dataInicio)
    if (filtroRep) qAmostras = qAmostras.eq('representante_id', filtroRep)
    else if (!['gerente','admin','diretoria'].includes(perfil)) qAmostras = qAmostras.eq('representante_id', user.id)

    const [{ data: clientes }, { data: amostrasJustificadas }] = await Promise.all([q, qAmostras])

    const total = clientes?.length ?? 0
    const prospect = clientes?.filter(c=>c.status==='prospect').length ?? 0
    const ativo = clientes?.filter(c=>c.status==='ativo').length ?? 0
    const perdido = clientes?.filter(c=>c.status==='perdido').length ?? 0
    const inativo = clientes?.filter(c=>c.status==='inativo').length ?? 0
    const amostras = amostrasJustificadas?.length ?? 0

    setDados({ amostras, total, prospect, ativo, perdido, inativo })
  }

  const isGerente = ['gerente','admin','diretoria'].includes(perfil)

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-mm-text">🔽 Funil Comercial</h1>
        <p className="text-sm text-mm-text/50">Do envio da amostra à conversão do cliente, lincado à Carteira de Clientes</p>
      </div>

      {/* Filtros */}
      <div className="mm-card mb-6 flex flex-wrap gap-3">
        <div>
          <label className="mm-label">Período (cadastro na carteira)</label>
          <select className="mm-input w-auto" value={filtroPeriodo} onChange={e=>setFiltroPeriodo(e.target.value)}>
            <option value="todos">Todos</option>
            <option value="mes">Mês atual</option>
            <option value="7d">Últimos 7 dias</option>
            <option value="30d">Últimos 30 dias</option>
          </select>
        </div>
        {isGerente && (
          <div>
            <label className="mm-label">Representante</label>
            <select className="mm-input w-auto" value={filtroRep} onChange={e=>setFiltroRep(e.target.value)}>
              <option value="">Todos</option>
              {representantes.map(r=><option key={r.id} value={r.id}>{r.nome}</option>)}
            </select>
          </div>
        )}
        <div className="flex items-end">
          <button
            onClick={() => setSomentePerdido(v => !v)}
            className={`text-sm px-3 py-2 rounded-lg border transition-colors ${
              somentePerdido
                ? 'bg-red-600 text-white border-red-600'
                : 'bg-mm-bg1 text-mm-text/70 border-mm-border hover:bg-mm-bg2'
            }`}
          >
            🔴 Somente perdidos
          </button>
        </div>
      </div>

      {isGerente && (
        <p className="text-xs text-mm-text/50 mb-4">
          Mostrando dados de:{' '}
          <span className="font-medium text-mm-text">
            {filtroRep ? representantes.find(r => r.id === filtroRep)?.nome ?? '—' : 'Todos os representantes'}
          </span>
        </p>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {/* Funil visual */}
        <div className="mm-card">
          <p className="mm-section-title">Funil Visual</p>
          <FunilSVG dados={dados} />
        </div>

        {/* Métricas */}
        <div className="mm-card">
          <p className="mm-section-title">Métricas do Funil</p>
          <div className="space-y-4 mt-2">
            {[
              { label:'Amostras Justificadas', valor: dados.amostras, cor:'bg-[#7C6A46]' },
              { label:'Total na Carteira',    valor: dados.total,    cor:'bg-mm-gold' },
              { label:'Em Prospecção',        valor: dados.prospect, cor:'bg-mm-gold-dk' },
              { label:'Convertidos (Ativos)', valor: dados.ativo,    cor:'bg-green-600' },
              { label:'Perdidos',             valor: dados.perdido,  cor:'bg-red-600' },
              { label:'Inativos',             valor: dados.inativo,  cor:'bg-amber-600' },
            ].map(m=>(
              <div key={m.label} className="flex items-center gap-3 p-3 bg-mm-bg1 rounded-lg border border-mm-border">
                <span className={`w-3 h-3 rounded-full ${m.cor} shrink-0`} />
                <span className="text-sm text-mm-text/70 flex-1">{m.label}</span>
                <span className="text-lg font-semibold text-mm-gold-dk">{m.valor}</span>
              </div>
            ))}
          </div>

          <div className="mt-5 pt-4 border-t border-mm-border space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-mm-text/60">Tx. amostra → carteira</span>
              <span className="font-semibold">
                {dados.amostras > 0 ? ((dados.total/dados.amostras)*100).toFixed(1) : 0}%
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-mm-text/60">Tx. prospecção → conversão</span>
              <span className="font-semibold">
                {dados.prospect > 0 ? ((dados.ativo/dados.prospect)*100).toFixed(1) : 0}%
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-mm-text/60">Tx. de perda</span>
              <span className="font-semibold">
                {dados.total > 0 ? ((dados.perdido/dados.total)*100).toFixed(1) : 0}%
              </span>
            </div>
            <div className="flex justify-between text-sm font-semibold text-mm-gold-dk border-t border-mm-border pt-2 mt-2">
              <span>Tx. conversão geral</span>
              <span>
                {dados.total > 0 ? ((dados.ativo/dados.total)*100).toFixed(1) : 0}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
