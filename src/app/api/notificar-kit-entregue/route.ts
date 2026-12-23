import { NextRequest, NextResponse } from 'next/server'
import { buscarTelefonePorEmail, enviarImagemWhatsApp, enviarTextoWhatsApp } from '@/lib/iotchat'

const DESTINO_AMOSTRAS = process.env.IOTCHAT_DESTINO_AMOSTRAS ?? '5511963432443'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const record = body.record ?? body.data?.record ?? body
    const kits = Array.isArray(record.kits) ? record.kits : []

    const kit = record.kit === 'assado' ? '🥐 Assado'
      : record.kit === 'varejo' ? '🛒 Varejo'
      : '🎁 Ambos'

    const header = `📦 *KIT ENTREGUE*

🙋 *Representante:* ${record.representante_nome ?? '—'}
👤 *Cliente:* ${record.cliente ?? '—'}
📍 *Cidade/UF:* ${record.cidade_uf ?? '—'}
📦 *Kit:* ${kit}
🔢 *Quantidade:* ${record.quantidade ?? '—'}
📅 *Data:* ${record.data ? new Date(record.data + 'T00:00:00').toLocaleDateString('pt-BR') : '—'}

_Mamma Rota Inteligente · ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}_`

    await enviarTextoWhatsApp(DESTINO_AMOSTRAS, header)

    // Envia a foto da fachada de cada kit com os dados da justificativa
    for (let i = 0; i < kits.length; i++) {
      const k = kits[i]
      if (!k.fotoFachadaUrl) continue

      const legenda = `📷 *Fachada · Kit ${i + 1} de ${kits.length}*

🏢 *Nome:* ${k.nome ?? '—'}
🧾 *CNPJ:* ${k.cnpj ?? '—'}
📍 *Endereço:* ${k.endereco ?? '—'}
☎️ *Tel:* ${k.tel ?? '—'}
🙋 *Contato:* ${k.contato ?? '—'}
📝 *Obs:* ${k.obs ?? '—'}`

      await enviarImagemWhatsApp(DESTINO_AMOSTRAS, k.fotoFachadaUrl, legenda)
    }

    // Confirmação individual para o representante, se tivermos o WhatsApp dele
    const telefoneRep = await buscarTelefonePorEmail(record.representante_email)
    if (telefoneRep) {
      const confirmacao = `✅ Kit entregue registrado com sucesso para *${record.cliente ?? '—'}*. Acompanhe o retorno do cliente no painel.`
      await enviarTextoWhatsApp(telefoneRep, confirmacao, record.representante_nome ?? 'Representante')
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 })
  }
}
