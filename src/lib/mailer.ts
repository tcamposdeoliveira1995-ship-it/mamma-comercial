// src/lib/mailer.ts
// Utilitário de envio de e-mail via Gmail (nodemailer)

import nodemailer from 'nodemailer'

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
})

export interface EmailOptions {
  to: string
  subject: string
  html: string
  cc?: string | string[]
}

export async function enviarEmail(options: EmailOptions): Promise<boolean> {
  try {
    await transporter.sendMail({
      from: `"Mamma Rota Inteligente" <${process.env.GMAIL_USER}>`,
      to: options.to,
      cc: options.cc,
      subject: options.subject,
      html: options.html,
    })
    return true
  } catch (error) {
    console.error('Erro ao enviar e-mail:', error)
    return false
  }
}

// ── Templates ────────────────────────────────────────────────────

export function templateLembreteCRM(params: {
  nomeRepresentante: string
  clienteNome: string
  dataRetorno: string
  observacoes?: string
}): string {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #ffffff;">
      <div style="background: #C8A46A; padding: 24px 32px;">
        <h1 style="color: #ffffff; margin: 0; font-size: 18px;">🔔 Lembrete de Retorno</h1>
        <p style="color: rgba(255,255,255,0.85); margin: 4px 0 0; font-size: 13px;">Mamma Rota Inteligente</p>
      </div>
      <div style="padding: 32px;">
        <p style="color: #4D443D; font-size: 15px; margin: 0 0 16px;">
          Olá, <strong>${params.nomeRepresentante}</strong>!
        </p>
        <p style="color: #4D443D; font-size: 14px; margin: 0 0 24px;">
          Você tem um retorno pendente para hoje:
        </p>
        <div style="background: #F5F1EC; border-left: 4px solid #C8A46A; padding: 16px 20px; border-radius: 4px; margin-bottom: 24px;">
          <p style="margin: 0 0 6px; font-size: 16px; font-weight: bold; color: #4D443D;">
            🏪 ${params.clienteNome}
          </p>
          <p style="margin: 0 0 4px; font-size: 13px; color: #7a6f65;">
            📅 Data: ${new Date(params.dataRetorno + 'T00:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}
          </p>
          ${params.observacoes ? `<p style="margin: 6px 0 0; font-size: 13px; color: #7a6f65;">📝 ${params.observacoes}</p>` : ''}
        </div>
        <a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'https://mamma-comercial.vercel.app'}/crm"
          style="display: inline-block; background: #C8A46A; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: bold;">
          Ver no CRM →
        </a>
        <p style="color: #b0a89e; font-size: 12px; margin-top: 32px;">
          Mamma Mia Salgados · Mamma Rota Inteligente<br>
          Este é um e-mail automático, não responda.
        </p>
      </div>
    </div>
  `
}

export function templateAlertaProspect(params: {
  nomeRepresentante: string
  nomeEmpresa: string
  dataContato: string
  diasAberto: number
}): string {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #ffffff;">
      <div style="background: #3b82f6; padding: 24px 32px;">
        <h1 style="color: #ffffff; margin: 0; font-size: 18px;">🔵 Prospect em Aberto</h1>
        <p style="color: rgba(255,255,255,0.85); margin: 4px 0 0; font-size: 13px;">Mamma Rota Inteligente</p>
      </div>
      <div style="padding: 32px;">
        <p style="color: #4D443D; font-size: 15px; margin: 0 0 16px;">
          Olá, <strong>${params.nomeRepresentante}</strong>!
        </p>
        <p style="color: #4D443D; font-size: 14px; margin: 0 0 24px;">
          Você tem um prospect pendente sem conversão ou registro de perda:
        </p>
        <div style="background: #eff6ff; border-left: 4px solid #3b82f6; padding: 16px 20px; border-radius: 4px; margin-bottom: 24px;">
          <p style="margin: 0 0 6px; font-size: 16px; font-weight: bold; color: #1e3a5f;">
            🏪 ${params.nomeEmpresa}
          </p>
          <p style="margin: 0 0 4px; font-size: 13px; color: #4b6a8a;">
            📅 Primeiro contato: ${new Date(params.dataContato + 'T00:00:00').toLocaleDateString('pt-BR')}
          </p>
          <p style="margin: 6px 0 0; font-size: 13px; color: #e55;">
            ⚠️ Em aberto há <strong>${params.diasAberto} dias</strong>
          </p>
        </div>
        <p style="color: #4D443D; font-size: 13px; margin: 0 0 20px;">
          Registre a conversão ou informe o motivo da perda para encerrar este alerta.
        </p>
        <a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'https://mamma-comercial.vercel.app'}/visitas"
          style="display: inline-block; background: #3b82f6; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: bold;">
          Ver Prospects →
        </a>
        <p style="color: #b0a89e; font-size: 12px; margin-top: 32px;">
          Mamma Mia Salgados · Mamma Rota Inteligente<br>
          Este é um e-mail automático, não responda.
        </p>
      </div>
    </div>
  `
}

export function templateAlertaAmostrasPendentes(params: {
  nomeRepresentante: string
  kits: { cliente: string; cidadeUf: string; kit: string; quantidade: number; diasAberto: number }[]
}): string {
  const kitLabel: Record<string,string> = { assado: 'Assado', varejo: 'Varejo', ambos: 'Ambos' }
  const linhas = params.kits.map(k => `
    <tr>
      <td style="padding: 8px 10px; border-bottom: 1px solid #EAE2D4; font-size: 13px; color: #4D443D;">${k.cliente}</td>
      <td style="padding: 8px 10px; border-bottom: 1px solid #EAE2D4; font-size: 13px; color: #7a6f65;">${k.cidadeUf}</td>
      <td style="padding: 8px 10px; border-bottom: 1px solid #EAE2D4; font-size: 13px; color: #7a6f65;">${kitLabel[k.kit] ?? k.kit} (${k.quantidade})</td>
      <td style="padding: 8px 10px; border-bottom: 1px solid #EAE2D4; font-size: 13px; color: #b23a2e; font-weight: bold;">${k.diasAberto} dia${k.diasAberto === 1 ? '' : 's'}</td>
    </tr>
  `).join('')

  return `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #ffffff;">
      <div style="background: #C8A46A; padding: 24px 32px;">
        <h1 style="color: #ffffff; margin: 0; font-size: 18px;">📋 Kits de Amostra Aguardando Justificativa</h1>
        <p style="color: rgba(255,255,255,0.85); margin: 4px 0 0; font-size: 13px;">Mamma Rota Inteligente</p>
      </div>
      <div style="padding: 32px;">
        <p style="color: #4D443D; font-size: 15px; margin: 0 0 16px;">
          Olá, <strong>${params.nomeRepresentante}</strong>!
        </p>
        <p style="color: #4D443D; font-size: 14px; margin: 0 0 20px;">
          Você tem <strong>${params.kits.length}</strong> ${params.kits.length === 1 ? 'requisição' : 'requisições'} de amostra aguardando justificativa. Acesse o sistema e use "📋 Justificar Requisições" para informar quem recebeu cada kit.
        </p>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
          <thead>
            <tr>
              <th style="text-align: left; padding: 8px 10px; font-size: 11px; color: #8A7255; text-transform: uppercase; border-bottom: 2px solid #C8A46A;">Cliente</th>
              <th style="text-align: left; padding: 8px 10px; font-size: 11px; color: #8A7255; text-transform: uppercase; border-bottom: 2px solid #C8A46A;">Cidade/UF</th>
              <th style="text-align: left; padding: 8px 10px; font-size: 11px; color: #8A7255; text-transform: uppercase; border-bottom: 2px solid #C8A46A;">Kit</th>
              <th style="text-align: left; padding: 8px 10px; font-size: 11px; color: #8A7255; text-transform: uppercase; border-bottom: 2px solid #C8A46A;">Pendente há</th>
            </tr>
          </thead>
          <tbody>${linhas}</tbody>
        </table>
        <a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'https://mamma-comercial.vercel.app'}/amostras"
          style="display: inline-block; background: #C8A46A; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: bold;">
          Justificar Requisições →
        </a>
        <p style="color: #b0a89e; font-size: 12px; margin-top: 32px;">
          Mamma Mia Salgados · Mamma Rota Inteligente<br>
          Este é um e-mail automático, não responda.
        </p>
      </div>
    </div>
  `
}
