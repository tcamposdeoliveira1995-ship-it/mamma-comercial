import { NextRequest, NextResponse } from 'next/server'

const TOKEN = '8950364959:AAETg-QGsNDef8ZHbpp4H8kLE4NzaKTPYWA'
const CHAT_ID = '-1003546758498'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const record = body.record ?? body.data?.record ?? body

    const kit = record.kit === 'assado' ? '🥐 Assado'
      : record.kit === 'varejo' ? '🛒 Varejo'
      : '🎁 Ambos'

    const mensagem = `🎁 *NOVA REQUISIÇÃO DE AMOSTRA*

🙋 *Solicitante:* ${record.representante_nome ?? '—'}
👤 *Cliente:* ${record.cliente ?? '—'}
📍 *Cidade/UF:* ${record.cidade_uf ?? '—'}
📦 *Kit:* ${kit}
🔢 *Quantidade:* ${record.quantidade ?? '—'}
📅 *Data:* ${record.data ? new Date(record.data + 'T00:00:00').toLocaleDateString('pt-BR') : '—'}
${record.observacoes ? `📝 *Obs:* ${record.observacoes}` : ''}

_Mamma Rota Inteligente · ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}_`

    const res = await fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text: mensagem,
        parse_mode: 'Markdown',
      }),
    })

    const tgResult = await res.json()
    return NextResponse.json({ ok: true, tgResult })
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 })
  }
}
