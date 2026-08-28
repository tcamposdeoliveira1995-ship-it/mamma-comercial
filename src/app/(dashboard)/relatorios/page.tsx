'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { format, endOfMonth } from 'date-fns'

export default function RelatoriosPage() {
  const [mes, setMes] = useState(format(new Date(), 'yyyy-MM'))
  const [loading, setLoading] = useState<string|null>(null)
  const [perfis, setPerfis] = useState<{id:string, nome:string}[]>([])
  const [representanteSelecionado, setRepresentanteSelecionado] = useState<string>('eu')
  const [isAdmin, setIsAdmin] = useState(false)
  const supabase = createClient()

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data: perfil } = await supabase.from('perfis').select('perfil').eq('id', user.id).single()
      if (['admin','gerente','diretoria'].includes(perfil?.perfil ?? '')) {
        setIsAdmin(true)
        const { data: todos } = await supabase.from('perfis').select('id, nome').eq('ativo', true).order('nome')
        setPerfis(todos ?? [])
      }
    }
    init()
  }, [])

  async function resolverAlvo(): Promise<{ id: string, nome: string } | null> {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null
    if (!isAdmin || representanteSelecionado === 'eu') {
      const { data: p } = await supabase.from('perfis').select('nome').eq('id', user.id).single()
      return { id: user.id, nome: p?.nome ?? 'Representante' }
    }
    if (representanteSelecionado === 'todos') return { id: 'todos', nome: 'Todos' }
    const p = perfis.find(p => p.id === representanteSelecionado)
    return p ? { id: p.id, nome: p.nome } : null
  }

  async function gerarRelatorioIndividual() {
    setLoading('individual')
    const alvo = await resolverAlvo()
    if (!alvo || alvo.id === 'todos') { setLoading(null); return }

    const [ano, mesNum] = mes.split('-').map(Number)
    const inicio = `${ano}-${String(mesNum).padStart(2,'0')}-01`
    const fim = format(endOfMonth(new Date(ano, mesNum-1)), 'yyyy-MM-dd')

    const { data: visitas } = await supabase.from('visitas').select('*').eq('representante_id', alvo.id).gte('data', inicio).lte('data', fim).order('data')
    const { data: rotas } = await supabase.from('rotas').select('*').eq('representante_id', alvo.id).gte('data', inicio).lte('data', fim).order('data')
    const { data: amostras } = await supabase.from('amostras').select('*').eq('representante_id', alvo.id).gte('data', inicio).lte('data', fim).order('data')
    const { data: clientesCarteira } = await supabase.from('carteira_clientes').select('*').eq('representante_id', alvo.id).gte('criado_em', inicio).lte('criado_em', fim + 'T23:59:59').order('nome_empresa')

    const { default: jsPDF } = await import('jspdf')
    const { default: autoTable } = await import('jspdf-autotable')
    const doc = new jsPDF()

    const dourado = [200, 164, 106] as [number,number,number]
    const textEscuro = [77, 68, 61] as [number,number,number]
    const bgCream = [245, 241, 236] as [number,number,number]

    function tituloSecao(texto: string, y: number) {
      if (y > 268) { doc.addPage(); y = 20 }
      doc.setTextColor(...textEscuro); doc.setFontSize(10); doc.setFont('helvetica','bold')
      doc.text(texto, 14, y)
      return y
    }

    doc.setFillColor(...dourado)
    doc.rect(0, 0, 210, 40, 'F')
    doc.setTextColor(255,255,255)
    doc.setFontSize(18); doc.setFont('helvetica','bold')
    doc.text('MAMMA MIA SALGADOS', 105, 18, { align:'center' })
    doc.setFontSize(11); doc.setFont('helvetica','normal')
    doc.text('Relatório Individual de Desempenho', 105, 28, { align:'center' })
    doc.setFontSize(9)
    const periodoLabel = `Período: 01/${String(mesNum).padStart(2,'0')}/${ano} a ${fim.split('-').reverse().join('/')}`
    doc.text(periodoLabel, 105, 35, { align:'center' })

    doc.setTextColor(...textEscuro)
    doc.setFontSize(10); doc.setFont('helvetica','bold')
    doc.text(alvo.nome, 14, 55)
    doc.setFont('helvetica','normal'); doc.setFontSize(9)
    doc.text(`Emitido em: ${format(new Date(),'dd/MM/yyyy HH:mm')}`, 14, 62)

    const vs = visitas ?? []
    const rs = rotas ?? []
    const as_ = amostras ?? []
    const cs = clientesCarteira ?? []

    const totalV = vs.length
    const km = rs.reduce((s,r)=>s+(r.distancia_total_km??0),0)
    const tempo = vs.reduce((s,v)=>s+(v.tempo_permanencia_min??0),0)
    const kitsSolicitados = as_.reduce((s,a)=>s+(a.quantidade??0),0)
    const amostrasJustificadas = as_.filter(a=>a.status!=='pendente')
    const kitsJustificados = amostrasJustificadas.reduce((s,a)=>s+(a.quantidade??0),0)
    const amostrasAbertas = as_.filter(a=>a.status==='cliente_aberto')
    const kitsAbertos = amostrasAbertas.reduce((s,a)=>s+(a.quantidade??0),0)
    const taxaConvAmostras = kitsSolicitados>0 ? ((kitsAbertos/kitsSolicitados)*100).toFixed(1) : '0'
    const clientesAtivos = cs.filter(c=>c.status==='ativo').length

    const cards = [
      ['Visitas Realizadas', totalV.toString()],
      ['Kits Solicitados', kitsSolicitados.toString()],
      ['Kits Justificados', kitsJustificados.toString()],
      ['Clientes Convertidos', clientesAtivos.toString()],
      ['KM Percorridos', `${km.toFixed(1)} km`],
      ['Taxa Conversão Amostras', `${taxaConvAmostras}%`],
    ]
    doc.setFillColor(...bgCream)
    doc.rect(14, 70, 182, 28, 'F')
    cards.forEach(([l,v], i) => {
      const x = 14 + (i % 3) * 61
      const y = 78 + Math.floor(i/3) * 14
      doc.setFontSize(7); doc.setTextColor(150,140,130); doc.text(l, x+2, y)
      doc.setFontSize(11); doc.setTextColor(...dourado); doc.setFont('helvetica','bold')
      doc.text(v, x+2, y+7)
      doc.setFont('helvetica','normal')
    })

    // ── Visitas Realizadas ──
    tituloSecao('Visitas Realizadas', 108)
    autoTable(doc, {
      startY: 112,
      head: [['Data','Estabelecimento','Cidade','Chegada','Saída','Tipo de Visita']],
      body: vs.length ? vs.map(v=>[
        new Date(v.data).toLocaleDateString('pt-BR'),
        v.nome_estabelecimento, v.cidade,
        v.hora_chegada ?? '—', v.hora_saida ?? '—',
        v.tipo_visita ? v.tipo_visita.replace(/_/g,' ') : '—',
      ]) : [['—','Nenhuma visita no período','—','—','—','—']],
      headStyles: { fillColor: dourado, textColor: [255,255,255], fontSize: 8 },
      bodyStyles: { fontSize: 7.5, textColor: textEscuro },
      alternateRowStyles: { fillColor: bgCream },
      margin: { left:14, right:14 },
    })

    // ── Rotas ──
    let y = (doc as any).lastAutoTable.finalY + 10
    y = tituloSecao('Rotas Calculadas', y)
    autoTable(doc, {
      startY: y + 4,
      head: [['Data','Origem','Distância (km)','Tempo Estimado','Economia (km)','Status']],
      body: rs.length ? rs.map(r=>[
        new Date(r.data).toLocaleDateString('pt-BR'),
        r.origem ?? '—',
        (r.distancia_total_km ?? 0).toFixed(1),
        r.tempo_estimado_min ? `${Math.floor(r.tempo_estimado_min/60)}h${r.tempo_estimado_min%60}min` : '—',
        (r.economia_estimada_km ?? 0).toFixed(1),
        r.status ?? '—',
      ]) : [['—','Nenhuma rota no período','—','—','—','—']],
      headStyles: { fillColor: dourado, textColor: [255,255,255], fontSize: 8 },
      bodyStyles: { fontSize: 7.5, textColor: textEscuro },
      alternateRowStyles: { fillColor: bgCream },
      margin: { left:14, right:14 },
    })

    // ── Amostras Solicitadas ──
    y = (doc as any).lastAutoTable.finalY + 10
    y = tituloSecao('Amostras Solicitadas', y)
    const kitLabel: Record<string,string> = { assado:'Assado', varejo:'Varejo', ambos:'Ambos' }
    const statusLabel: Record<string,string> = { pendente:'Pendente', cliente_aberto:'Cliente Aberto', sem_retorno:'Sem Retorno' }
    autoTable(doc, {
      startY: y + 4,
      head: [['Data','Cliente','Cidade/UF','Kit','Qtd','Status']],
      body: as_.length ? as_.map(a=>[
        new Date(a.data).toLocaleDateString('pt-BR'),
        a.cliente, a.cidade_uf,
        kitLabel[a.kit] ?? a.kit, (a.quantidade ?? 1).toString(),
        statusLabel[a.status] ?? a.status,
      ]) : [['—','Nenhuma amostra no período','—','—','—','—']],
      headStyles: { fillColor: dourado, textColor: [255,255,255], fontSize: 8 },
      bodyStyles: { fontSize: 7.5, textColor: textEscuro },
      alternateRowStyles: { fillColor: bgCream },
      margin: { left:14, right:14 },
    })

    // ── Justificativas de Kits ──
    y = (doc as any).lastAutoTable.finalY + 10
    y = tituloSecao('Justificativas de Kits', y)
    const linhasJustificativas: string[][] = []
    amostrasJustificadas.forEach(a => {
      const kits = Array.isArray(a.justificativas_kit) ? a.justificativas_kit : []
      kits.forEach((k: any, i: number) => {
        if (typeof k === 'string') {
          linhasJustificativas.push([new Date(a.data).toLocaleDateString('pt-BR'), a.cliente, `Kit ${i+1}`, '—', '—', k])
        } else {
          linhasJustificativas.push([
            new Date(a.data).toLocaleDateString('pt-BR'), a.cliente, `Kit ${i+1}`,
            k?.nome ?? '—', k?.cnpj ?? '—', k?.contato ?? '—',
          ])
        }
      })
    })
    autoTable(doc, {
      startY: y + 4,
      head: [['Data','Requisição','Kit','Nome (Razão Social)','CNPJ','Contato']],
      body: linhasJustificativas.length ? linhasJustificativas : [['—','Nenhuma justificativa no período','—','—','—','—']],
      headStyles: { fillColor: dourado, textColor: [255,255,255], fontSize: 8 },
      bodyStyles: { fontSize: 7, textColor: textEscuro },
      alternateRowStyles: { fillColor: bgCream },
      margin: { left:14, right:14 },
    })

    // ── Clientes Cadastrados na Carteira ──
    y = (doc as any).lastAutoTable.finalY + 10
    y = tituloSecao('Clientes Cadastrados na Carteira (no período)', y)
    const statusClienteLabel: Record<string,string> = { ativo:'Ativo', inativo:'Inativo', prospect:'Prospect', perdido:'Perdido' }
    autoTable(doc, {
      startY: y + 4,
      head: [['Cliente','CNPJ','Cidade','Status']],
      body: cs.length ? cs.map(c=>[
        c.nome_empresa, c.cnpj ?? '—', c.cidade ?? '—',
        statusClienteLabel[c.status] ?? c.status,
      ]) : [['—','Nenhum cliente cadastrado no período','—','—']],
      headStyles: { fillColor: dourado, textColor: [255,255,255], fontSize: 8 },
      bodyStyles: { fontSize: 7.5, textColor: textEscuro },
      alternateRowStyles: { fillColor: bgCream },
      margin: { left:14, right:14 },
    })

    const pageCount = (doc as any).internal.getNumberOfPages()
    for (let i=1; i<=pageCount; i++) {
      doc.setPage(i)
      doc.setFillColor(...bgCream)
      doc.rect(0, 284, 210, 13, 'F')
      doc.setFontSize(7); doc.setTextColor(150,140,130)
      doc.text('Mamma Mia Salgados · Documento gerado automaticamente pelo sistema Mamma Rota Inteligente.', 14, 291)
      doc.text(`Página ${i} de ${pageCount}`, 196, 291, { align:'right' })
    }

    doc.save(`Relatorio_${alvo.nome.replace(' ','_')}_${mes}.pdf`)
    setLoading(null)
  }

  async function exportarExcel() {
    setLoading('excel')
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(null); return }

    const [ano, mesNum] = mes.split('-').map(Number)
    const inicio = `${ano}-${String(mesNum).padStart(2,'0')}-01`
    const fim = format(endOfMonth(new Date(ano, mesNum-1)), 'yyyy-MM-dd')

    let query = supabase.from('visitas').select('*, perfis(nome)').gte('data', inicio).lte('data', fim).order('data')

    if (representanteSelecionado === 'eu') {
      query = query.eq('representante_id', user.id)
    } else if (representanteSelecionado !== 'todos') {
      query = query.eq('representante_id', representanteSelecionado)
    }

    const { data: visitas } = await query

    const header = ['Data','Representante','Estabelecimento','Cidade','Chegada','Saída','Permanência (min)','Resultado','GPS']
    const rows = (visitas??[]).map(v=>[
      new Date(v.data).toLocaleDateString('pt-BR'),
      (v as any).perfis?.nome ?? '',
      v.nome_estabelecimento, v.cidade,
      v.hora_chegada ?? '', v.hora_saida ?? '',
      v.tempo_permanencia_min ?? '',
      v.resultado ? v.resultado.replace(/_/g,' ') : '',
      v.checkin_validado ? 'Sim' : 'Não',
    ])

    const csv = [header, ...rows].map(r => r.map(c=>`"${c}"`).join(',')).join('\n')
    const blob = new Blob(['\uFEFF'+csv], { type:'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `Visitas_${representanteSelecionado === 'todos' ? 'Todos' : representanteSelecionado}_${mes}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    setLoading(null)
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-mm-text">📑 Relatórios</h1>
        <p className="text-sm text-mm-text/50">Exportação de dados e relatórios em PDF e Excel</p>
      </div>

      <div className="mm-card mb-6 space-y-4">
        <div>
          <label className="mm-label">Período de Referência</label>
          <input
            type="month"
            className="mm-input w-auto"
            value={mes}
            onChange={e=>setMes(e.target.value)}
          />
        </div>
        {isAdmin && (
          <div>
            <label className="mm-label">Representante</label>
            <select
              className="mm-input w-auto"
              value={representanteSelecionado}
              onChange={e=>setRepresentanteSelecionado(e.target.value)}
            >
              <option value="eu">Eu mesmo</option>
              <option value="todos">Todos (Excel)</option>
              {perfis.map(p => (
                <option key={p.id} value={p.id}>{p.nome}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="space-y-3">
        {[
          { id:'individual', label:'📄 Relatório Individual', desc:'PDF completo: visitas, rotas, amostras solicitadas, justificativas de kits e carteira de clientes', action: gerarRelatorioIndividual },
          { id:'excel', label:'📊 Exportar Excel/CSV', desc:'Planilha com todos os dados do período', action: exportarExcel },
        ].map(b=>(
          <div key={b.id} className="mm-card flex items-center justify-between">
            <div>
              <p className="font-medium text-mm-text text-sm">{b.label}</p>
              <p className="text-xs text-mm-text/50 mt-0.5">{b.desc}</p>
            </div>
            <button
              onClick={b.action}
              disabled={loading !== null}
              className="mm-btn-primary text-sm shrink-0 ml-4 disabled:opacity-60"
            >
              {loading === b.id ? 'Gerando...' : 'Gerar'}
            </button>
          </div>
        ))}
      </div>

      <div className="text-center mt-10 pt-6 border-t border-mm-border">
        <p className="text-xs text-mm-text/30">
          ── Mamma Mia Salgados · Inteligência Operacional ──<br/>
          Relatórios emitidos automaticamente pelo sistema Mamma Rota Inteligente · Versão 1.0
        </p>
        <p className="text-xs text-mm-text/20 mt-1">© 2026 By Thalita Campos — Processos e Automações</p>
      </div>
    </div>
  )
}
