// src/lib/iotchat.ts
// Cliente simples para a API do iOtChat — envio de mensagens de texto e
// imagem via WhatsApp, substituindo o bot do Telegram usado antes.
// Docs: POST https://api.mz-wlpartners.com/v2/messages/wa/api

import { createClient } from '@supabase/supabase-js'

const IOTCHAT_BASE_URL = 'https://api.mz-wlpartners.com/v2'

// Busca o telefone (WhatsApp) cadastrado em `perfis.telefone` pelo e-mail do
// representante. Usa a service role porque essas rotas não têm sessão de
// usuário (são chamadas server-to-server). Quem não tem telefone cadastrado
// simplesmente não recebe a confirmação individual — o aviso geral continua
// indo normalmente.
export async function buscarTelefonePorEmail(email?: string | null): Promise<string | null> {
  if (!email) return null
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
    const { data, error } = await supabase
      .from('perfis')
      .select('telefone')
      .ilike('email', email.trim())
      .maybeSingle()
    if (error) {
      console.error('iOtChat: erro ao buscar telefone do representante', error)
      return null
    }
    return data?.telefone ?? null
  } catch (err) {
    console.error('iOtChat: erro ao buscar telefone do representante', err)
    return null
  }
}

type MensagemWhatsApp =
  | { type: 'TEXT'; text: string }
  | { type: 'IMAGE'; url: string; fileName?: string }

async function chamarIotChat(destino: string, mensagens: MensagemWhatsApp[], nomeContato: string) {
  const clientToken = process.env.IOTCHAT_CLIENT_TOKEN
  const channelId = process.env.IOTCHAT_CHANNEL_ID
  if (!clientToken || !channelId) {
    console.error('iOtChat: IOTCHAT_CLIENT_TOKEN ou IOTCHAT_CHANNEL_ID não configurados')
    return { ok: false, error: 'Credenciais do iOtChat não configuradas' }
  }

  const res = await fetch(`${IOTCHAT_BASE_URL}/messages/wa/api`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'client-token': clientToken,
    },
    body: JSON.stringify({
      channel: { id: channelId, type: 'WHATSAPP' },
      contact: { id: destino, name: nomeContato },
      messages: mensagens,
    }),
  })

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    console.error('iOtChat: erro ao enviar mensagem', res.status, data)
    return { ok: false, error: data }
  }
  return { ok: true, data }
}

export async function enviarTextoWhatsApp(destino: string, texto: string, nomeContato = 'Mamma Rota') {
  return chamarIotChat(destino, [{ type: 'TEXT', text: texto }], nomeContato)
}

export async function enviarImagemWhatsApp(destino: string, url: string, legenda: string, nomeContato = 'Mamma Rota') {
  // A API do iOtChat não documenta um campo de legenda separado para imagem —
  // manda a legenda como mensagem de texto logo em seguida da imagem.
  return chamarIotChat(
    destino,
    [
      { type: 'IMAGE', url, fileName: 'fachada.jpg' },
      { type: 'TEXT', text: legenda },
    ],
    nomeContato,
  )
}
