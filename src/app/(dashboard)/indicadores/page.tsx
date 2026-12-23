import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import PageWrapper from '@/components/layout/PageWrapper'
import StatCard from '@/components/ui/StatCard'
import { format, startOfMonth, endOfMonth } from 'date-fns'
import { TipoVisita, TipoVisitaLabels } from '@/types'

export default async function IndicadoresPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: perfil } = await supabase
    .from('perfis').select('perfil').eq('id', user.id).single()
  const isGerente = ['gerente', 'admin', 'diretoria'].includes(perfil?.perfil ?? '')

  const hoje = new Date()
  const inicio = format(startOfMonth(hoje), 'yyyy-MM-dd')
  const fim    = format(endOfMonth(hoje),   'yyyy-MM-dd')

  // ── Visitas ──────────────────────────────────────────────────
  let qVisitas = supabase
    .from('visitas').select('*').gte('data', inicio).lte('data', fim)
  if (!isGerente) qVisitas = qVisitas.eq('representante_id', user.id)
  const { data: visitas } = await qVisitas

  // ── Rotas ────────────────────────────────────────────────────
  let qRotas = supabase
    .from('rotas').select('distancia_total_km, tempo_estimado_min')
    .gte('data', inicio).lte('data', fim)
  if (!isGerente) qRotas = qRotas.eq('representante_id', user.id)
  const { data: rotas } = await qRotas

  // ── Amostras/Kits (fonte real: tabela `amostras`, usada em /amostras) ──
  let qKits = supabase
    .from('amostras').select('status, quantidade').gte('data', inicio).lte('data', fim)
  if (!isGerente) qKits = qKits.eq('representante_id', user.id)
  const { data: kits } = await qKits

  // ── Cálculos gerais ──────────────────────────────────────────
  const totalVisitas   = visitas?.length ?? 0
  const kmTotal        = rotas?.reduce((s, r) => s + (r.distancia_total_km ?? 0), 0) ?? 0
  const tempoMedio     = totalVisitas > 0
    ? Math.round((visitas?.reduce((s, v) => s + (v.tempo_permanencia_min ?? 0), 0) ?? 0) / totalVisitas)
    : 0

  // ── Taxa de Conversão por Kit/Amostra ─────────────────────────
  const totalKits      = kits?.reduce((s, k) => s + (k.quantidade ?? 0), 0) ?? 0
  const kitsConvertidos = kits?.filter(k => k.status === 'cliente_aberto').reduce((s, k) => s + (k.quantidade ?? 0), 0) ?? 0
  const taxaConversao  = totalKits > 0
    ? ((kitsConvertidos / totalKits) * 100).toFixed(1)
    : '0.0'

  // ── Visitas por tipo ─────────────────────────────────────────
  const porTipo: Record<string, number> = {}
  visitas?.forEach(v => {
    if (v.tipo_visita) porTipo[v.tipo_visita] = (porTipo[v.tipo_visita] ?? 0) + 1
  })

  const prospects     = porTipo['prospect']             ?? 0
  const concorrentes  = porTipo['prospect_concorrente'] ?? 0
  const clienteAtivo  = porTipo['cliente_ativo_mix']    ?? 0
  const clienteInativo = porTipo['cliente_inativo']     ?? 0
  const reclamacoes   = porTipo['reclamacao']           ?? 0
  const treinamentos  = porTipo['treinamento']          ?? 0

  // ── Top cidades ──────────────────────────────────────────────
  const porCidade: Record<string, number> = {}
  visitas?.forEach(v => { porCidade[v.cidade] = (porCidade[v.cidade] ?? 0) + 1 })
  const topCidades = Object.entries(porCidade).sort((a, b) => b[1] - a[1]).slice(0, 5)

  const tiposCores: Record<TipoVisita, string> = {
    prospect:             'bg-blue-400',
    prospect_concorrente: 'bg-purple-400',
    cliente_ativo_mix:    'bg-green-400',
    cliente_inativo:      'bg-amber-400',
    reclamacao:           'bg-red-400',
    treinamento:          'bg-mm-gold',
  }

  return (
    <PageWrapper titulo="📊 Indicadores" subtitulo={`Mês atual — ${format(hoje, 'MMMM yyyy')}`}>

      {/* ── Cards principais ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-8">
        <StatCard label="Total Visitas"      value={totalVisitas}               icon="📍" accent />
        <StatCard label="Kits Enviados"      value={totalKits}                  icon="📦" />
        <StatCard label="Kits Convertidos"   value={kitsConvertidos}            icon="✅" />
        <StatCard label="Taxa de Conversão"  value={`${taxaConversao}%`}        icon="📈" />
        <StatCard label="KM Percorridos"     value={`${kmTotal.toFixed(0)} km`} icon="🚗" />
        <StatCard label="Tempo Médio"        value={`${tempoMedio} min`}        icon="⏱️" />
      </div>

      {/* ── Taxa de Conversão — detalhe ── */}
      <div className="mm-card mb-4">
        <p className="mm-section-title">📦 Taxa de Conversão — Kit Comercial</p>
        <div className="grid grid-cols-3 gap-6 py-4">
          <div className="text-center">
            <p className="text-3xl font-semibold text-mm-gold-dk">{totalKits}</p>
            <p className="text-xs text-mm-text/50 mt-1">Kits Enviados</p>
          </div>
          <div className="text-center border-x border-mm-border">
            <p className="text-3xl font-semibold text-green-600">{kitsConvertidos}</p>
            <p className="text-xs text-mm-text/50 mt-1">Clientes Convertidos</p>
          </div>
          <div className="text-center">
            <p className="text-3xl font-semibold text-mm-gold">{taxaConversao}%</p>
            <p className="text-xs text-mm-text/50 mt-1">Taxa de Conversão</p>
          </div>
        </div>
        {/* Barra de progresso */}
        <div className="mt-2">
          <div className="h-3 bg-mm-bg1 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full bg-mm-gold transition-all"
              style={{ width: `${Math.min(parseFloat(taxaConversao), 100)}%` }}
            />
          </div>
          <p className="text-xs text-mm-text/40 mt-1 text-right">
            {totalKits - kitsConvertidos} kits ainda sem conversão
          </p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">

        {/* ── Visitas por tipo ── */}
        <div className="mm-card">
          <p className="mm-section-title">Visitas por Tipo</p>
          <div className="space-y-3">
            {(Object.keys(TipoVisitaLabels) as TipoVisita[]).map(tipo => {
              const qtd = porTipo[tipo] ?? 0
              return (
                <div key={tipo}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-mm-text/70">{TipoVisitaLabels[tipo]}</span>
                    <span className="font-semibold text-mm-text">{qtd}</span>
                  </div>
                  <div className="h-2 bg-mm-bg1 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${tiposCores[tipo]} transition-all`}
                      style={{ width: totalVisitas > 0 ? `${(qtd / totalVisitas) * 100}%` : '0%' }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* ── Top Cidades ── */}
        <div className="mm-card">
          <p className="mm-section-title">Top Cidades Visitadas</p>
          {topCidades.length === 0 ? (
            <p className="text-sm text-mm-text/40 py-4 text-center">Sem dados ainda</p>
          ) : (
            <div className="space-y-3">
              {topCidades.map(([cidade, qtd]) => (
                <div key={cidade}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-mm-text/70">{cidade}</span>
                    <span className="font-semibold text-mm-text">{qtd}</span>
                  </div>
                  <div className="h-2 bg-mm-bg1 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-mm-gold transition-all"
                      style={{ width: totalVisitas > 0 ? `${(qtd / totalVisitas) * 100}%` : '0%' }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Resumo por categoria ── */}
        <div className="mm-card">
          <p className="mm-section-title">Resumo Comercial</p>
          <div className="space-y-3 py-1">
            {[
              { label: 'Prospects em aberto',       value: prospects,      icon: '🔵' },
              { label: 'Prospect Concorrente',       value: concorrentes,   icon: '🟣' },
              { label: 'Cliente Ativo + Mix',        value: clienteAtivo,   icon: '🟢' },
              { label: 'Cliente Inativo visitado',   value: clienteInativo, icon: '🟡' },
              { label: 'Reclamações',                value: reclamacoes,    icon: '🔴' },
              { label: 'Treinamentos',               value: treinamentos,   icon: '⭐' },
            ].map(item => (
              <div key={item.label} className="flex items-center justify-between">
                <span className="text-sm text-mm-text/70">{item.icon} {item.label}</span>
                <span className="text-sm font-semibold text-mm-text">{item.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Eficiência de Rotas ── */}
        <div className="mm-card">
          <p className="mm-section-title">Eficiência de Rotas</p>
          <div className="space-y-4 py-2">
            {[
              { label: 'Total KM percorridos',  value: `${kmTotal.toFixed(1)} km` },
              { label: 'Rotas realizadas',       value: rotas?.length ?? 0 },
              { label: 'Média KM/rota',          value: rotas?.length ? `${(kmTotal / rotas.length).toFixed(1)} km` : '—' },
              { label: 'Visitas/rota',           value: rotas?.length ? (totalVisitas / rotas.length).toFixed(1) : '—' },
              { label: 'Tempo médio por visita', value: `${tempoMedio} min` },
            ].map(item => (
              <div key={item.label} className="flex justify-between">
                <span className="text-sm text-mm-text/60">{item.label}</span>
                <span className="text-sm font-semibold">{item.value}</span>
              </div>
            ))}
          </div>
        </div>

      </div>
    </PageWrapper>
  )
}
