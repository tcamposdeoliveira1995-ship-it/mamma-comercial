import { Destino } from '@/types'
import { calcularDistanciaKm } from './nominatim'

export interface ResultadoRota {
  ordemOtimizada: Destino[]
  distanciaTotalKm: number
  tempoEstimadoMin: number
  economiaEstimadaKm: number
}

export async function otimizarRota(
  origem: { lat: number; lng: number },
  destinos: Destino[]
): Promise<ResultadoRota> {

  const destinosValidos = destinos.filter(
    d =>
      d.lat != null &&
      d.lng != null &&
      Number.isFinite(d.lat) &&
      Number.isFinite(d.lng)
  )

  if (destinosValidos.length === 0) {
    return {
      ordemOtimizada: [],
      distanciaTotalKm: 0,
      tempoEstimadoMin: 0,
      economiaEstimadaKm: 0,
    }
  }

  const restantes = [...destinosValidos]
  const ordem: Destino[] = []

  let atual = origem
  let distanciaTotal = 0

  while (restantes.length > 0) {
    let menorDist = Number.MAX_VALUE
    let melhorIndice = -1

    restantes.forEach((destino, index) => {
      const distancia = calcularDistanciaKm(
        atual.lat,
        atual.lng,
        destino.lat!,
        destino.lng!
      )

      if (
        Number.isFinite(distancia) &&
        distancia < menorDist
      ) {
        menorDist = distancia
        melhorIndice = index
      }
    })

    if (melhorIndice === -1) {
      console.warn('Nenhum destino válido encontrado.')
      break
    }

    const proximo = restantes.splice(melhorIndice, 1)[0]

    ordem.push(proximo)
    distanciaTotal += menorDist

    atual = {
      lat: proximo.lat!,
      lng: proximo.lng!,
    }
  }

  let distanciaOriginal = 0
  let anterior = origem

  destinosValidos.forEach(destino => {
    const distancia = calcularDistanciaKm(
      anterior.lat,
      anterior.lng,
      destino.lat!,
      destino.lng!
    )

    if (Number.isFinite(distancia)) {
      distanciaOriginal += distancia
    }

    anterior = {
      lat: destino.lat!,
      lng: destino.lng!,
    }
  })

  const economia = Math.max(
    0,
    distanciaOriginal - distanciaTotal
  )

  return {
    ordemOtimizada: ordem,
    distanciaTotalKm: Number(distanciaTotal.toFixed(1)),
    tempoEstimadoMin: Math.round(distanciaTotal * 1.5),
    economiaEstimadaKm: Number(economia.toFixed(1)),
  }
}

export function gerarURLGoogleMaps(
  origem: string,
  destinos: Destino[]
): string {
  const pontos = [
    origem,
    ...destinos.map(d => d.endereco || d.cep)
  ].map(encodeURIComponent)

  return `https://www.google.com/maps/dir/${pontos.join('/')}`
}