'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { TipoVisita, TipoVisitaLabels } from '@/types'

const MESES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']

const tiposCores: Record<TipoVisita, string> = {
  prospect:             'bg-blue-400',
  prospect_concorrente: 'bg-purple-400',
  cliente_ativo_mix:    'bg-green-400',
  cliente_inativo:      'bg-amber-400',
  reclamacao:           'bg-red-400',
  treinamento:          'bg-mm-gold',
}

export default function DiretoriaPage() {
  const router = useRouter()
  const supabase = createClient()

  // ── Filtros ──
  const hoje = new Date()
  const [filtros, setFiltros] = useState({
    periodo_inicio: format(startOfMonth(hoje), 'yyyy-MM-dd'),
    periodo_fim:    format(endOfMonth(hoje),   'yyyy-MM-dd'),
    representante_id: '',
    cidade: '',
    estado: '',
    regiao: '',
  })

  // ── Dados ──
  const [representantes, setRepresentantes] = useState<any[]>([])
  const [dados, setDados] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function verificarAcesso() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      const { data: p } = await supabase.from('perfis').select('perfil').eq('id', user.id).single()
      if (!['admin', 'diretoria'].includes(p?.perfil ?? '')) { router.push('/dashboard'); return }
      const { data: reps } = await supabase.from('perfis').select('id, nome').eq('perfil', 'representante').eq('ativo', true)
      setRepresentantes(reps ?? [])
      await carregar(filtros)
    }
    verificarAcesso()
  }, [])

  const carregar = useCallback(async (f: typeof filtros) => {
    setLoading(true)

    const { inicio, fim } = { inicio: f.periodo_inicio, fim: f.periodo_fim }
    const inicioSem = format(startOfWeek(hoje, { weekStartsOn: 1 }), 'yyyy-MM-dd')
    const fimSem    = format(endOfWeek(hoje,   { weekStartsOn: 1 }), 'yyyy-MM-dd')

    // ── Visitas ──
    let qV = supabase.from('visitas')
      .select('id, representante_id, tipo_visita, tempo_permanencia_min, cidade, data, perfis(nome)')
      .gte('data', inicio).lte('data', fim)
    if (f.representante_id) qV = qV.eq('representante_id', f.representante_id)
    if (f.cidade) qV = qV.ilike('cidade', `%${f.cidade}%`)
    const { data: visitas } = await qV

    // ── Visitas semana ──
    let qVS = supabase.from('visitas').select('id, representante_id')
      .gte('data', inicioSem).lte('data', fimSem)
    if (f.representante_id) qVS = qVS.eq('representante_id', f.representante_id)
    const { data: visitasSem } = await qVS

    // ── Rotas ──
    let qR = supabase.from('rotas').select('distancia_total_km, representante_id')
      .gte('data', inicio).lte('data', fim)
    if (f.representante_id) qR = qR.eq('representante_id', f.representante_id)
    const { data: rotas } = await qR

    // ── Kits/Amostras (fonte real: tabela `amostras`, usada em /amostras) ──
    let qK = supabase.from('amostras').select('status, quantidade, representante_id')
      .gte('data', inicio).lte('data', fim)
    if (f.representante_id) qK = qK.eq('representante_id', f.representante_id)
    const { data: kits } = await qK

    // ── Prospects ──
    let qP = supabase.from('prospects').select('id, status, representante_id')
    if (f.representante_id) qP = qP.eq('representante_id', f.representante_id)
    const { data: prospects } = await qP

    // ── Prospect Concorrente ──
    let qPC = supabase.from('prospect_concorrente').select('id, status, representante_id')
    if (f.representante_id) qPC = qPC.eq('representante_id', f.representante_id)
    const { data: prospectConc } = await qPC

    // ── Metas ──
    let qM = supabase.from('metas').select('meta_visitas, meta_kits, meta_conversoes, usuario_id')
      .eq('mes', hoje.getMonth() + 1).eq('ano', hoje.getFullYear())
    if (f.representante_id) qM = qM.eq('usuario_id', f.representante_id)
    const { data: metas } = await qM

    // ── Reps ativos ──
    const { data: repsAtivos } = await supabase
      .from('perfis').select('id, nome').eq('perfil', 'representante').eq('ativo', true)

    // ── Cálculos ──
    const totalVisitas    = visitas?.length ?? 0
    const kmTotal         = rotas?.reduce((s, r) => s + (r.distancia_total_km ?? 0), 0) ?? 0
    const totalKits       = kits?.reduce((s, k) => s + (k.quantidade ?? 0), 0) ?? 0
    const kitsConvertidos = kits?.filter(k => k.status === 'cliente_aberto').reduce((s, k) => s + (k.quantidade ?? 0), 0) ?? 0
    const taxaConversao   = totalKits > 0 ? ((kitsConvertidos / totalKits) * 100).toFixed(1) : '0.0'
    const cidadesSet      = new Set(visitas?.map(v => v.cidade).filter(Boolean))
    const tempoMedio      = totalVisitas > 0
      ? Math.round((visitas?.reduce((s, v) => s + (v.tempo_permanencia_min ?? 0), 0) ?? 0) / totalVisitas)
      : 0

    // Contagem por tipo
    const porTipo: Record<string, number> = {}
    visitas?.forEach(v => {
      if (v.tipo_visita) porTipo[v.tipo_visita] = (porTipo[v.tipo_visita] ?? 0) + 1
    })

    // Ranking por representante
    const rankMap: Record<string, { nome: string; visitas: number; conversoes: number; kits: number }> = {}
    ;(repsAtivos ?? []).forEach(r => { rankMap[r.id] = { nome: r.nome, visitas: 0, conversoes: 0, kits: 0 } })
    ;(visitas ?? []).forEach(v => {
      if (rankMap[v.representante_id]) rankMap[v.representante_id].visitas++
    })
    ;(kits ?? []).forEach(k => {
      if (rankMap[k.representante_id]) {
        rankMap[k.representante_id].kits += k.quantidade ?? 0
        if (k.status === 'cliente_aberto') rankMap[k.representante_id].conversoes++
      }
    })
    const ranking = Object.values(rankMap).sort((a, b) => b.conversoes - a.conversoes || b.visitas - a.visitas)

    // Meta da equipe
    const totalMetaVisitas = (metas ?? []).reduce((s, m) => s + (m.meta_visitas ?? 0), 0)
    const metaEquipePct    = totalMetaVisitas > 0 ? Math.min((totalVisitas / totalMetaVisitas) * 100, 100).toFixed(0) : null

    setDados({
      totalVisitas, kmTotal, totalKits, kitsConvertidos, taxaConversao,
      cidadesSet, tempoMedio, porTipo, ranking, metaEquipePct,
      visitasSemana: visitasSem?.length ?? 0,
      repsAtivos: repsAtivos?.length ?? 0,
      prospects: prospects ?? [],
      prospectConc: prospectConc ?? [],
      reclamacoes: porTipo['reclamacao'] ?? 0,
      treinamentos: porTipo['treinamento'] ?? 0,
      visitas: visitas ?? [],
    })
    setLoading(false)
  }, [])

  async function aplicarFiltros() {
    await carregar(filtros)
  }

  function limparFiltros() {
    const f = {
      periodo_inicio: format(startOfMonth(hoje), 'yyyy-MM-dd'),
      periodo_fim:    format(endOfMonth(hoje),   'yyyy-MM-dd'),
      representante_id: '', cidade: '', estado: '', regiao: '',
    }
    setFiltros(f)
    carregar(f)
  }

  const mesNome = format(hoje, 'MMMM yyyy', { locale: ptBR })

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* ── Cabeçalho ── */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <p className="text-xs text-mm-gold-dk font-semibold tracking-widest uppercase mb-1">Painel Executivo</p>
          <h1 className="text-2xl font-semibold text-mm-text">👔 Diretoria</h1>
          <p className="text-sm text-mm-text/50 mt-0.5">{mesNome.charAt(0).toUpperCase() + mesNome.slice(1)}</p>
        </div>
      </div>

      {/* ── Filtros ── */}
      <div className="mm-card mb-6">
        <p className="mm-section-title mb-3">🔍 Filtros</p>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <div>
            <label className="mm-label">Período início</label>
            <input type="date" className="mm-input text-sm" value={filtros.periodo_inicio}
              onChange={e => setFiltros(f => ({ ...f, periodo_inicio: e.target.value }))} />
          </div>
          <div>
            <label className="mm-label">Período fim</label>
            <input type="date" className="mm-input text-sm" value={filtros.periodo_fim}
              onChange={e => setFiltros(f => ({ ...f, periodo_fim: e.target.value }))} />
          </div>
          <div>
            <label className="mm-label">Representante</label>
            <select className="mm-input text-sm" value={filtros.representante_id}
              onChange={e => setFiltros(f => ({ ...f, representante_id: e.target.value }))}>
              <option value="">Todos</option>
              {representantes.map(r => <option key={r.id} value={r.id}>{r.nome}</option>)}
            </select>
          </div>
          <div>
            <label className="mm-label">Cidade</label>
            <input className="mm-input text-sm" placeholder="Qualquer cidade" value={filtros.cidade}
              onChange={e => setFiltros(f => ({ ...f, cidade: e.target.value }))} />
          </div>
          <div>
            <label className="mm-label">Estado (UF)</label>
            <input className="mm-input text-sm" maxLength={2} placeholder="SP" value={filtros.estado}
              onChange={e => setFiltros(f => ({ ...f, estado: e.target.value.toUpperCase() }))} />
          </div>
          <div className="flex flex-col justify-end gap-2">
            <button onClick={aplicarFiltros} className="mm-btn-primary text-sm py-2">
              Aplicar
            </button>
            <button onClick={limparFiltros} className="mm-btn-secondary text-sm py-1.5 text-xs">
              Limpar
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-mm-text/40">
          <p className="text-3xl mb-3">⏳</p>
          <p>Carregando dados...</p>
        </div>
      ) : dados && (
        <>
          {/* ── KPIs principais ── */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            {[
              { label: 'Total Visitas',     value: dados.totalVisitas,           icon: '📍', sub: 'no período' },
              { label: 'Kits Enviados',     value: dados.totalKits,              icon: '📦', sub: 'no período' },
              { label: 'Conversões',        value: dados.kitsConvertidos,        icon: '✅', sub: 'clientes fechados' },
              { label: 'Taxa de Conversão', value: `${dados.taxaConversao}%`,    icon: '📈', sub: 'kits convertidos' },
            ].map(k => (
              <div key={k.label} className="bg-white border border-mm-border rounded-xl p-5 border-t-4 border-t-mm-gold">
                <div className="flex items-start justify-between mb-2">
                  <p className="text-xs text-mm-text/50 font-medium">{k.label}</p>
                  <span className="text-xl">{k.icon}</span>
                </div>
                <p className="text-3xl font-semibold text-mm-gold-dk">{k.value}</p>
                <p className="text-xs text-mm-text/40 mt-1">{k.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {[
              { label: 'KM Percorridos',    value: `${dados.kmTotal.toFixed(0)} km`, icon: '🚗' },
              { label: 'Cidades Visitadas', value: dados.cidadesSet.size,            icon: '🗺️' },
              { label: 'Visitas na Semana', value: dados.visitasSemana,              icon: '📅' },
              { label: 'Reclamações',       value: dados.reclamacoes,               icon: '🔴' },
            ].map(k => (
              <div key={k.label} className="bg-mm-bg1 border border-mm-border rounded-xl p-4">
                <p className="text-xs text-mm-text/50 mb-1">{k.icon} {k.label}</p>
                <p className="text-2xl font-semibold text-mm-text">{k.value}</p>
              </div>
            ))}
          </div>

          <div className="grid md:grid-cols-3 gap-4 mb-4">

            {/* ── Ranking Comercial ── */}
            <div className="mm-card">
              <p className="mm-section-title">🏆 Ranking Comercial</p>
              <div className="space-y-2 mt-2">
                {dados.ranking.length === 0 ? (
                  <p className="text-sm text-mm-text/40 py-4 text-center">Sem dados ainda</p>
                ) : dados.ranking.slice(0, 5).map((r: any, i: number) => (
                  <div key={i} className={`flex items-center gap-3 p-2.5 rounded-lg ${i === 0 ? 'bg-mm-gold-lt border border-mm-gold/30' : ''}`}>
                    <span className="text-lg w-6 text-center">{['🥇', '🥈', '🥉'][i] ?? `${i + 1}º`}</span>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm text-mm-text truncate">{r.nome}</p>
                      <p className="text-xs text-mm-text/50">{r.visitas} visitas · {r.kits} kits</p>
                    </div>
                    <span className="text-sm font-semibold text-green-700 shrink-0">{r.conversoes} conv.</span>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Visitas por Tipo ── */}
            <div className="mm-card">
              <p className="mm-section-title">📊 Visitas por Tipo</p>
              <div className="space-y-3 mt-2">
                {(Object.keys(TipoVisitaLabels) as TipoVisita[]).map(tipo => {
                  const qtd = dados.porTipo[tipo] ?? 0
                  return (
                    <div key={tipo}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-mm-text/70">{TipoVisitaLabels[tipo]}</span>
                        <span className="font-semibold text-mm-text">{qtd}</span>
                      </div>
                      <div className="h-1.5 bg-mm-bg1 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${tiposCores[tipo]}`}
                          style={{ width: dados.totalVisitas > 0 ? `${(qtd / dados.totalVisitas) * 100}%` : '0%' }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* ── Cobertura Regional ── */}
            <div className="mm-card">
              <p className="mm-section-title">🗺️ Cobertura Regional</p>
              <div className="space-y-2 mt-2">
                {Array.from(dados.cidadesSet).length === 0 ? (
                  <p className="text-sm text-mm-text/40 py-4 text-center">Sem dados</p>
                ) : Array.from(dados.cidadesSet).slice(0, 7).map((cidade: any) => {
                  const qtd = dados.visitas.filter((v: any) => v.cidade === cidade).length
                  return (
                    <div key={cidade} className="flex items-center gap-2">
                      <span className="text-xs text-mm-text/60 flex-1 truncate">{cidade}</span>
                      <span className="text-xs font-semibold text-mm-gold-dk w-5 text-right">{qtd}</span>
                      <div className="w-20 h-1.5 bg-mm-bg1 rounded-full overflow-hidden">
                        <div className="h-full bg-mm-gold rounded-full"
                          style={{ width: dados.totalVisitas > 0 ? `${(qtd / dados.totalVisitas) * 100}%` : '0%' }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* ── Linha resumo prospects / treinamentos / clientes ── */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {[
              { label: 'Prospects Pendentes',       value: dados.prospects.filter((p: any) => p.status === 'pendente').length,   icon: '🔵' },
              { label: 'Prospects Convertidos',     value: dados.prospects.filter((p: any) => p.status === 'convertido').length, icon: '✅' },
              { label: 'Prospect Concorrente',      value: dados.prospectConc.length,                                            icon: '🟣' },
              { label: 'Treinamentos',              value: dados.treinamentos,                                                   icon: '⭐' },
            ].map(k => (
              <div key={k.label} className="bg-mm-bg1 border border-mm-border rounded-xl p-4">
                <p className="text-xs text-mm-text/50 mb-1">{k.icon} {k.label}</p>
                <p className="text-2xl font-semibold text-mm-text">{k.value}</p>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="text-center mt-8 pt-6 border-t border-mm-border">
        <p className="text-xs text-mm-text/30">
          ── Mamma Mia Salgados · Inteligência Operacional ──<br />
          Dados atualizados em tempo real · Mamma Rota Inteligente
        </p>
      </div>
    </div>
  )
}
