// src/lib/api/viacep.ts
import { ViaCEPResponse } from '@/types'

export async function consultarCEP(cep: string): Promise<ViaCEPResponse | null> {
  const limpo = cep.replace(/\D/g, '')
  if (limpo.length !== 8) return null
  try {
    const res = await fetch(`https://viacep.com.br/ws/${limpo}/json/`)
    const data: ViaCEPResponse = await res.json()
    if (data.erro) return null
    return data
  } catch { return null }
}

export function formatarEndereco(v: ViaCEPResponse): string {
  return [v.logradouro, v.bairro, v.localidade, v.uf].filter(Boolean).join(', ')
}
