'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

interface DadosFunil {
  solicitadas: number
  justificadas: number
  abertas: number
  perdidas: number
}

function FunilSVG({ dados }: { dados: DadosFunil }) {
  const etapas = [
    { label: 'Amostras Solicitadas',  valor: dados.solicitadas,  cor: '#C8A46A' },
    { label: 'Justificadas',          valor: dados.justificadas, cor: '#A88752' },
    { label: 'Clientes Abertos',      valor: dados.abertas,      cor: '#5A4428' },
  ]
  const max = Math.max(dados.solicitadas, 1)
  const larguraPerdidas = Math.max((dados.perdidas / max) * 100, 8)
  const pctPerdidas = dados.solicitadas > 0 ? ((dados.perdidas / dados.solicitadas) * 100).toFixed(0) + '% do total' : null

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

      {/* Perdidas: fora do fluxo sequencial, mostrada separadamente */}
      <div className="flex flex-col items-center gap-3 mt-3 pt-3 border-t border-mm-border/40 w-full">
        <div className="flex flex-col items-center gap-1 w-full">
          {pctPerdidas && (
            <div className="text-xs text-mm-text/40">{pctPerdidas}</div>
          )}
          <div
            className="h-12 rounded-lg flex items-center justify-between px-4 text-white text-sm font-medium transition-all bg-red-800"
            style={{ width: `${larguraPerdidas}%`, minWidth: '160px' }}
          >
            <span>🔴 Perdidas</span>
            <span className="text-white/80 text-base font-semibold">{dados.perdidas}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function FunilPage() {
  const [dados, setDados] = useState<DadosFunil>({ solicitadas: 0, justificadas: 0, abertas: 0, perdidas: 0 })
  const [representantes, setRepresentantes] = useState<any[]>([])
  const [filtroRep, setFiltroRep] = useState('')
  const [filtroPeriodo, setFiltroPeriodo] = useState('todos')
  const [somentePerdidas, setSomentePerdidas] = useState(false)
  const [perfil, setPerfil] = useState('representante')
  const supabase = createClient()

  useEffect(() => { init() }, [])
  useEffect(() => { carregarFunil() }, [filtroRep, filtroPeriodo, somentePerdidas])

  async function init() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: p } = await supabase.from('perfis').select('perfil').eq('id', user.id).single()
    setPerfil(p?.perfil ?? 'representante')
    if (['gerente','admin','diretoria'].includes(p?.perfil ?? '')) {
      // Inclui também quem não é 'representante' de perfil mas atua como
      // tal (ex.: admin que também está em campo — flag tambem_representante).
      const { data: reps } = await supabase.from('perfis').select('id, nome').eq('ativo',true)
        .or('perfil.eq.representante,tambem_representante.eq.true')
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

    // Funil ligado direto em Amostras: cada requisição é uma amostra "solicitada";
    // "justificada" é toda que já saiu do status inicial 'pendente'.
    let q = supabase.from('amostras').select('status, quantidade, representante_id, data')
    if (dataInicio) q = q.gte('data', dataInicio)
    if (filtroRep) q = q.eq('representante_id', filtroRep)
    else if (!['gerente','admin','diretoria'].includes(perfil)) q = q.eq('representante_id', user.id)
    if (somentePerdidas) q = q.eq('status', 'sem_retorno')

    const { data: amostras } = await q

    const soma = (lista: any[]) => lista.reduce((s, a) => s + (a.quantidade ?? 0), 0)
    const solicitadas  = soma(amostras ?? [])
    const justificadas = soma((amostras ?? []).filter(a => a.status !== 'pendente'))
    const abertas      = soma((amostras ?? []).filter(a => a.status === 'cliente_aberto'))
    const perdidas      = soma((amostras ?? []).filter(a => a.status === 'sem_retorno'))

    setDados({ solicitadas, justificadas, abertas, perdidas })
  }

  const isGerente = ['gerente','admin','diretoria'].includes(perfil)

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-mm-text">🔽 Funil Comercial</h1>
        <p className="text-sm text-mm-text/50">Amostras solicitadas → justificadas → clientes abertos</p>
      </div>

      {/* Filtros */}
      <div className="mm-card mb-6 flex flex-wrap gap-3">
        <div>
          <label className="mm-label">Período (data da requisição)</label>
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
            onClick={() => setSomentePerdidas(v => !v)}
            className={`text-sm px-3 py-2 rounded-lg border transition-colors ${
              somentePerdidas
                ? 'bg-red-600 text-white border-red-600'
                : 'bg-mm-bg1 text-mm-text/70 border-mm-border hover:bg-mm-bg2'
            }`}
          >
            🔴 Somente perdidas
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
              { label:'Amostras Solicitadas', valor: dados.solicitadas,  cor:'bg-mm-gold' },
              { label:'Justificadas',         valor: dados.justificadas, cor:'bg-mm-gold-dk' },
              { label:'Clientes Abertos',     valor: dados.abertas,      cor:'bg-green-600' },
              { label:'Perdidas',             valor: dados.perdidas,     cor:'bg-red-600' },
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
              <span className="text-mm-text/60">Tx. solicitada → justificada</span>
              <span className="font-semibold">
                {dados.solicitadas > 0 ? ((dados.justificadas/dados.solicitadas)*100).toFixed(1) : 0}%
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-mm-text/60">Tx. justificada → cliente aberto</span>
              <span className="font-semibold">
                {dados.justificadas > 0 ? ((dados.abertas/dados.justificadas)*100).toFixed(1) : 0}%
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-mm-text/60">Tx. de perda</span>
              <span className="font-semibold">
                {dados.solicitadas > 0 ? ((dados.perdidas/dados.solicitadas)*100).toFixed(1) : 0}%
              </span>
            </div>
            <div className="flex justify-between text-sm font-semibold text-mm-gold-dk border-t border-mm-border pt-2 mt-2">
              <span>Tx. conversão geral</span>
              <span>
                {dados.solicitadas > 0 ? ((dados.abertas/dados.solicitadas)*100).toFixed(1) : 0}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
