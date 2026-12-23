'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function DashboardAmostrasPage() {
  const [amostras, setAmostras] = useState<any[]>([])
  const [todosReps, setTodosReps] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => { carregar() }, [])

  async function carregar() {
    setLoading(true)
    const { data } = await supabase
      .from('amostras')
      .select('*, perfis(nome)')
      .order('criado_em', { ascending: false })
    setAmostras(data ?? [])
    const { data: reps } = await supabase
      .from('perfis').select('id, nome').eq('perfil', 'representante').eq('ativo', true)
    setTodosReps(reps ?? [])
    setLoading(false)
  }

  // Métricas gerais
  const total = amostras.length
  const clientesAbertos = amostras.filter(a => a.status === 'cliente_aberto').length
  const pendentes = amostras.filter(a => a.status === 'pendente').length
  const semRetorno = amostras.filter(a => a.status === 'sem_retorno').length
  const totalKits = amostras.reduce((s, a) => s + (a.quantidade ?? 0), 0)
  const kitsConvertidos = amostras
    .filter(a => a.status === 'cliente_aberto')
    .reduce((s, a) => s + (a.quantidade ?? 0), 0)
  // Taxa de conversão calculada por unidade de kit amostra (não por requisição)
  const taxaConversao = totalKits > 0 ? ((kitsConvertidos / totalKits) * 100).toFixed(1) : '0'

  // Por kit
  const porKit = ['assado','varejo','ambos'].map(kit => ({
    kit,
    label: kit === 'assado' ? '🥐 Assado' : kit === 'varejo' ? '🛒 Varejo' : '🎁 Ambos',
    total: amostras.filter(a => a.kit === kit).length,
    abertos: amostras.filter(a => a.kit === kit && a.status === 'cliente_aberto').length,
  }))

  // Por representante
  const porRep: Record<string, any> = {}
  amostras.forEach(a => {
    const nome = a.perfis?.nome ?? 'Desconhecido'
    if (!porRep[nome]) porRep[nome] = { nome, total: 0, kits: 0, abertos: 0, pendentes: 0, semRetorno: 0 }
    porRep[nome].total++
    porRep[nome].kits += a.quantidade ?? 0
    if (a.status === 'cliente_aberto') porRep[nome].abertos++
    if (a.status === 'pendente') porRep[nome].pendentes += a.quantidade ?? 0
    if (a.status === 'sem_retorno') porRep[nome].semRetorno++
  })
  const reps = Object.values(porRep).sort((a: any, b: any) => b.total - a.total)

  // Representantes ativos que ainda não requisitaram nenhuma amostra
  const semRequisicao = todosReps.filter(r => !porRep[r.nome])

  // Amostras pendentes há mais tempo
  const pendentesLista = amostras
    .filter(a => a.status === 'pendente')
    .slice(0, 5)

  if (loading) return <div className="p-6 text-center text-mm-text/40">Carregando...</div>

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-mm-text">📊 Dashboard de Amostras</h1>
        <p className="text-sm text-mm-text/50">Visão geral das amostras comerciais</p>
      </div>

      {/* Cards principais */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {[
          { label: 'Total de Requisições', value: total, color: 'text-mm-gold-dk' },
          { label: 'Kits Entregues', value: totalKits, color: 'text-mm-gold-dk' },
          { label: 'Clientes Abertos', value: clientesAbertos, color: 'text-green-700' },
          { label: 'Pendentes', value: pendentes, color: 'text-yellow-700' },
          { label: 'Sem Retorno', value: semRetorno, color: 'text-red-700' },
          { label: 'Taxa de Conversão', value: `${taxaConversao}%`, color: 'text-green-700' },
        ].map(c => (
          <div key={c.label} className="bg-mm-bg1 rounded-lg p-4 border border-mm-border">
            <p className="text-xs text-mm-text/50 mb-1">{c.label}</p>
            <p className={`text-2xl font-semibold ${c.color}`}>{c.value}</p>
          </div>
        ))}
      </div>

      {/* Por kit */}
      <div className="mm-card">
        <p className="mm-section-title mb-4">Por Tipo de Kit</p>
        <div className="grid grid-cols-3 gap-3">
          {porKit.map(k => (
            <div key={k.kit} className="bg-mm-bg1 rounded-lg p-4 border border-mm-border text-center">
              <p className="text-sm font-medium text-mm-text mb-2">{k.label}</p>
              <p className="text-2xl font-semibold text-mm-gold-dk">{k.total}</p>
              <p className="text-xs text-green-700 mt-1">{k.abertos} convertidos</p>
              <div className="mt-2 bg-mm-border rounded-full h-1.5">
                <div
                  className="bg-green-500 h-1.5 rounded-full transition-all"
                  style={{ width: k.total > 0 ? `${(k.abertos/k.total)*100}%` : '0%' }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Representantes sem nenhuma requisição */}
      {semRequisicao.length > 0 && (
        <div className="mm-card border-2 border-red-300 bg-red-50">
          <p className="mm-section-title mb-3 text-red-800">🚨 Sem Nenhuma Requisição de Amostra</p>
          <div className="flex flex-wrap gap-2">
            {semRequisicao.map(r => (
              <span key={r.id} className="text-sm px-3 py-1.5 rounded-lg bg-white border border-red-300 text-red-800 font-medium">
                {r.nome}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Por representante */}
      <div className="mm-card">
        <p className="mm-section-title mb-4">Por Representante</p>
        {reps.length === 0 ? (
          <p className="text-mm-text/40 text-sm text-center py-4">Nenhum dado ainda.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-mm-border">
                {['Representante','Total','Kits','Abertos','Pendentes (kits p/ justificar)','Sem Retorno','Conversão'].map(h => (
                  <th key={h} className="text-left py-2 px-3 text-xs font-semibold text-mm-text/50 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reps.map((r: any) => (
                <tr key={r.nome} className="border-b border-mm-border/50 hover:bg-mm-bg1">
                  <td className="py-3 px-3 font-medium">{r.nome}</td>
                  <td className="py-3 px-3 text-mm-gold-dk font-semibold">{r.total}</td>
                  <td className="py-3 px-3 text-mm-text/80">{r.kits}</td>
                  <td className="py-3 px-3 text-green-700">{r.abertos}</td>
                  <td className="py-3 px-3 text-yellow-700">{r.pendentes}</td>
                  <td className="py-3 px-3 text-red-700">{r.semRetorno}</td>
                  <td className="py-3 px-3">
                    <span className="text-green-700 font-medium">
                      {r.total > 0 ? `${((r.abertos/r.total)*100).toFixed(0)}%` : '0%'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Amostras pendentes */}
      {pendentesLista.length > 0 && (
        <div className="mm-card">
          <div className="flex items-center justify-between mb-4">
            <p className="mm-section-title">⏳ Amostras Aguardando Retorno</p>
            <Link
              href="/amostras"
              className="text-xs px-3 py-1.5 rounded-lg border border-mm-border text-mm-text hover:bg-mm-bg1 transition-colors"
            >
              📋 Justificar Requisições
            </Link>
          </div>
          <div className="space-y-2">
            {pendentesLista.map(a => (
              <div key={a.id} className="flex items-center justify-between p-3 bg-mm-bg1 rounded-lg border border-mm-border">
                <div>
                  <p className="text-sm font-medium text-mm-text">{a.cliente}</p>
                  <p className="text-xs text-mm-text/50">{a.cidade_uf} · {a.perfis?.nome} · {new Date(a.data + 'T00:00:00').toLocaleDateString('pt-BR')}</p>
                </div>
                <span className="text-xs text-mm-text/40">Aguardando justificativa</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
