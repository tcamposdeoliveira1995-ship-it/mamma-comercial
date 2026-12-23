import { NextRequest, NextResponse } from 'next/server'
import { buscarTelefonePorEmail, enviarTextoWhatsApp } from '@/lib/iotchat'

// Destino geral dos avisos de amostra (equivalente ao antigo "grupo" do
// Telegram — a API do iOtChat só manda para contato individual).
const DESTINO_AMOSTRAS = process.env.IOTCHAT_DESTINO_AMOSTRAS ?? '5511963432443'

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

    const resultadoGeral = await enviarTextoWhatsApp(DESTINO_AMOSTRAS, mensagem)

    // Confirmação individual para quem solicitou, se tivermos o WhatsApp dele cadastrado
    const telefoneRep = await buscarTelefonePorEmail(record.representante_email)
    let resultadoIndividual: any = null
    if (telefoneRep) {
      const confirmacao = `✅ Recebemos sua requisição de amostra para *${record.cliente ?? '—'}* (${kit}, ${record.quantidade ?? '—'} un.). Assim que o kit for entregue, não esqueça de justificar no painel.`
      resultadoIndividual = await enviarTextoWhatsApp(telefoneRep, confirmacao, record.representante_nome ?? 'Representante')
    }

    return NextResponse.json({ ok: true, geral: resultadoGeral, individual: resultadoIndividual })
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 })
  }
}
