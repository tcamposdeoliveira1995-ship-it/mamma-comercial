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

  // Só "pendente" (kit ainda não entregue) bloqueia esta tela.
  // Depois de "Kit Entregue" a requisição vira lead e sai daqui — o
  // acompanhamento de retorno (Abriu/Sem retorno) passa a ser feito na pasta de leads.
  const pendentes = amostras.filter(a => a.status === 'pendente')

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault()
    setSalvando(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: perfil } = await supabase.from('perfis').select('nome, email').eq('id', user.id).single()

    const payload = { ...form, representante_id: user.id }
    await supabase.from('amostras').insert(payload)

    try {
      await fetch('/api/notificar-amostra', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ record: { ...payload, representante_nome: perfil?.nome ?? '—', representante_email: perfil?.email } }),
      })
    } catch (err) {
      console.error('Erro ao notificar via WhatsApp:', err)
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
    setShowJustificar(false)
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

  async function confirmarItemAtivo() {
    if (kitsForm.some(k => !kitCompleto(k))) {
      setErroJustificativa('Preencha NOME, CNPJ, ENDEREÇO, TEL, CONTATO e OBS de todos os kits antes de confirmar.')
      return
    }
    setSalvandoJustificativa(true)

    // Upload das fotos de fachada (opcional — só envia quem anexou)
    const kitsComFoto: KitJustificativa[] = []
    for (let i = 0; i < kitsForm.length; i++) {
      const file = fotosKit[i]
      if (!file) {
        kitsComFoto.push({ ...kitsForm[i] })
        continue
      }
      const ext = file.name.split('.').pop() ?? 'jpg'
      const path = `${activeId}/entrega-${i}-${Date.now()}.${ext}`
      const { error: uploadError } = await supabase.storage
        .from('amostras-fotos')
        .upload(path, file, { upsert: true })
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

    const update: any = {
      status: activeStatus,
      quantidade: qtdAgora,
      justificativas_kit: kitsComFoto,
    }
    const { error } = await supabase.from('amostras').update(update).eq('id', activeId)
    if (error) {
      setSalvandoJustificativa(false)
      setErroJustificativa(`Erro ao salvar: ${error.message}`)
      return
    }

    // Sobrou quantidade não justificada nesta visita? Cria uma linha "restante"
    // ainda pendente, pronta para ser entregue numa próxima visita.
    if (restante > 0 && amostraAtual) {
      const restanteRow: any = {
        cliente: amostraAtual.cliente,
        cidade_uf: amostraAtual.cidade_uf,
        kit: amostraAtual.kit,
        quantidade: restante,
        data: amostraAtual.data,
        observacoes: amostraAtual.observacoes,
        representante_id: amostraAtual.representante_id,
        status: 'pendente',
        origem_id: activeId,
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
      const { data: perfil } = await supabase.from('perfis').select('nome, email').eq('id', user?.id ?? '').single()
      try {
        await fetch('/api/notificar-kit-entregue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            record: {
              representante_nome: perfil?.nome ?? amostraAtual?.perfis?.nome ?? '—',
              representante_email: perfil?.email,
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
        console.error('Erro ao notificar via WhatsApp:', err)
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

      <div className="mm-card overflow-x-auto">
        {loading ? (
          <p className="text-center py-8 text-mm-text/40">Carregando...</p>
        ) : !amostras.length ? (
          <div className="text-center py-12">
            <p className="text-4xl mb-3">🎁</p>
            <p className="text-mm-text/60">Nenhuma amostra registrada.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-mm-border">
                {['Data','Representante','Cliente','Cidade/UF','Kit','Qtd','Status','Ação'].map(h => (
                  <th key={h} className="text-left py-3 px-3 text-xs font-semibold text-mm-text/50 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {amostras.map(a => (
                <tr key={a.id} className="border-b border-mm-border/50 hover:bg-mm-bg1 transition-colors">
                  <td className="py-3 px-3 text-mm-text/80">{new Date(a.data).toLocaleDateString('pt-BR')}</td>
                  <td className="py-3 px-3 text-mm-text/70">{(a as any).perfis?.nome ?? '—'}</td>
                  <td className="py-3 px-3 font-medium">
                    {a.cliente}
                    {a.origem_id && (
                      <span className="ml-1.5 text-[10px] text-mm-text/40 align-middle">🔁 restante</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-mm-text/70">{a.cidade_uf}</td>
                  <td className="py-3 px-3">{KitLabels[a.kit]}</td>
                  <td className="py-3 px-3 text-center">{a.quantidade}</td>
                  <td className="py-3 px-3">
                    <span className={`px-2 py-1 rounded-lg text-xs font-medium ${StatusColors[a.status]}`}>
                      {StatusLabels[a.status]}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    {a.status === 'pendente' ? (
                      <span className="text-xs text-mm-text/40">Use "Justificar Requisições"</span>
                    ) : Array.isArray(a.justificativas_kit) && a.justificativas_kit.length > 0 ? (
                      <button
                        onClick={() => setVerJustificativas(a)}
                        className="text-xs px-2 py-1 rounded bg-mm-bg1 text-mm-gold-dk border border-mm-border hover:bg-mm-border/40 transition-colors"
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
                    ? `${pendentes.length} requisição${pendentes.length > 1 ? 'ões' : ''} aguardando entrega do kit.`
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
                          Aguardando entrega do kit
                        </p>
                      </div>
                      {activeId !== a.id && (
                        <div className="flex gap-1 shrink-0">
                          <button
                            onClick={() => escolherStatusItem(a, 'kit_entregue')}
                            className="text-xs px-2 py-1 rounded bg-purple-100 text-purple-800 hover:bg-purple-200 transition-colors"
                          >
                            📦 Kit entregue
                          </button>
                        </div>
                      )}
                    </div>

                    {activeId === a.id && (
                      <div className="mt-4 space-y-4 border-t border-mm-border pt-4">
                        <p className="text-xs font-semibold text-mm-text/60 uppercase tracking-wide">
                          📦 Justificar — Kit Entregue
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
                                <label className="mm-label">Foto da Fachada do Local (opcional)</label>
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
