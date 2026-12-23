'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { consultarCEP, formatarEndereco } from '@/lib/api/viacep'
import { geocodarEndereco } from '@/lib/api/nominatim'
import { otimizarRota, gerarURLGoogleMaps, ResultadoRota } from '@/lib/api/routing'
import { Destino } from '@/types'

export default function NovaRotaPage() {
  const router = useRouter()
  const [origem, setOrigem] = useState('')
  const [cepsRaw, setCepsRaw] = useState('')
  const [loading, setLoading] = useState(false)
  const [resultado, setResultado] = useState<ResultadoRota & { destinos: Destino[] } | null>(null)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function handleGerarRota(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setErro('')
    setResultado(null)

    try {
      // Geocoda origem
      const origemCoords = await geocodarEndereco(origem + ', Brasil')
      if (!origemCoords) { setErro('Não foi possível localizar a origem.'); setLoading(false); return }

      // Processa CEPs
      const ceps = cepsRaw.split('\n').map(c => c.trim()).filter(Boolean)
      if (ceps.length === 0) { setErro('Adicione ao menos um CEP ou endereço.'); setLoading(false); return }

      const destinos: Destino[] = []
      for (const cep of ceps) {
        const ehCEP = /^\d{5}-?\d{3}$/.test(cep)
        if (ehCEP) {
          const dados = await consultarCEP(cep)
          if (dados) {
            const endereco = formatarEndereco(dados)
            const coords = await geocodarEndereco(endereco)
            destinos.push({ cep, endereco, cidade: dados.localidade, lat: coords?.lat, lng: coords?.lng })
          } else {
            destinos.push({ cep, endereco: cep, cidade: '' })
          }
        } else {
          const coords = await geocodarEndereco(cep + ', Brasil')
          destinos.push({ cep: '', endereco: cep, cidade: cep, lat: coords?.lat, lng: coords?.lng })
        }
      }

      const res = await otimizarRota(origemCoords, destinos)
      setResultado({ ...res, destinos })
    } catch {
      setErro('Erro ao processar a rota. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  async function handleSalvar() {
    if (!resultado) return
    setSalvando(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const origemCoords = await geocodarEndereco(origem + ', Brasil')
    const { error } = await supabase.from('rotas').insert({
      representante_id: user.id,
      data: new Date().toISOString().split('T')[0],
      origem,
      origem_lat: origemCoords?.lat,
      origem_lng: origemCoords?.lng,
      destinos: resultado.destinos,
      ordem_otimizada: resultado.ordemOtimizada,
      distancia_total_km: resultado.distanciaTotalKm,
      tempo_estimado_min: resultado.tempoEstimadoMin,
      economia_estimada_km: resultado.economiaEstimadaKm,
      status: 'criada',
    })

    setSalvando(false)
    if (!error) router.push('/rotas')
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-mm-text">🚀 Gerar Nova Rota</h1>
        <p className="text-sm text-mm-text/50 mt-0.5">Otimização automática pelo menor percurso</p>
      </div>

      <form onSubmit={handleGerarRota} className="mm-card mb-5 space-y-4">
        <div>
          <label className="mm-label">Origem</label>
          <input
            className="mm-input"
            placeholder="Ex: Carapicuíba/SP ou Rua XV de Novembro, Osasco"
            value={origem}
            onChange={e => setOrigem(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="mm-label">CEPs ou Endereços (um por linha)</label>
          <textarea
            className="mm-input min-h-[140px] resize-y"
            placeholder={'06010-000\n06454-000\n06653-160\n06320-000'}
            value={cepsRaw}
            onChange={e => setCepsRaw(e.target.value)}
            required
          />
          <p className="text-xs text-mm-text/40 mt-1">CEP formato 00000-000 ou endereço completo</p>
        </div>

        {erro && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{erro}</p>}

        <button type="submit" disabled={loading} className="mm-btn-primary disabled:opacity-60">
          {loading ? '⏳ Calculando rota...' : '🚀 Gerar Rota'}
        </button>
      </form>

      {/* Resultado */}
      {resultado && (
        <div className="mm-card space-y-5">
          <p className="mm-section-title">Resultado da Otimização</p>

          {/* KPIs */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-mm-bg1 rounded-lg p-3 text-center border border-mm-border">
              <p className="text-xs text-mm-text/50">Distância Total</p>
              <p className="text-lg font-semibold text-mm-gold-dk">{resultado.distanciaTotalKm} km</p>
            </div>
            <div className="bg-mm-bg1 rounded-lg p-3 text-center border border-mm-border">
              <p className="text-xs text-mm-text/50">Tempo Estimado</p>
              <p className="text-lg font-semibold text-mm-gold-dk">{Math.round(resultado.tempoEstimadoMin / 60)}h{resultado.tempoEstimadoMin % 60}min</p>
            </div>
            <div className="bg-mm-bg1 rounded-lg p-3 text-center border border-mm-border">
              <p className="text-xs text-mm-text/50">Economia</p>
              <p className="text-lg font-semibold text-green-700">{resultado.economiaEstimadaKm} km</p>
            </div>
          </div>

          {/* Ordem recomendada */}
          <div>
            <p className="text-xs font-semibold text-mm-text/60 mb-2">Ordem Recomendada</p>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs text-mm-text/50 px-2">
                <span className="w-5 h-5 rounded-full bg-mm-gold text-white flex items-center justify-center text-[10px] shrink-0">O</span>
                <span>{origem}</span>
              </div>
              {resultado.ordemOtimizada.map((d, i) => (
                <div key={i} className="flex items-center gap-2 text-sm px-2 py-1 rounded-lg hover:bg-mm-bg1">
                  <span className="w-5 h-5 rounded-full bg-mm-gold-lt text-mm-gold-dk flex items-center justify-center text-[10px] font-semibold shrink-0">{i+1}</span>
                  <div className="flex-1">
                    <p className="text-sm text-mm-text">{d.endereco || d.cep}</p>
                    {d.cidade && <p className="text-xs text-mm-text/40">{d.cidade}</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Ações */}
          <div className="flex flex-wrap gap-3 pt-2 border-t border-mm-border">
            <a
              href={gerarURLGoogleMaps(origem, resultado.ordemOtimizada)}
              target="_blank"
              rel="noreferrer"
              className="mm-btn-secondary text-sm"
            >
              🗺️ Abrir no Maps
            </a>
            <button onClick={handleSalvar} disabled={salvando} className="mm-btn-primary text-sm disabled:opacity-60">
              {salvando ? 'Salvando...' : '💾 Salvar Rota'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}