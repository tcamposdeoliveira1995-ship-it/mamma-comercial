// src/app/api/email-alertas/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { enviarEmail, templateLembreteCRM, templateAlertaProspect, templateAlertaAmostrasPendentes } from '@/lib/mailer'

const CRON_SECRET = process.env.CRON_SECRET ?? 'mamma-cron-2025'

// Thales e Neto ficam em cópia (CC) em todos os alertas de pendência disparados por este job.
// Ajustável via env var (separando os e-mails por vírgula) sem precisar mexer no código.
const COPIA_ALERTAS = (process.env.EMAIL_COPIA_ALERTAS ?? 'crepalditales@gmail.com,oscarneto@mammamiasalgados.com.br')
  .split(',')
  .map(e => e.trim())
  .filter(Boolean)

async function processarAlertas() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const hoje = new Date().toISOString().split('T')[0]
  let enviados = 0
  let erros = 0

  // ── 1. Lembretes CRM vencidos ou para hoje ────────────────────
  const { data: lembretes } = await supabase
    .from('crm_lembretes')
    .select('*, perfis(nome, email)')
    .eq('status', 'pendente')
    .eq('email_enviado', false)
    .lte('data_retorno', hoje)

  for (const l of lembretes ?? []) {
    const email = l.perfis?.email
    const nome  = l.perfis?.nome ?? 'Representante'
    if (!email) continue

    const ok = await enviarEmail({
      to: email,
      cc: COPIA_ALERTAS,
      subject: `🔔 Retorno pendente: ${l.cliente_nome}`,
      html: templateLembreteCRM({
        nomeRepresentante: nome,
        clienteNome: l.cliente_nome,
        dataRetorno: l.data_retorno,
        observacoes: l.observacoes,
      }),
    })

    if (ok) {
      await supabase.from('crm_lembretes').update({
        email_enviado: true,
        email_enviado_em: new Date().toISOString(),
      }).eq('id', l.id)
      enviados++
    } else {
      erros++
    }
  }

  // ── 2. Prospects pendentes há mais de 3 dias ──────────────────
  const { data: prospects } = await supabase
    .from('prospects')
    .select('*, perfis(nome, email)')
    .eq('status', 'pendente')

  for (const p of prospects ?? []) {
    const email = p.perfis?.email
    const nome  = p.perfis?.nome ?? 'Representante'
    if (!email) continue

    const dataContato = new Date(p.data_primeiro_contato)
    const diasAberto  = Math.floor((new Date().getTime() - dataContato.getTime()) / (1000 * 60 * 60 * 24))

    if (diasAberto < 3) continue
    const ultimoAlerta = p.ultimo_alerta_em ? new Date(p.ultimo_alerta_em).toISOString().split('T')[0] : null
    if (ultimoAlerta === hoje) continue

    const ok = await enviarEmail({
      to: email,
      cc: COPIA_ALERTAS,
      subject: `🔵 Prospect em aberto: ${p.nome_empresa} (${diasAberto} dias)`,
      html: templateAlertaProspect({
        nomeRepresentante: nome,
        nomeEmpresa: p.nome_empresa,
        dataContato: p.data_primeiro_contato,
        diasAberto,
      }),
    })

    if (ok) {
      await supabase.from('prospects').update({
        ultimo_alerta_em: new Date().toISOString(),
      }).eq('id', p.id)
      enviados++
    } else {
      erros++
    }
  }

  // ── 3. Kits de amostra pendentes de justificativa (2+ dias) ────
  const { data: amostrasPendentes } = await supabase
    .from('amostras')
    .select('*, perfis(nome, email)')
    .eq('status', 'pendente')

  const porRepresentante: Record<string, { email: string; nome: string; kits: any[] }> = {}
  for (const a of amostrasPendentes ?? []) {
    const email = a.perfis?.email
    if (!email) continue
    const diasAberto = Math.floor((new Date().getTime() - new Date(a.data).getTime()) / (1000 * 60 * 60 * 24))
    if (diasAberto < 2) continue
    const ultimoAlerta = a.ultimo_alerta_email_em ? new Date(a.ultimo_alerta_email_em).toISOString().split('T')[0] : null
    if (ultimoAlerta === hoje) continue

    const key = a.representante_id
    if (!porRepresentante[key]) porRepresentante[key] = { email, nome: a.perfis?.nome ?? 'Representante', kits: [] }
    porRepresentante[key].kits.push({ id: a.id, cliente: a.cliente, cidadeUf: a.cidade_uf, kit: a.kit, quantidade: a.quantidade, diasAberto })
  }

  for (const rep of Object.values(porRepresentante)) {
    const ok = await enviarEmail({
      to: rep.email,
      cc: COPIA_ALERTAS,
      subject: `📋 ${rep.kits.length} kit${rep.kits.length === 1 ? '' : 's'} de amostra aguardando justificativa`,
      html: templateAlertaAmostrasPendentes({
        nomeRepresentante: rep.nome,
        kits: rep.kits.map(({ id, ...resto }) => resto),
      }),
    })

    if (ok) {
      const ids = rep.kits.map(k => k.id)
      await supabase.from('amostras').update({ ultimo_alerta_email_em: new Date().toISOString() }).in('id', ids)
      enviados++
    } else {
      erros++
    }
  }

  return { enviados, erros, executado_em: new Date().toISOString() }
}

// POST — chamada manual com Bearer token
export async function POST(req: NextRequest) {
  const auth = req.headers.get('authorization')
  if (auth !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  }
  const resultado = await processarAlertas()
  return NextResponse.json({ ok: true, ...resultado })
}

// GET — chamado pelo cron do Vercel ou teste manual
export async function GET(req: NextRequest) {
  const secret = req.nextUrl.searchParams.get('secret')
  const cronHeader = req.headers.get('x-vercel-cron')

  if (!cronHeader && secret !== CRON_SECRET) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  }

  const resultado = await processarAlertas()
  return NextResponse.json({ ok: true, ...resultado })
}
