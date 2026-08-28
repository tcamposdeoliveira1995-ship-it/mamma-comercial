'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { statusMeta } from '@/types'

const MESES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']

function BarraMeta({ label, realizado, meta }: { label: string; realizado: number; meta: number }) {
  const pct = meta > 0 ? Math.min((realizado / meta) * 100, 100) : 0
  const status = statusMeta(pct)
  const cor = status === 'success' ? 'bg-green-500' : status === 'warning' ? 'bg-amber-400' : 'bg-red-500'
  const icone = status === 'success' ? '🟢' : status === 'warning' ? '🟡' : '🔴'
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-mm-text/70">{icone} {label}</span>
        <span className="font-semibold text-mm-text">{realizado}/{meta} · {pct.toFixed(1)}%</span>
      </div>
      <div className="h-2.5 bg-mm-bg1 rounded-full overflow-hidden border border-mm-border">
        <div className={`h-full rounded-full transition-all ${cor}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

const formInicial = {
  representante_id: '',
  mes: new Date().getMonth() + 1,
  ano: new Date().getFullYear(),
  meta_visitas: 0,
  meta_clientes: 0,
  meta_conversoes: 0,
  meta_kits: 0,
}

export default function MetasPage() {
  const [metas, setMetas] = useState<any[]>([])
  const [representantes, setRepresentantes] = useState<any[]>([])
  const [realizados, setRealizados] = useState<Record<string, any>>({})
  const [perfil, setPerfil] = useState<string>('representante')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(formInicial)
  const [salvando, setSalvando] = useState(false)
  const supabase = createClient()

  useEffect(() => { init() }, [])

  async function init() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: p } = await supabase.from('perfis').select('perfil').eq('id', user.id).single()
    setPerfil(p?.perfil ?? 'representante')

    if (['gerente', 'admin', 'diretoria'].includes(p?.perfil ?? '')) {
      const { data: reps } = await supabase
        .from('perfis').select('id, nome').eq('ativo', true).eq('perfil', 'representante')
      setRepresentantes(reps ?? [])
    }
    await carregarMetas()
  }

  async function carregarMetas() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const mes = new Date().getMonth() + 1
    const ano = new Date().getFullYear()
    const inicioMes = `${ano}-${String(mes).padStart(2, '0')}-01`
    const fimMes   = `${ano}-${String(mes).padStart(2, '0')}-31`

    // Busca metas da tabela real "metas"
    const { data: metasData } = await supabase
      .from('metas')
      .select('*, perfis(nome)')
      .eq('mes', mes)
      .eq('ano', ano)
    setMetas(metasData ?? [])

    // Calcular realizados por representante
    const realMap: Record<string, any> = {}
    for (const m of metasData ?? []) {
      const repId = m.usuario_id

      // Visitas do mês
      const { data: vs } = await supabase
        .from('visitas').select('tipo_visita')
        .eq('representante_id', repId)
        .gte('data', inicioMes).lte('data', fimMes)

      // Amostras/kits do mês (fonte real: tabela `amostras`, usada em /amostras)
      const { data: ks } = await supabase
        .from('amostras').select('status, quantidade')
        .eq('representante_id', repId)
        .gte('data', inicioMes).lte('data', fimMes)

      realMap[repId] = {
        visitas:    vs?.length ?? 0,
        clientes:   vs?.filter((v: any) => v.tipo_visita === 'cliente_ativo_mix').length ?? 0,
        convertidos: ks?.filter((k: any) => k.status === 'cliente_aberto').reduce((s: number, k: any) => s + (k.quantidade ?? 0), 0) ?? 0,
        kits:       ks?.reduce((s: number, k: any) => s + (k.quantidade ?? 0), 0) ?? 0,
      }
    }
    setRealizados(realMap)
  }

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault()
    if (!form.representante_id) { alert('Selecione um representante.'); return }
    setSalvando(true)
    await supabase.from('metas').upsert({
      usuario_id:      form.representante_id,
      mes:             form.mes,
      ano:             form.ano,
      meta_visitas:    form.meta_visitas,
      meta_clientes:   form.meta_clientes,
      meta_conversoes: form.meta_conversoes,
      meta_kits:       form.meta_kits,
    }, { onConflict: 'usuario_id,mes,ano' })
    setSalvando(false)
    setShowForm(false)
    setForm(formInicial)
    carregarMetas()
  }

  const isGerente = ['gerente', 'admin'].includes(perfil)

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-mm-text">📈 Metas Comerciais</h1>
          <p className="text-sm text-mm-text/50">{MESES[new Date().getMonth()]} {new Date().getFullYear()}</p>
        </div>
        {isGerente && (
          <button onClick={() => setShowForm(!showForm)} className="mm-btn-primary text-sm">
            {showForm ? 'Cancelar' : '+ Definir Meta'}
          </button>
        )}
      </div>

      {/* ── Formulário (só admin/gerente) ── */}
      {showForm && isGerente && (
        <div className="mm-card mb-6">
          <p className="mm-section-title">Definir Meta Individual</p>
          <form onSubmit={handleSalvar} className="grid grid-cols-2 gap-4">

            <div className="col-span-2">
              <label className="mm-label">Representante *</label>
              <select
                className="mm-input"
                value={form.representante_id}
                onChange={e => setForm(f => ({ ...f, representante_id: e.target.value }))}
                required
              >
                <option value="">Selecione...</option>
                {representantes.map(r => (
                  <option key={r.id} value={r.id}>{r.nome}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mm-label">Mês</label>
              <select
                className="mm-input"
                value={form.mes}
                onChange={e => setForm(f => ({ ...f, mes: +e.target.value }))}
              >
                {MESES.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
              </select>
            </div>

            <div>
              <label className="mm-label">Ano</label>
              <input
                type="number"
                className="mm-input"
                value={form.ano}
                onChange={e => setForm(f => ({ ...f, ano: +e.target.value }))}
              />
            </div>

            <div>
              <label className="mm-label">Meta de Visitas</label>
              <input
                type="number" min={0}
                className="mm-input"
                value={form.meta_visitas}
                onChange={e => setForm(f => ({ ...f, meta_visitas: +e.target.value }))}
              />
            </div>

            <div>
              <label className="mm-label">Meta de Kits Comerciais</label>
              <input
                type="number" min={0}
                className="mm-input"
                value={form.meta_kits}
                onChange={e => setForm(f => ({ ...f, meta_kits: +e.target.value }))}
              />
            </div>

            <div>
              <label className="mm-label">Meta de Clientes Contatados</label>
              <input
                type="number" min={0}
                className="mm-input"
                value={form.meta_clientes}
                onChange={e => setForm(f => ({ ...f, meta_clientes: +e.target.value }))}
              />
            </div>

            <div>
              <label className="mm-label">Meta de Conversões</label>
              <input
                type="number" min={0}
                className="mm-input"
                value={form.meta_conversoes}
                onChange={e => setForm(f => ({ ...f, meta_conversoes: +e.target.value }))}
              />
            </div>

            <div className="col-span-2 pt-2">
              <button type="submit" disabled={salvando} className="mm-btn-primary disabled:opacity-60">
                {salvando ? 'Salvando...' : '💾 Salvar Meta'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Cards de metas ── */}
      {metas.length === 0 ? (
        <div className="mm-card text-center py-12">
          <p className="text-4xl mb-3">📈</p>
          <p className="text-mm-text/60">Nenhuma meta definida para este mês.</p>
          {isGerente && (
            <button onClick={() => setShowForm(true)} className="mm-btn-primary text-sm mt-4">
              + Definir primeira meta
            </button>
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {metas.map(m => {
            const r = realizados[m.usuario_id] ?? { visitas: 0, clientes: 0, convertidos: 0, kits: 0 }
            return (
              <div key={m.id} className="mm-card">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-9 h-9 rounded-full bg-mm-gold-lt flex items-center justify-center text-sm font-semibold text-mm-gold-dk">
                    {m.perfis?.nome?.charAt(0) ?? '?'}
                  </div>
                  <div>
                    <p className="font-medium text-mm-text">{m.perfis?.nome ?? '—'}</p>
                    <p className="text-xs text-mm-text/40">{MESES[m.mes - 1]} {m.ano}</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <BarraMeta label="Visitas"               realizado={r.visitas}     meta={m.meta_visitas} />
                  <BarraMeta label="Kits Comerciais"       realizado={r.kits}        meta={m.meta_kits} />
                  <BarraMeta label="Clientes Contatados"   realizado={r.clientes}    meta={m.meta_clientes} />
                  <BarraMeta label="Conversões"            realizado={r.convertidos} meta={m.meta_conversoes} />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
