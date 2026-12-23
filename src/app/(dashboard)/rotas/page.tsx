'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { consultarCEP, formatarEndereco } from '@/lib/api/viacep'
import { geocodarEndereco } from '@/lib/api/nominatim'
import { otimizarRota, gerarURLGoogleMaps, ResultadoRota } from '@/lib/api/routing'
import { Destino } from '@/types'

// Tenta múltiplas variações do endereço até obter coordenadas
async function geocodarComFallback(endereco: string): Promise<{ lat: number; lng: number } | null> {
  const tentativas = [
    endereco,
    endereco + ', Brasil',
    endereco + ', SP, Brasil',
    // Se contém vírgula, tenta só a cidade/estado
    endereco.split(',').slice(-2).join(',').trim() + ', Brasil',
  ]
  for (const t of tentativas) {
    const r = await geocodarEndereco(t)
    if (r) return r
    // Nominatim pede respeito ao rate limit
    await new Promise(res => setTimeout(res, 300))
  }
  return null
}

export default function NovaRotaPage() {
  const router = useRouter()
  const [origem, setOrigem] = useState('')
  const [cepsRaw, setCepsRaw] = useState('')
  const [loading, setLoading] = useState(false)
  const [resultado, setResultado] = useState<(ResultadoRota & { destinos: Destino[] }) | null>(null)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [progresso, setProgresso] = useState('')

  async function resolverOrigem(texto: string): Promise<{ coords: { lat: number; lng: number } | null; enderecoFinal: string }> {
    // Tenta como CEP primeiro
    const cepLimpo = texto.replace(/\D/g, '')
    if (cepLimpo.length === 8) {
      const dados = await consultarCEP(cepLimpo)
      if (dados) {
        const endFormatado = formatarEndereco(dados)
        const coords = await geocodarComFallback(`${dados.localidade}, ${dados.uf}, Brasil`)
        return { coords, enderecoFinal: endFormatado }
      }
    }
    // Tenta como endereço texto
    const coords = await geocodarComFallback(texto)
    return { coords, enderecoFinal: texto }
  }

  async function handleGerarRota(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setErro('')
    setResultado(null)
    setProgresso('Localizando origem...')

    try {
      const { coords: origemCoords, enderecoFinal: origemFinal } = await resolverOrigem(origem)
      if (!origemCoords) {
        setErro('Não foi possível localizar a origem. Tente usar só a cidade/estado. Ex: Carapicuíba, SP')
        setLoading(false)
        setProgresso('')
        return
      }

      const linhas = cepsRaw.split('\n').map(c => c.trim()).filter(Boolean)
      if (linhas.length === 0) {
        setErro('Adicione ao menos um CEP ou endereço.')
        setLoading(false)
        setProgresso('')
        return
      }

      const destinos: Destino[] = []
      for (let i = 0; i < linhas.length; i++) {
        const linha = linhas[i]
        setProgresso(`Processando destino ${i + 1} de ${linhas.length}...`)

        const cepLimpo = linha.replace(/\D/g, '')
        if (cepLimpo.length === 8) {
          const dados = await consultarCEP(cepLimpo)
          if (dados) {
            const endereco = formatarEndereco(dados)
            // Para geocoding, usa cidade+estado que é mais confiável
            const coords = await geocodarComFallback(`${dados.localidade}, ${dados.uf}, Brasil`)
            destinos.push({ cep: linha, endereco, cidade: dados.localidade, lat: coords?.lat, lng: coords?.lng })
          } else {
            destinos.push({ cep: linha, endereco: linha, cidade: '' })
          }
        } else {
          const coords = await geocodarComFallback(linha)
          destinos.push({ cep: '', endereco: linha, cidade: linha, lat: coords?.lat, lng: coords?.lng })
        }
        await new Promise(res => setTimeout(res, 200))
      }

      setProgresso('Otimizando rota...')
      const res = await otimizarRota(origemCoords, destinos)
      setResultado({ ...res, destinos })
      setProgresso('')
    } catch (err) {
      setErro('Erro ao processar a rota. Tente novamente.')
      setProgresso('')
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

    const { coords: origemCoords } = await resolverOrigem(origem)
    await supabase.from('rotas').insert({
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
    router.push('/rotas')
  }

  const horas = resultado ? Math.floor(resultado.tempoEstimadoMin / 60) : 0
  const mins = resultado ? resultado.tempoEstimadoMin % 60 : 0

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
            placeholder="Ex: Carapicuíba, SP  ou  06320-000"
            value={origem}
            onChange={e => setOrigem(e.target.value)}
            required
          />
          <p className="text-xs text-mm-text/40 mt-1">Cidade/Estado ou CEP da origem</p>
        </div>
        <div>
          <label className="mm-label">CEPs ou Endereços de destino (um por linha)</label>
          <textarea
            className="mm-input min-h-[140px] resize-y"
            placeholder={'06397-250\n06090-015\n06453-060'}
            value={cepsRaw}
            onChange={e => setCepsRaw(e.target.value)}
            required
          />
          <p className="text-xs text-mm-text/40 mt-1">CEP formato 00000-000 ou cidade/estado</p>
        </div>

        {progresso && (
          <p className="text-xs text-mm-gold-dk bg-mm-gold-lt border border-mm-border rounded-lg px-3 py-2">
            ⏳ {progresso}
          </p>
        )}
        {erro && (
          <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{erro}</p>
        )}

        <button type="submit" disabled={loading} className="mm-btn-primary disabled:opacity-60">
          {loading ? '⏳ Calculando...' : '🚀 Gerar Rota'}
        </button>
      </form>

      {resultado && (
        <div className="mm-card space-y-5">
          <p className="mm-section-title">Resultado da Otimização</p>

          <div className="grid grid-cols-3 gap-3">
            <div className="bg-mm-bg1 rounded-lg p-3 text-center border border-mm-border">
              <p className="text-xs text-mm-text/50">Distância Total</p>
              <p className="text-lg font-semibold text-mm-gold-dk">{resultado.distanciaTotalKm} km</p>
            </div>
            <div className="bg-mm-bg1 rounded-lg p-3 text-center border border-mm-border">
              <p className="text-xs text-mm-text/50">Tempo Estimado</p>
              <p className="text-lg font-semibold text-mm-gold-dk">{horas}h{mins}min</p>
            </div>
            <div className="bg-mm-bg1 rounded-lg p-3 text-center border border-mm-border">
              <p className="text-xs text-mm-text/50">Economia</p>
              <p className="text-lg font-semibold text-green-700">{resultado.economiaEstimadaKm} km</p>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-mm-text/60 mb-2">Ordem Recomendada</p>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs text-mm-text/50 px-2">
                <span className="w-5 h-5 rounded-full bg-mm-gold text-white flex items-center justify-center text-[10px] shrink-0">O</span>
                <span>{origem}</span>
              </div>
              {resultado.ordemOtimizada.map((d, i) => (
                <div key={i} className="flex items-center gap-2 text-sm px-2 py-1 rounded-lg hover:bg-mm-bg1">
                  <span className="w-5 h-5 rounded-full bg-mm-gold-lt text-mm-gold-dk flex items-center justify-center text-[10px] font-semibold shrink-0">{i + 1}</span>
                  <div className="flex-1">
                    <p className="text-sm text-mm-text">{d.endereco || d.cep}</p>
                    {d.cidade && <p className="text-xs text-mm-text/40">{d.cidade}</p>}
                    {!d.lat && <p className="text-xs text-amber-600">⚠️ Localização não encontrada</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>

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
