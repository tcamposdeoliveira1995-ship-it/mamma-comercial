import { NextRequest, NextResponse } from 'next/server'

const TOKEN = '8950364959:AAETg-QGsNDef8ZHbpp4H8kLE4NzaKTPYWA'
const CHAT_ID = '-1003546758498'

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

    await fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text: header,
        parse_mode: 'Markdown',
      }),
    })

    // Envia a foto da fachada de cada kit com os dados da justificativa
    for (let i = 0; i < kits.length; i++) {
      const k = kits[i]
      if (!k.fotoFachadaUrl) continue

      const caption = `📷 *Fachada · Kit ${i + 1} de ${kits.length}*

🏢 *Nome:* ${k.nome ?? '—'}
🧾 *CNPJ:* ${k.cnpj ?? '—'}
📍 *Endereço:* ${k.endereco ?? '—'}
☎️ *Tel:* ${k.tel ?? '—'}
🙋 *Contato:* ${k.contato ?? '—'}
📝 *Obs:* ${k.obs ?? '—'}`

      await fetch(`https://api.telegram.org/bot${TOKEN}/sendPhoto`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: CHAT_ID,
          photo: k.fotoFachadaUrl,
          caption,
          parse_mode: 'Markdown',
        }),
      })
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 })
  }
}
