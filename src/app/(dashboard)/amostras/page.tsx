'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

const KitLabels: Record<string, string> = {
  assado: '🥐 Assado',
  varejo: '🛒 Varejo',
  ambos: '🎁 Ambos',
}

const StatusLabels: Record<string, string> = {
  pendente: 'Pendente',
  kit_entregue: 'Kit Entregue',
  cliente_aberto: 'Cliente Aberto',
  sem_retorno: 'Sem Retorno',
}

const StatusColors: Record<string, string> = {
  pendente: 'bg-yellow-100 text-yellow-800',
  kit_entregue: 'bg-purple-100 text-purple-800',
  cliente_aberto: 'bg-green-100 text-green-800',
  sem_retorno: 'bg-red-100 text-red-800',
}

type KitJustificativa = {
  nome: string
  cnpj: string
  endereco: string
  tel: string
  contato: string
  obs: string
  fotoFachadaUrl: string
}

function kitVazio(): KitJustificativa {
  return { nome: '', cnpj: '', endereco: '', tel: '', contato: '', obs: '', fotoFachadaUrl: '' }
}

function kitCompleto(k: KitJustificativa) {
  return !!(k.nome.trim() && k.cnpj.trim() && k.endereco.trim() && k.tel.trim() && k.contato.trim() && k.obs.trim())
}

export default function AmostrasPage() {
  const [amostras, setAmostras] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [form, setForm] = useState({
    cliente: '', cidade_uf: '', kit: 'assado', quantidade: 1,
    data: new Date().toISOString().split('T')[0], observacoes: '',
  })

  // Tela de Justificar Requisições (bloqueante enquanto houver pendência)
  const [showJustificar, setShowJustificar] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [activeStatus, setActiveStatus] = useState<string>('')
  const [activeOrigStatus, setActiveOrigStatus] = useState<string>('')
  const [activeQuantidadeTotal, setActiveQuantidadeTotal] = useState<number>(1)
  const [qtdAgora, setQtdAgora] = useState<number>(1)
  const [kitsForm, setKitsForm] = useState<KitJustificativa[]>([])
  const [fotosKit, setFotosKit] = useState<(File | null)[]>([])
  const [erroJustificativa, setErroJustificativa] = useState('')
  const [salvandoJustificativa, setSalvandoJustificativa] = useState(false)

  // Visualização de justificativas já registradas
  const [verJustificativas, setVerJustificativas] = useState<any | null>(null)

  const supabase = createClient()

  async function carregar() {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: perfil } = await supabase.from('perfis').select('perfil').eq('id', user.id).single()
    const isAdmin = ['admin','gerente','diretoria'].includes(perfil?.perfil ?? '')

    let q = supabase.from('amostras').select('*, perfis(nome)').order('criado_em', { ascending: false })
    if (!isAdmin) q = q.eq('representante_id', user.id)
    const { data } = await q
    setAmostras(data ?? [])
    setLoading(false)
  }

  useEffect(() => { carregar() }, [])

  const pendentes = amostras.filter(a => a.status === 'pendente' || a.status === 'kit_entregue')
  const clientesAbertos = amostras.filter(a => a.status === 'cliente_aberto')
  const semRetornoLista = amostras.filter(a => a.status === 'sem_retorno')

  // Iniciais para o "avatar" do representante na tabela (ex: "Edson Munhoz" → "EM")
  function iniciais(nome?: string) {
    if (!nome) return '—'
    const partes = nome.trim().split(/\s+/)
    return ((partes[0]?.[0] ?? '') + (partes[1]?.[0] ?? '')).toUpperCase()
  }

  // Dias entre duas datas (só a parte de data, sem hora, pra não variar por fuso)
  function diasEntre(inicio: string, fim: string) {
    const a = new Date(inicio.split('T')[0] + 'T00:00:00')
    const b = new Date(fim.split('T')[0] + 'T00:00:00')
    return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86400000))
  }

  const hojeStr = new Date().toISOString().split('T')[0]

  // Texto + cor do contador de dias, dependendo do status da requisição
  function infoDias(a: any) {
    if (a.status === 'cliente_aberto') {
      const dias = diasEntre(a.data, a.data_abertura_cliente ?? hojeStr)
      return { texto: `Abriu em ${dias}d`, pill: 'bg-green-100 text-green-700' }
    }
    if (a.status === 'sem_retorno') {
      return { texto: `${diasEntre(a.data, a.atualizado_em ?? hojeStr)}d até encerrar`, pill: 'bg-mm-bg1 text-mm-text/50' }
    }
    const dias = diasEntre(a.data, hojeStr)
    if (dias >= 2) return { texto: `${dias} dia${dias === 1 ? '' : 's'}`, pill: 'bg-red-100 text-red-700 font-semibold' }
    return { texto: `${dias} dia${dias === 1 ? '' : 's'}`, pill: 'bg-mm-bg1 text-mm-text/60' }
  }

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault()
    setSalvando(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: perfil } = await supabase.from('perfis').select('nome').eq('id', user.id).single()

    const payload = { ...form, representante_id: user.id }
    await supabase.from('amostras').insert(payload)

    try {
      await fetch('/api/telegram-amostra', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ record: { ...payload, representante_nome: perfil?.nome ?? '—' } }),
      })
    } catch (err) {
      console.error('Telegram error:', err)
    }

    setSalvando(false)
    setShowForm(false)
    setForm({ cliente:'', cidade_uf:'', kit:'assado', quantidade:1, data: new Date().toISOString().split('T')[0], observacoes:'' })
    carregar()
  }

  function abrirTelaJustificar() {
    setShowJustificar(true)
    setActiveId(null)
    setActiveStatus('')
    setActiveOrigStatus('')
    setKitsForm([])
    setFotosKit([])
    setErroJustificativa('')
  }

  function fecharTelaJustificar() {
    // O botão fecha a tela a qualquer momento — pendências continuam
    // visíveis (badge no botão "Justificar Requisições") sem travar a UI.
    setShowJustificar(false)
    cancelarItemAtivo()
  }

  function escolherStatusItem(amostra: any, status: string) {
    const total = amostra.quantidade ?? 1
    setActiveId(amostra.id)
    setActiveStatus(status)
    setActiveOrigStatus(amostra.status)
    setActiveQuantidadeTotal(total)
    setQtdAgora(total)
    setKitsForm(Array.from({ length: total }, () => kitVazio()))
    setFotosKit(Array.from({ length: total }, () => null))
    setErroJustificativa('')
  }

  function cancelarItemAtivo() {
    setActiveId(null)
    setActiveStatus('')
    setActiveOrigStatus('')
    setActiveQuantidadeTotal(1)
    setQtdAgora(1)
    setKitsForm([])
    setFotosKit([])
    setErroJustificativa('')
  }

  function atualizarQtdAgora(valorRaw: number) {
    const valor = Math.min(Math.max(Math.round(valorRaw) || 1, 1), activeQuantidadeTotal)
    setQtdAgora(valor)
    setKitsForm(prev => {
      if (valor === prev.length) return prev
      if (valor < prev.length) return prev.slice(0, valor)
      return [...prev, ...Array.from({ length: valor - prev.length }, () => kitVazio())]
    })
    setFotosKit(prev => {
      if (valor === prev.length) return prev
      if (valor < prev.length) return prev.slice(0, valor)
      return [...prev, ...Array.from({ length: valor - prev.length }, () => null)]
    })
  }

  function atualizarCampoKit(index: number, campo: keyof KitJustificativa, valor: string) {
    setKitsForm(prev => prev.map((k, i) => i === index ? { ...k, [campo]: valor } : k))
  }

  function atualizarFotoKit(index: number, file: File | null) {
    setFotosKit(prev => prev.map((f, i) => i === index ? file : f))
  }

  // Toda amostra justificada (kit efetivamente entregue) vira um prospect
  // na carteira do representante. Um kit já lançado (mesmo CNPJ + mesmo
  // representante) não gera duplicata.
  async function criarProspectsDaAmostra(kits: KitJustificativa[], amostraAtual: any) {
    const [cidade, estado] = (amostraAtual?.cidade_uf ?? '').split('/').map((s: string) => s.trim())
    for (const k of kits) {
      const cnpj = k.cnpj.trim()
      if (!cnpj) continue
      const { data: existente } = await supabase
        .from('carteira_clientes')
        .select('id')
        .eq('representante_id', amostraAtual.representante_id)
        .eq('cnpj', cnpj)
        .maybeSingle()
      if (existente) continue

      await supabase.from('carteira_clientes').insert({
        representante_id: amostraAtual.representante_id,
        nome_empresa: k.nome.trim() || amostraAtual.cliente,
        cnpj,
        telefone: k.tel.trim() || null,
        cidade: cidade || null,
        estado: estado || null,
        status: 'prospect',
        observacoes: `Prospect gerado automaticamente a partir da amostra justificada (${KitLabels[amostraAtual.kit] ?? amostraAtual.kit}). Contato: ${k.contato || '—'}.${k.obs ? ' Obs: ' + k.obs : ''}`,
        criado_por: amostraAtual.representante_id,
      })
    }
  }

  async function confirmarItemAtivo() {
    if (kitsForm.some(k => !kitCompleto(k))) {
      setErroJustificativa('Preencha NOME, CNPJ, ENDEREÇO, TEL, CONTATO e OBS de todos os kits antes de confirmar.')
      return
    }
    if (fotosKit.some(f => !f)) {
      setErroJustificativa('Anexe a foto da fachada do local em todos os kits antes de confirmar.')
      return
    }
    setSalvandoJustificativa(true)

    // Upload das fotos de fachada
    const kitsComFoto: KitJustificativa[] = []
    for (let i = 0; i < kitsForm.length; i++) {
      const file = fotosKit[i]
      const ext = file?.name.split('.').pop() ?? 'jpg'
      const path = `${activeId}/${activeOrigStatus === 'pendente' ? 'entrega' : 'retorno'}-${i}-${Date.now()}.${ext}`
      const { error: uploadError } = await supabase.storage
        .from('amostras-fotos')
        .upload(path, file as File, { upsert: true })
      if (uploadError) {
        setSalvandoJustificativa(false)
        setErroJustificativa(`Erro ao enviar foto do Kit ${i + 1}: ${uploadError.message}`)
        return
      }
      const { data: urlData } = supabase.storage.from('amostras-fotos').getPublicUrl(path)
      kitsComFoto.push({ ...kitsForm[i], fotoFachadaUrl: urlData.publicUrl })
    }

    const amostraAtual = amostras.find(x => x.id === activeId)
    const restante = activeQuantidadeTotal - qtdAgora

    const update: any = { status: activeStatus, quantidade: qtdAgora }
    if (activeOrigStatus === 'pendente') {
      // 1ª etapa: justificativa da entrega do kit
      update.justificativas_kit = kitsComFoto
    } else {
      // 2ª etapa: justificativa do retorno do cliente (Abriu / Sem retorno)
      update.justificativas_retorno = kitsComFoto
    }
    if (activeStatus === 'cliente_aberto') {
      update.cliente_aberto = true
      update.data_abertura_cliente = new Date().toISOString().split('T')[0]
    }
    const { error } = await supabase.from('amostras').update(update).eq('id', activeId)
    if (error) {
      setSalvandoJustificativa(false)
      setErroJustificativa(`Erro ao salvar: ${error.message}`)
      return
    }

    // Amostra justificada (entrega do kit confirmada) → vira prospect na
    // carteira do representante.
    if (activeOrigStatus === 'pendente' && amostraAtual) {
      await criarProspectsDaAmostra(kitsComFoto, amostraAtual)
    }

    // Sobrou quantidade não justificada nesta visita? Cria uma linha "restante"
    // com o que faltou, voltando para a etapa anterior, pronta para a próxima visita.
    if (restante > 0 && amostraAtual) {
      const restanteRow: any = {
        cliente: amostraAtual.cliente,
        cidade_uf: amostraAtual.cidade_uf,
        kit: amostraAtual.kit,
        quantidade: restante,
        data: amostraAtual.data,
        observacoes: amostraAtual.observacoes,
        representante_id: amostraAtual.representante_id,
        status: activeOrigStatus,
        origem_id: activeId,
      }
      // Na etapa de retorno, os kits que ainda não tiveram retorno mantêm
      // os dados de entrega já registrados (para não perder essa informação).
      if (activeOrigStatus === 'kit_entregue' && Array.isArray(amostraAtual.justificativas_kit)) {
        restanteRow.justificativas_kit = amostraAtual.justificativas_kit.slice(qtdAgora)
      }
      const { error: restanteError } = await supabase.from('amostras').insert(restanteRow)
      if (restanteError) {
        setSalvandoJustificativa(false)
        setErroJustificativa(`Justificativa salva, mas houve erro ao criar o restante (${restante} kit${restante > 1 ? 's' : ''}): ${restanteError.message}`)
        return
      }
    }

    setSalvandoJustificativa(false)

    if (activeStatus === 'kit_entregue') {
      const { data: { user } } = await supabase.auth.getUser()
      const { data: perfil } = await supabase.from('perfis').select('nome').eq('id', user?.id ?? '').single()
      try {
        await fetch('/api/telegram-kit-entregue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            record: {
              representante_nome: perfil?.nome ?? amostraAtual?.perfis?.nome ?? '—',
              cliente: amostraAtual?.cliente,
              cidade_uf: amostraAtual?.cidade_uf,
              kit: amostraAtual?.kit,
              quantidade: qtdAgora,
              data: amostraAtual?.data,
              kits: kitsComFoto,
            },
          }),
        })
      } catch (err) {
        console.error('Telegram kit entregue error:', err)
      }
    }

    cancelarItemAtivo()
    await carregar()
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-mm-text">🎁 Amostras Comerciais</h1>
          <p className="text-sm text-mm-text/50">Requisição e acompanhamento de amostras</p>
        </div>
        <div className="flex gap-2">
          <button onClick={abrirTelaJustificar} className="relative text-sm px-4 py-2 rounded-lg border border-mm-border text-mm-text hover:bg-mm-bg1 transition-colors">
            📋 Justificar Requisições
            {pendentes.length > 0 && (
              <span className="absolute -top-2 -right-2 bg-red-600 text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center">
                {pendentes.length}
              </span>
            )}
          </button>
          <button onClick={() => setShowForm(!showForm)} className="mm-btn-primary text-sm">
            {showForm ? 'Cancelar' : '+ Nova Requisição'}
          </button>
        </div>
      </div>

      {/* ── Contadores ── */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Aguardando Justificativa', value: pendentes.length,        cor: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-300', badge: 'bg-amber-100', icon: '⏳' },
          { label: 'Cliente Aberto',           value: clientesAbertos.length,  cor: 'text-green-700', bg: 'bg-green-50', border: 'border-green-300', badge: 'bg-green-100', icon: '✅' },
          { label: 'Sem Retorno',              value: semRetornoLista.length,  cor: 'text-red-700',   bg: 'bg-red-50',   border: 'border-red-300',   badge: 'bg-red-100',   icon: '❌' },
        ].map(c => (
          <div key={c.label} className={`mm-card flex items-center gap-4 ${c.bg} border-l-4 ${c.border}`}>
            <span className={`w-11 h-11 rounded-full flex items-center justify-center text-lg shrink-0 ${c.badge}`}>
              {c.icon}
            </span>
            <div>
              <p className={`text-2xl font-semibold leading-tight ${c.cor}`}>{c.value}</p>
              <p className="text-xs text-mm-text/60">{c.label}</p>
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <form onSubmit={handleSalvar} className="mm-card mb-6 grid grid-cols-2 gap-4">
          <p className="col-span-2 mm-section-title">Nova Requisição de Amostra</p>
          <div className="col-span-2">
            <label className="mm-label">Cliente *</label>
            <input className="mm-input" value={form.cliente} onChange={e=>setForm(f=>({...f,cliente:e.target.value}))} required />
          </div>
          <div>
            <label className="mm-label">Cidade / UF *</label>
            <input className="mm-input" placeholder="Ex: Carapicuíba/SP" value={form.cidade_uf} onChange={e=>setForm(f=>({...f,cidade_uf:e.target.value}))} required />
          </div>
          <div>
            <label className="mm-label">Data *</label>
            <input type="date" className="mm-input" value={form.data} onChange={e=>setForm(f=>({...f,data:e.target.value}))} required />
          </div>
          <div>
            <label className="mm-label">Kit Solicitado *</label>
            <select className="mm-input" value={form.kit} onChange={e=>setForm(f=>({...f,kit:e.target.value}))}>
              <option value="assado">🥐 Assado</option>
              <option value="varejo">🛒 Varejo</option>
            </select>
          </div>
          <div>
            <label className="mm-label">Quantidade *</label>
            <input type="number" min={1} className="mm-input" value={form.quantidade} onChange={e=>setForm(f=>({...f,quantidade:Number(e.target.value)}))} required />
          </div>
          <div className="col-span-2">
            <label className="mm-label">Observações</label>
            <textarea className="mm-input" rows={2} value={form.observacoes} onChange={e=>setForm(f=>({...f,observacoes:e.target.value}))} />
          </div>
          <div className="col-span-2">
            <button type="submit" disabled={salvando} className="mm-btn-primary disabled:opacity-60">
              {salvando ? 'Salvando...' : '💾 Salvar Requisição'}
            </button>
          </div>
        </form>
      )}

      <div className="mm-card overflow-x-auto p-0">
        {loading ? (
          <p className="text-center py-8 text-mm-text/40">Carregando...</p>
        ) : !amostras.length ? (
          <div className="text-center py-12">
            <p className="text-4xl mb-3">🎁</p>
            <p className="text-mm-text/60">Nenhuma amostra registrada.</p>
          </div>
        ) : (
          <table className="w-full min-w-[980px] text-sm border-separate border-spacing-0">
            <thead>
              <tr>
                {['Data','Dias','Representante','Cliente','Cidade/UF','Kit','Qtd','Status','Ação'].map(h => (
                  <th key={h} className="text-left py-3 px-4 text-[11px] font-semibold text-mm-text/50 uppercase tracking-wide bg-mm-bg1 border-b border-mm-border first:rounded-tl-xl last:rounded-tr-xl">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {amostras.map(a => (
                <tr key={a.id} className="hover:bg-mm-gold-lt/40 transition-colors">
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle text-mm-text/80 whitespace-nowrap">
                    {new Date(a.data).toLocaleDateString('pt-BR')}
                  </td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle whitespace-nowrap">
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs ${infoDias(a).pill}`}>
                      {infoDias(a).texto}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-mm-gold-lt text-mm-gold-dk text-[10px] font-semibold flex items-center justify-center shrink-0">
                        {iniciais((a as any).perfis?.nome)}
                      </span>
                      <span className="text-xs text-mm-text/70 whitespace-nowrap">{(a as any).perfis?.nome ?? '—'}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle max-w-[200px]">
                    <p className="font-medium text-mm-text truncate" title={a.cliente}>{a.cliente}</p>
                    {a.origem_id && (
                      <span className="text-[10px] text-mm-text/40">🔁 restante</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle text-mm-text/70 whitespace-nowrap">{a.cidade_uf}</td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle whitespace-nowrap">{KitLabels[a.kit]}</td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle text-center">{a.quantidade}</td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle">
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${StatusColors[a.status]}`}>
                      {StatusLabels[a.status]}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle">
                    {a.status === 'pendente' || a.status === 'kit_entregue' ? (
                      <span className="text-xs text-mm-text/40 whitespace-nowrap">Use "Justificar"</span>
                    ) : Array.isArray(a.justificativas_kit) && a.justificativas_kit.length > 0 ? (
                      <button
                        onClick={() => setVerJustificativas(a)}
                        className="text-xs px-2.5 py-1.5 rounded-md bg-mm-bg1 text-mm-gold-dk border border-mm-border hover:bg-mm-border/40 transition-colors whitespace-nowrap"
                      >
                        📋 Ver justificativas
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Tela: Justificar Requisições — bloqueada enquanto houver pendência não justificada */}
      {showJustificar && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-mm-bg2 border border-mm-border rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-5 border-b border-mm-border flex items-start justify-between">
              <div>
                <p className="mm-section-title">📋 Justificar Requisições</p>
                <p className="text-xs text-mm-text/50 mt-1">
                  {pendentes.length > 0
                    ? `${pendentes.length} requisição${pendentes.length > 1 ? 'ões' : ''} aguardando entrega e/ou retorno do cliente.`
                    : 'Tudo justificado.'}
                </p>
              </div>
              <button
                onClick={fecharTelaJustificar}
                title="Fechar"
                className="text-sm px-3 py-1.5 rounded-lg border border-mm-border text-mm-text/70 hover:bg-mm-bg1 transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4">
              {pendentes.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-3xl mb-2">✅</p>
                  <p className="text-mm-text/60 text-sm">Nenhuma requisição pendente de justificativa.</p>
                </div>
              ) : (
                pendentes.map(a => (
                  <div key={a.id} className="border border-mm-border rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-mm-text">
                          {a.cliente}
                          {a.origem_id && (
                            <span className="ml-1.5 text-[10px] text-mm-text/40 align-middle">🔁 restante</span>
                          )}
                        </p>
                        <p className="text-xs text-mm-text/50">
                          {a.cidade_uf} · {a.perfis?.nome ?? '—'} · {new Date(a.data).toLocaleDateString('pt-BR')} · {a.quantidade} kit{a.quantidade > 1 ? 's' : ''} {KitLabels[a.kit]}
                        </p>
                        <p className="text-[10px] uppercase tracking-wide text-mm-text/40 mt-1">
                          {a.status === 'pendente' ? 'Aguardando entrega do kit' : 'Kit entregue · aguardando retorno do cliente'}
                        </p>
                      </div>
                      {activeId !== a.id && (
                        <div className="flex gap-1 shrink-0">
                          {a.status === 'pendente' ? (
                            <button
                              onClick={() => escolherStatusItem(a, 'kit_entregue')}
                              className="text-xs px-2 py-1 rounded bg-purple-100 text-purple-800 hover:bg-purple-200 transition-colors"
                            >
                              📦 Kit entregue
                            </button>
                          ) : (
                            <>
                              <button
                                onClick={() => escolherStatusItem(a, 'cliente_aberto')}
                                className="text-xs px-2 py-1 rounded bg-green-100 text-green-800 hover:bg-green-200 transition-colors"
                              >
                                ✅ Abriu
                              </button>
                              <button
                                onClick={() => escolherStatusItem(a, 'sem_retorno')}
                                className="text-xs px-2 py-1 rounded bg-red-100 text-red-800 hover:bg-red-200 transition-colors"
                              >
                                ❌ Sem retorno
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {activeId === a.id && (
                      <div className="mt-4 space-y-4 border-t border-mm-border pt-4">
                        <p className="text-xs font-semibold text-mm-text/60 uppercase tracking-wide">
                          {activeStatus === 'kit_entregue'
                            ? '📦 Justificar — Kit Entregue'
                            : activeStatus === 'cliente_aberto'
                            ? '✅ Justificar — Cliente Aberto'
                            : '❌ Justificar — Sem Retorno'}
                        </p>
                        {activeQuantidadeTotal > 1 && (
                          <div className="bg-mm-bg1 rounded-lg p-3 border border-mm-border">
                            <label className="mm-label">Quantos kits está justificando nesta visita?</label>
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min={1}
                                max={activeQuantidadeTotal}
                                className="mm-input w-24"
                                value={qtdAgora}
                                onChange={e => atualizarQtdAgora(Number(e.target.value))}
                              />
                              <span className="text-xs text-mm-text/50">de {activeQuantidadeTotal} kit{activeQuantidadeTotal > 1 ? 's' : ''}</span>
                            </div>
                            {qtdAgora < activeQuantidadeTotal && (
                              <p className="text-xs text-mm-gold-dk mt-1">
                                Os {activeQuantidadeTotal - qtdAgora} kit{activeQuantidadeTotal - qtdAgora > 1 ? 's' : ''} restante{activeQuantidadeTotal - qtdAgora > 1 ? 's' : ''} ficará{activeQuantidadeTotal - qtdAgora > 1 ? 'ão' : ''} pendente{activeQuantidadeTotal - qtdAgora > 1 ? 's' : ''} para a próxima visita.
                              </p>
                            )}
                          </div>
                        )}
                        {kitsForm.map((k, i) => (
                          <div key={i} className="bg-mm-bg1 rounded-lg p-3 border border-mm-border space-y-2">
                            <p className="text-xs text-mm-text/50 font-medium">Kit {i + 1} de {kitsForm.length}</p>
                            <div className="grid grid-cols-2 gap-2">
                              <div className="col-span-2">
                                <label className="mm-label">Nome (Razão Social) *</label>
                                <input className="mm-input" value={k.nome} onChange={e => atualizarCampoKit(i, 'nome', e.target.value)} />
                              </div>
                              <div>
                                <label className="mm-label">CNPJ *</label>
                                <input className="mm-input" value={k.cnpj} onChange={e => atualizarCampoKit(i, 'cnpj', e.target.value)} placeholder="00.000.000/0000-00" />
                              </div>
                              <div>
                                <label className="mm-label">Tel *</label>
                                <input className="mm-input" value={k.tel} onChange={e => atualizarCampoKit(i, 'tel', e.target.value)} />
                              </div>
                              <div className="col-span-2">
                                <label className="mm-label">Endereço *</label>
                                <input className="mm-input" value={k.endereco} onChange={e => atualizarCampoKit(i, 'endereco', e.target.value)} />
                              </div>
                              <div className="col-span-2">
                                <label className="mm-label">Contato *</label>
                                <input className="mm-input" value={k.contato} onChange={e => atualizarCampoKit(i, 'contato', e.target.value)} placeholder="Nome de quem recebeu" />
                              </div>
                              <div className="col-span-2">
                                <label className="mm-label">Obs *</label>
                                <textarea className="mm-input" rows={2} value={k.obs} onChange={e => atualizarCampoKit(i, 'obs', e.target.value)} />
                              </div>
                              <div className="col-span-2">
                                <label className="mm-label">Foto da Fachada do Local *</label>
                                <input
                                  type="file"
                                  accept="image/*"
                                  capture="environment"
                                  className="mm-input"
                                  onChange={e => atualizarFotoKit(i, e.target.files?.[0] ?? null)}
                                />
                                {fotosKit[i] && (
                                  <img
                                    src={URL.createObjectURL(fotosKit[i] as File)}
                                    alt="Prévia da fachada"
                                    className="mt-2 h-24 rounded-lg border border-mm-border object-cover"
                                  />
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                        {erroJustificativa && (
                          <p className="text-xs text-red-600">{erroJustificativa}</p>
                        )}
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={cancelarItemAtivo}
                            className="text-sm px-4 py-2 rounded-lg border border-mm-border text-mm-text/70 hover:bg-mm-bg1 transition-colors"
                          >
                            Voltar
                          </button>
                          <button
                            onClick={confirmarItemAtivo}
                            disabled={salvandoJustificativa}
                            className="mm-btn-primary text-sm disabled:opacity-60"
                          >
                            {salvandoJustificativa ? 'Salvando...' : 'Confirmar'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: visualizar justificativas já registradas */}
      {verJustificativas && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-mm-bg2 border border-mm-border rounded-xl w-full max-w-lg max-h-[85vh] overflow-y-auto">
            <div className="p-5 border-b border-mm-border">
              <p className="mm-section-title">📋 Justificativas dos Kits</p>
              <p className="text-xs text-mm-text/50 mt-1">
                {verJustificativas.cliente} · {verJustificativas.quantidade} kit{verJustificativas.quantidade > 1 ? 's' : ''} {KitLabels[verJustificativas.kit]}
              </p>
            </div>
            <div className="p-5 space-y-4">
              <div className="space-y-3">
                <p className="text-xs font-semibold text-mm-text/60 uppercase tracking-wide">📦 Entrega do Kit</p>
                {(verJustificativas.justificativas_kit ?? []).length === 0 ? (
                  <p className="text-xs text-mm-text/40">Ainda não justificado.</p>
                ) : (
                  (verJustificativas.justificativas_kit ?? []).map((j: any, i: number) => (
                    <div key={i} className="bg-mm-bg1 rounded-lg p-3 border border-mm-border space-y-1">
                      <p className="text-xs text-mm-text/50 mb-1">Kit {i + 1}</p>
                      {typeof j === 'string' ? (
                        <p className="text-sm text-mm-text">{j}</p>
                      ) : (
                        <div className="text-sm text-mm-text space-y-0.5">
                          <p><span className="text-mm-text/50">Nome (Razão Social):</span> {j.nome || '—'}</p>
                          <p><span className="text-mm-text/50">CNPJ:</span> {j.cnpj || '—'}</p>
                          <p><span className="text-mm-text/50">Endereço:</span> {j.endereco || '—'}</p>
                          <p><span className="text-mm-text/50">Tel:</span> {j.tel || '—'}</p>
                          <p><span className="text-mm-text/50">Contato:</span> {j.contato || '—'}</p>
                          <p><span className="text-mm-text/50">Obs:</span> {j.obs || '—'}</p>
                          {j.fotoFachadaUrl && (
                            <a href={j.fotoFachadaUrl} target="_blank" rel="noreferrer" className="block mt-2">
                              <img src={j.fotoFachadaUrl} alt="Fachada do local" className="h-28 rounded-lg border border-mm-border object-cover" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {Array.isArray(verJustificativas.justificativas_retorno) && verJustificativas.justificativas_retorno.length > 0 && (
                <div className="space-y-3 border-t border-mm-border pt-4">
                  <p className="text-xs font-semibold text-mm-text/60 uppercase tracking-wide">
                    {verJustificativas.status === 'cliente_aberto' ? '✅ Retorno — Cliente Aberto' : '❌ Retorno — Sem Retorno'}
                  </p>
                  {verJustificativas.justificativas_retorno.map((j: any, i: number) => (
                    <div key={i} className="bg-mm-bg1 rounded-lg p-3 border border-mm-border space-y-1">
                      <p className="text-xs text-mm-text/50 mb-1">Kit {i + 1}</p>
                      {typeof j === 'string' ? (
                        <p className="text-sm text-mm-text">{j}</p>
                      ) : (
                        <div className="text-sm text-mm-text space-y-0.5">
                          <p><span className="text-mm-text/50">Nome (Razão Social):</span> {j.nome || '—'}</p>
                          <p><span className="text-mm-text/50">CNPJ:</span> {j.cnpj || '—'}</p>
                          <p><span className="text-mm-text/50">Endereço:</span> {j.endereco || '—'}</p>
                          <p><span className="text-mm-text/50">Tel:</span> {j.tel || '—'}</p>
                          <p><span className="text-mm-text/50">Contato:</span> {j.contato || '—'}</p>
                          <p><span className="text-mm-text/50">Obs:</span> {j.obs || '—'}</p>
                          {j.fotoFachadaUrl && (
                            <a href={j.fotoFachadaUrl} target="_blank" rel="noreferrer" className="block mt-2">
                              <img src={j.fotoFachadaUrl} alt="Fachada do local" className="h-28 rounded-lg border border-mm-border object-cover" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="p-5 border-t border-mm-border flex justify-end">
              <button
                onClick={() => setVerJustificativas(null)}
                className="text-sm px-4 py-2 rounded-lg border border-mm-border text-mm-text/70 hover:bg-mm-bg1 transition-colors"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
