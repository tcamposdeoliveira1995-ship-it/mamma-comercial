import { NominatimResult } from '@/types'

const BASE = 'https://nominatim.openstreetmap.org'
const HEADERS = { 'User-Agent': 'MammaRotaInteligente/1.0' }

async function buscar(q: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const params = new URLSearchParams({ q, format: 'json', limit: '1', countrycodes: 'br' })
    const res = await fetch(`${BASE}/search?${params}`, { headers: HEADERS })
    const data: NominatimResult[] = await res.json()
    if (data.length > 0) return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) }
  } catch {}
  return null
}

export async function geocodarEndereco(endereco: string): Promise<{ lat: number; lng: number } | null> {
  const normalizado = endereco.replace(/\//g, ', ').replace(/\s+/g, ' ').trim()

  // Tenta geocodar CEP diretamente via postalcode
  const cepLimpo = normalizado.replace(/\D/g, '')
  if (cepLimpo.length === 8) {
    try {
      const params = new URLSearchParams({
        postalcode: cepLimpo,
        country: 'br',
        format: 'json',
        limit: '1',
      })
      const res = await fetch(`${BASE}/search?${params}`, { headers: HEADERS })
      const data: NominatimResult[] = await res.json()
      if (data.length > 0) return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) }
    } catch {}
    await new Promise(r => setTimeout(r, 300))
  }

  // Fallback: tenta como texto livre
  const tentativas = [
    normalizado + ', Brasil',
    normalizado + ', SP, Brasil',
    normalizado.split(',').slice(-2).join(',').trim() + ', Brasil',
  ]
  for (const t of tentativas) {
    const r = await buscar(t)
    if (r) return r
    await new Promise(res => setTimeout(res, 300))
  }
  return null
}

export function calcularDistanciaKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}
