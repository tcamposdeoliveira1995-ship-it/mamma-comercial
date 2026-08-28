import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import PageWrapper from '@/components/layout/PageWrapper'
import StatCard from '@/components/ui/StatCard'
import { format, startOfMonth, endOfMonth } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { TipoVisita, TipoVisitaLabels } from '@/types'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: perfil } = await supabase
    .from('perfis').select('nome, perfil').eq('id', user.id).single()

  const isGerente = ['gerente', 'admin', 'diretoria'].includes(perfil?.perfil ?? '')
  const hoje = new Date()
  const iniciomes = format(startOfMonth(hoje), 'yyyy-MM-dd')
  const fimmes    = format(endOfMonth(hoje),   'yyyy-MM-dd')
  const hojeStr   = format(hoje, 'yyyy-MM-dd')

  // Visitas do mês
  let qVisitas = supabase
    .from('visitas').select('id, tipo_visita, representante_id, tempo_permanencia_min, data')
    .gte('data', iniciomes).lte('data', fimmes)
  if (!isGerente) qVisitas = qVisitas.eq('representante_id', user.id)
  const { data: visitas } = await qVisitas

  // Rotas do mês
  let qRotas = supabase
    .from('rotas').select('id, distancia_total_km, status, representante_id')
    .gte('data', iniciomes).lte('data', fimmes)
  if (!isGerente) qRotas = qRotas.eq('representante_id', user.id)
  const { data: rotas } = await qRotas

  // Visitas hoje
  let qHoje = supabase.from('visitas').select('id').eq('data', hojeStr)
  if (!isGerente) qHoje = qHoje.eq('representante_id', user.id)
  const { data: visitasHoje } = await qHoje

  // Amostras/kits do mês (fonte real: tabela `amostras`, usada em /amostras)
  let qKits = supabase
    .from('amostras').select('status, quantidade')
    .gte('data', iniciomes).lte('data', fimmes)
  if (!isGerente) qKits = qKits.eq('representante_id', user.id)
  const { data: kits } = await qKits

  // Lembretes pendentes (hoje e atrasados)
  let qLembretes = supabase
    .from('crm_lembretes').select('id, cliente_nome, data_retorno, status')
    .eq('status', 'pendente').lte('data_retorno', hojeStr)
    .order('data_retorno', { ascending: true }).limit(5)
  if (!isGerente) qLembretes = qLembretes.eq('representante_id', user.id)
  const { data: lembretes } = await qLembretes

  // Prospects pendentes
  let qProspects = supabase
    .from('prospects').select('id').eq('status', 'pendente')
  if (!isGerente) qProspects = qProspects.eq('representante_id', user.id)
  const { data: prospectsPendentes } = await qProspects

  // Cálculos
  const totalVisitas   = visitas?.length ?? 0
  const totalRotas     = rotas?.length ?? 0
  const kmTotal        = rotas?.reduce((s, r) => s + (r.distancia_total_km ?? 0), 0) ?? 0
  const totalKits      = kits?.reduce((s, k) => s + (k.quantidade ?? 0), 0) ?? 0
  const kitsConvertidos = kits?.filter(k => k.status === 'cliente_aberto').reduce((s, k) => s + (k.quantidade ?? 0), 0) ?? 0
  const taxaConversao  = totalKits > 0 ? ((kitsConvertidos / totalKits) * 100).toFixed(1) : '0.0'
  const tempoMedio     = totalVisitas > 0
    ? Math.round((visitas?.reduce((s, v) => s + (v.tempo_permanencia_min ?? 0), 0) ?? 0) / totalVisitas)
    : 0

  const mesNome = format(hoje, 'MMMM yyyy', { locale: ptBR })

  const porTipo: Record<string, number> = {}
  visitas?.forEach(v => {
    if (v.tipo_visita) porTipo[v.tipo_visita] = (porTipo[v.tipo_visita] ?? 0) + 1
  })

  const tiposCores: Record<TipoVisita, string> = {
    prospect:             'bg-blue-400',
    prospect_concorrente: 'bg-purple-400',
    cliente_ativo_mix:    'bg-green-400',
    cliente_inativo:      'bg-amber-400',
    reclamacao:           'bg-red-400',
    treinamento:          'bg-mm-gold',
  }

  return (
    <PageWrapper
      titulo={`Olá, ${perfil?.nome?.split(' ')[0] ?? 'usuário'} 👋`}
      subtitulo={`Dashboard — ${mesNome.charAt(0).toUpperCase() + mesNome.slice(1)}`}
    >
      {/* ── Cards KPI ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        <StatCard label="Visitas Hoje"      value={visitasHoje?.length ?? 0}    icon="📍" accent />
        <StatCard label="Visitas no Mês"    value={totalVisitas}                 icon="🕒" />
        <StatCard label="Kits Enviados"     value={totalKits}                    icon="📦" />
        <StatCard label="Taxa Conversão"    value={`${taxaConversao}%`}          icon="📈" />
        <StatCard label="KM Percorridos"    value={`${kmTotal.toFixed(0)} km`}   icon="🚗" />
        <StatCard label="Rotas Criadas"     value={totalRotas}                   icon="🗺️" />
      </div>

      {/* ── Alertas CRM ── */}
      {((lembretes?.length ?? 0) > 0 || (prospectsPendentes?.length ?? 0) > 0) && (
        <div className="grid md:grid-cols-2 gap-4 mb-6">

          {/* Lembretes do dia / atrasados */}
          {(lembretes?.length ?? 0) > 0 && (
            <div className="mm-card border-l-4 border-amber-400">
              <div className="flex items-center justify-between mb-3">
                <p className="mm-section-title">🔔 Retornos Pendentes</p>
                <a href="/crm" className="text-xs text-mm-gold hover:underline">Ver todos →</a>
              </div>
              <div className="space-y-2">
                {lembretes?.map(l => (
                  <div key={l.id} className="flex items-center justify-between py-1.5 border-b border-mm-border/40 last:border-0">
                    <div>
                      <p className="text-sm font-medium text-mm-text">{l.cliente_nome}</p>
                      <p className={`text-xs ${l.data_retorno < hojeStr ? 'text-red-500' : 'text-amber-600'}`}>
                        {l.data_retorno < hojeStr ? '🔴 Atrasado — ' : '🟡 Hoje — '}
                        {new Date(l.data_retorno + 'T00:00:00').toLocaleDateString('pt-BR')}
                      </p>
                    </div>
                    <a
                      href="/crm"
                      className="text-xs px-2 py-1 rounded bg-amber-100 text-amber-700 hover:bg-amber-200 transition-colors"
                    >
                      Ver →
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Prospects pendentes */}
          {(prospectsPendentes?.length ?? 0) > 0 && (
            <div className="mm-card border-l-4 border-blue-400">
              <div className="flex items-center justify-between mb-3">
                <p className="mm-section-title">🔵 Prospects em Aberto</p>
                <a href="/visitas" className="text-xs text-mm-gold hover:underline">Ver visitas →</a>
              </div>
              <div className="flex items-center gap-4 py-4">
                <p className="text-4xl font-semibold text-blue-600">{prospectsPendentes?.length}</p>
                <div>
                  <p className="text-sm text-mm-text/70">prospects aguardando</p>
                  <p className="text-xs text-mm-text/40">conversão ou registro de perda</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4 mb-6">
        {/* Visitas por tipo */}
        <div className="mm-card">
          <p className="mm-section-title">Visitas por Tipo — Mês Atual</p>
          {totalVisitas === 0 ? (
            <p className="text-sm text-mm-text/40 py-4 text-center">Nenhuma visita registrada ainda.</p>
          ) : (
            <div className="space-y-3">
              {(Object.keys(TipoVisitaLabels) as TipoVisita[]).map(tipo => {
                const qtd = porTipo[tipo] ?? 0
                if (qtd === 0) return null
                return (
                  <div key={tipo}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-mm-text/70">{TipoVisitaLabels[tipo]}</span>
                      <span className="font-semibold text-mm-text">{qtd}</span>
                    </div>
                    <div className="h-2 bg-mm-bg1 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${tiposCores[tipo]} transition-all`}
                        style={{ width: `${(qtd / totalVisitas) * 100}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Rotas por status */}
        <div className="mm-card">
          <p className="mm-section-title">Status das Rotas</p>
          <div className="space-y-3">
            {[
              { label: 'Criadas',      v: rotas?.filter(r => r.status === 'criada').length ?? 0,       cor: 'bg-gray-400' },
              { label: 'Em Andamento', v: rotas?.filter(r => r.status === 'em_andamento').length ?? 0,  cor: 'bg-blue-400' },
              { label: 'Concluídas',   v: rotas?.filter(r => r.status === 'concluida').length ?? 0,     cor: 'bg-green-400' },
              { label: 'Canceladas',   v: rotas?.filter(r => r.status === 'cancelada').length ?? 0,     cor: 'bg-red-400' },
            ].map(item => (
              <div key={item.label} className="flex items-center gap-3">
                <span className={`w-2.5 h-2.5 rounded-full ${item.cor} shrink-0`} />
                <span className="text-sm text-mm-text/70 flex-1">{item.label}</span>
                <span className="text-sm font-semibold text-mm-text">{item.v}</span>
              </div>
            ))}
            <div className="pt-2 border-t border-mm-border">
              <div className="flex items-center gap-3">
                <span className="text-sm text-mm-text/70 flex-1">Tempo médio/visita</span>
                <span className="text-sm font-semibold text-mm-text">{tempoMedio} min</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Ações rápidas */}
      <div className="mm-card">
        <p className="mm-section-title">Ações Rápidas</p>
        <div className="flex flex-wrap gap-3">
          <a href="/rotas/nova"           className="mm-btn-primary text-sm">🚀 Nova Rota</a>
          <a href="/visitas"              className="mm-btn-secondary text-sm">📍 Registrar Visita</a>
          <a href="/crm"                  className="mm-btn-secondary text-sm">🔔 CRM Lembretes</a>
          <a href="/prospect-concorrente" className="mm-btn-secondary text-sm">🟣 Prospect Concorrente</a>
          <a href="/indicadores"          className="mm-btn-secondary text-sm">📊 Indicadores</a>
        </div>
      </div>
    </PageWrapper>
  )
}
