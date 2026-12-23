'use client'

import { useState, useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { TipoVisita, TipoVisitaLabels, TipoVisitaBadgeColor } from '@/types'
import Badge from '@/components/ui/Badge'

type BadgeVariant = 'info' | 'warning' | 'danger' | 'success' | 'gold'

const tipoVariant: Record<TipoVisita, BadgeVariant> = {
  prospect:             'info',
  prospect_concorrente: 'warning',
  cliente_ativo_mix:    'success',
  cliente_inativo:      'warning',
  reclamacao:           'danger',
  treinamento:          'gold',
}

const tipoEmoji: Record<TipoVisita, string> = {
  prospect:             '🔵',
  prospect_concorrente: '🟣',
  cliente_ativo_mix:    '🟢',
  cliente_inativo:      '🟡',
  reclamacao:           '🔴',
  treinamento:          '⭐',
}

// Amostra "justificada" = já saiu do status inicial 'pendente' (mesmo critério de /amostras).
// Cada uma dessas entra no histórico como se fosse uma visita.
const amostraStatusLabel: Record<string, string> = {
  kit_entregue: '📦 Kit Entregue',
  cliente_aberto: '✅ Cliente Aberto',
  sem_retorno: '❌ Sem Retorno',
}
const amostraStatusPill: Record<string, string> = {
  kit_entregue: 'bg-purple-100 text-purple-700',
  cliente_aberto: 'bg-green-100 text-green-700',
  sem_retorno: 'bg-red-100 text-red-700',
}

function primeiraFotoAmostra(a: any): string | null {
  const listas = [a.justificativas_retorno, a.justificativas_kit]
  for (const lista of listas) {
    if (!Array.isArray(lista)) continue
    const comFoto = lista.find((j: any) => j && typeof j === 'object' && j.fotoFachadaUrl)
    if (comFoto) return comFoto.fotoFachadaUrl
  }
  return null
}

// Iniciais para o "avatar" do representante (ex: "Edson Munhoz" → "EM")
function iniciais(nome?: string) {
  if (!nome) return '—'
  const partes = nome.trim().split(/\s+/)
  return ((partes[0]?.[0] ?? '') + (partes[1]?.[0] ?? '')).toUpperCase()
}

const formInicial = {
  nome_estabelecimento: '',
  cidade: '',
  data: new Date().toISOString().split('T')[0],
  hora_chegada: '',
  hora_saida: '',
  contato: '',
  cargo_contato: '',
  telefone: '',
  observacoes: '',
  tipo_visita: '' as TipoVisita | '',
  justificativa_kit: '',
  data_retorno: '',
}

export default function VisitasPage() {
  const [eventos, setEventos] = useState<any[]>([])
  const [isGerente, setIsGerente] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(formInicial)
  const [checkin, setCheckin] = useState<{ lat: number; lng: number; hora: string } | null>(null)
  const [checkout, setCheckout] = useState<string | null>(null)
  const [gpsLoading, setGpsLoading] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [fotoFile, setFotoFile] = useState<File | null>(null)
  const [fotoPreview, setFotoPreview] = useState<string | null>(null)
  const [uploadingFoto, setUploadingFoto] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const supabase = createClient()

  useEffect(() => { carregarVisitas() }, [])

  async function carregarVisitas() {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: perfil } = await supabase.from('perfis').select('perfil').eq('id', user.id).single()
    const gerente = ['gerente', 'admin', 'diretoria'].includes(perfil?.perfil ?? '')
    setIsGerente(gerente)

    let qVisitas = supabase.from('visitas').select('*, perfis(nome)').order('data', { ascending: false }).limit(100)
    let qAmostras = supabase.from('amostras').select('*, perfis(nome)').neq('status', 'pendente').order('data', { ascending: false }).limit(100)
    if (!gerente) {
      qVisitas = qVisitas.eq('representante_id', user.id)
      qAmostras = qAmostras.eq('representante_id', user.id)
    }
    const [{ data: visitasData }, { data: amostrasData }] = await Promise.all([qVisitas, qAmostras])

    // Histórico unificado: cada visita registrada + cada amostra já justificada
    // (kit entregue / cliente aberto / sem retorno) entra como um evento, mesmo
    // formato, ordenado por data.
    const eventosVisita = (visitasData ?? []).map((v: any) => ({
      id: `visita-${v.id}`,
      tipoEvento: 'visita' as const,
      data: v.data,
      representante: v.perfis?.nome,
      estabelecimento: v.nome_estabelecimento,
      cidade: v.cidade,
      tipoVisita: v.tipo_visita,
      hora_chegada: v.hora_chegada,
      hora_saida: v.hora_saida,
      data_retorno: v.data_retorno,
      foto_url: v.foto_url,
      checkin_validado: v.checkin_validado,
      checkin_lat: v.checkin_lat,
      checkin_lng: v.checkin_lng,
    }))
    const eventosAmostra = (amostrasData ?? []).map((a: any) => ({
      id: `amostra-${a.id}`,
      tipoEvento: 'amostra' as const,
      data: a.data,
      representante: a.perfis?.nome,
      estabelecimento: a.cliente,
      cidade: a.cidade_uf,
      amostraStatus: a.status,
      kit: a.kit,
      quantidade: a.quantidade,
      foto_url: primeiraFotoAmostra(a),
    }))

    setEventos(
      [...eventosVisita, ...eventosAmostra].sort((x, y) => (x.data < y.data ? 1 : x.data > y.data ? -1 : 0))
    )
    setLoading(false)
  }

  async function handleCheckin() {
    setGpsLoading(true)
    navigator.geolocation.getCurrentPosition(
      pos => {
        setCheckin({ lat: pos.coords.latitude, lng: pos.coords.longitude, hora: new Date().toISOString() })
        setForm(f => ({ ...f, hora_chegada: new Date().toTimeString().slice(0, 5) }))
        setGpsLoading(false)
      },
      () => { alert('Não foi possível obter localização GPS. Verifique as permissões.'); setGpsLoading(false) }
    )
  }

  function handleCheckout() {
    setCheckout(new Date().toISOString())
    setForm(f => ({ ...f, hora_saida: new Date().toTimeString().slice(0, 5) }))
  }

  function handleFotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setFotoFile(file)
    setFotoPreview(URL.createObjectURL(file))
  }

  async function uploadFoto(userId: string, visitaId: string): Promise<string | null> {
    if (!fotoFile) return null
    setUploadingFoto(true)
    const ext = fotoFile.name.split('.').pop()
    const path = `${userId}/${visitaId}.${ext}`
    const { error } = await supabase.storage
      .from('visitas-fotos')
      .upload(path, fotoFile, { upsert: true })
    setUploadingFoto(false)
    if (error) { console.error('Erro upload foto:', error); return null }
    const { data } = supabase.storage.from('visitas-fotos').getPublicUrl(path)
    return data.publicUrl
  }

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault()
    if (!form.tipo_visita) { alert('Selecione o tipo da visita.'); return }
    if (form.tipo_visita === 'cliente_ativo_mix' && !form.justificativa_kit.trim()) {
      alert('Informe a justificativa para entrega de kit a cliente ativo.')
      return
    }
    setSalvando(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    // Inserir visita primeiro para obter o ID
    const { data: novaVisita, error } = await supabase
      .from('visitas')
      .insert({
        representante_id: user.id,
        nome_estabelecimento: form.nome_estabelecimento,
        cidade: form.cidade,
        data: form.data,
        hora_chegada: form.hora_chegada || null,
        hora_saida: form.hora_saida || null,
        contato: form.contato || null,
        cargo_contato: form.cargo_contato || null,
        telefone: form.telefone || null,
        observacoes: form.observacoes || null,
        tipo_visita: form.tipo_visita,
        justificativa_kit: form.justificativa_kit || null,
        data_retorno: form.data_retorno || null,
        checkin_lat: checkin?.lat,
        checkin_lng: checkin?.lng,
        checkin_hora: checkin?.hora,
        checkout_hora: checkout,
        checkin_validado: !!checkin,
      })
      .select()
      .single()

    if (error || !novaVisita) {
      alert('Erro ao salvar visita. Tente novamente.')
      setSalvando(false)
      return
    }

    // Upload da foto se houver
    if (fotoFile) {
      const fotoUrl = await uploadFoto(user.id, novaVisita.id)
      if (fotoUrl) {
        await supabase.from('visitas').update({ foto_url: fotoUrl }).eq('id', novaVisita.id)
        // Registrar também na tabela fotos_visitas
        await supabase.from('fotos_visitas').insert({
          visita_id: novaVisita.id,
          representante_id: user.id,
          storage_path: `${user.id}/${novaVisita.id}.${fotoFile.name.split('.').pop()}`,
          url_publica: fotoUrl,
        })
      }
    }

    // Criar lembrete CRM se data_retorno foi informada
    if (form.data_retorno) {
      await supabase.from('crm_lembretes').insert({
        representante_id: user.id,
        visita_id: novaVisita.id,
        cliente_nome: form.nome_estabelecimento,
        data_retorno: form.data_retorno,
        observacoes: `Retorno agendado após visita em ${form.cidade}`,
        status: 'pendente',
      })
    }

    // Visita tipo "Prospect": garante um registro correspondente em /prospects,
    // sem duplicar se já existir um prospect com esse nome para o representante.
    if (form.tipo_visita === 'prospect') {
      const { data: prospectExistente } = await supabase
        .from('prospects')
        .select('id')
        .eq('representante_id', user.id)
        .ilike('nome_empresa', form.nome_estabelecimento)
        .maybeSingle()

      if (!prospectExistente) {
        await supabase.from('prospects').insert({
          representante_id: user.id,
          nome_empresa: form.nome_estabelecimento,
          telefone: form.telefone || null,
          cidade: form.cidade || null,
          status: 'pendente',
        })
      }
    }

    setSalvando(false)
    setShowForm(false)
    setCheckin(null)
    setCheckout(null)
    setFotoFile(null)
    setFotoPreview(null)
    setForm(formInicial)
    carregarVisitas()
  }

  function cancelarForm() {
    setShowForm(false)
    setCheckin(null)
    setCheckout(null)
    setFotoFile(null)
    setFotoPreview(null)
    setForm(formInicial)
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-mm-text">📍 Visitas</h1>
          <p className="text-sm text-mm-text/50">Registro e acompanhamento de visitas comerciais</p>
        </div>
        <button
          onClick={() => showForm ? cancelarForm() : setShowForm(true)}
          className="mm-btn-primary text-sm"
        >
          {showForm ? 'Cancelar' : '+ Registrar Visita'}
        </button>
      </div>

      {/* ── Formulário ── */}
      {showForm && (
        <div className="mm-card mb-6">
          <p className="mm-section-title">Nova Visita</p>

          {/* Check-in GPS */}
          <div className="flex gap-3 mb-5 p-3 bg-mm-bg1 rounded-lg border border-mm-border">
            <button
              type="button"
              onClick={handleCheckin}
              disabled={!!checkin || gpsLoading}
              className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                checkin ? 'bg-green-100 text-green-800 cursor-default' : 'mm-btn-primary'
              }`}
            >
              {gpsLoading ? '⏳ Obtendo GPS...' : checkin ? '✅ Check-in Registrado' : '📍 Cheguei'}
            </button>
            <button
              type="button"
              onClick={handleCheckout}
              disabled={!checkin || !!checkout}
              className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                checkout ? 'bg-green-100 text-green-800 cursor-default' : 'mm-btn-secondary disabled:opacity-40'
              }`}
            >
              {checkout ? '✅ Checkout Registrado' : '🏁 Saí'}
            </button>
          </div>
          {checkin && (
            <p className="text-xs text-green-700 bg-green-50 rounded px-3 py-1.5 mb-4">
              📍 GPS: {checkin.lat.toFixed(5)}, {checkin.lng.toFixed(5)} · {new Date(checkin.hora).toLocaleTimeString('pt-BR')}
            </p>
          )}

          <form onSubmit={handleSalvar} className="grid grid-cols-2 gap-4">

            {/* Tipo de Visita */}
            <div className="col-span-2">
              <label className="mm-label">Tipo de Visita *</label>
              <div className="flex flex-wrap gap-2 mt-1">
                {(Object.keys(TipoVisitaLabels) as TipoVisita[]).map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setForm(f => ({ ...f, tipo_visita: t, justificativa_kit: '' }))}
                    className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${
                      form.tipo_visita === t
                        ? 'bg-mm-gold text-white border-mm-gold'
                        : 'border-mm-border text-mm-text/70 hover:border-mm-gold'
                    }`}
                  >
                    {tipoEmoji[t]} {TipoVisitaLabels[t]}
                  </button>
                ))}
              </div>
            </div>

            {/* Justificativa kit — aparece só para Cliente Ativo + Mix */}
            {form.tipo_visita === 'cliente_ativo_mix' && (
              <div className="col-span-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <label className="mm-label text-amber-800">
                  ⚠️ Justificativa para entrega de Kit Comercial *
                </label>
                <textarea
                  className="mm-input mt-1"
                  rows={2}
                  placeholder="Informe o motivo da entrega do kit a este cliente ativo..."
                  value={form.justificativa_kit}
                  onChange={e => setForm(f => ({ ...f, justificativa_kit: e.target.value }))}
                  required
                />
              </div>
            )}

            <div className="col-span-2">
              <label className="mm-label">Nome do Estabelecimento *</label>
              <input
                className="mm-input"
                value={form.nome_estabelecimento}
                onChange={e => setForm(f => ({ ...f, nome_estabelecimento: e.target.value }))}
                required
              />
            </div>

            <div>
              <label className="mm-label">Cidade *</label>
              <input
                className="mm-input"
                value={form.cidade}
                onChange={e => setForm(f => ({ ...f, cidade: e.target.value }))}
                required
              />
            </div>

            <div>
              <label className="mm-label">Data *</label>
              <input
                type="date"
                className="mm-input"
                value={form.data}
                onChange={e => setForm(f => ({ ...f, data: e.target.value }))}
                required
              />
            </div>

            <div>
              <label className="mm-label">Hora Chegada</label>
              <input
                type="time"
                className="mm-input"
                value={form.hora_chegada}
                onChange={e => setForm(f => ({ ...f, hora_chegada: e.target.value }))}
              />
            </div>

            <div>
              <label className="mm-label">Hora Saída</label>
              <input
                type="time"
                className="mm-input"
                value={form.hora_saida}
                onChange={e => setForm(f => ({ ...f, hora_saida: e.target.value }))}
              />
            </div>

            <div>
              <label className="mm-label">Contato</label>
              <input
                className="mm-input"
                value={form.contato}
                onChange={e => setForm(f => ({ ...f, contato: e.target.value }))}
              />
            </div>

            <div>
              <label className="mm-label">Cargo</label>
              <input
                className="mm-input"
                value={form.cargo_contato}
                onChange={e => setForm(f => ({ ...f, cargo_contato: e.target.value }))}
              />
            </div>

            <div>
              <label className="mm-label">Telefone</label>
              <input
                className="mm-input"
                value={form.telefone}
                onChange={e => setForm(f => ({ ...f, telefone: e.target.value }))}
              />
            </div>

            <div>
              <label className="mm-label">Data de Retorno (CRM)</label>
              <input
                type="date"
                className="mm-input"
                value={form.data_retorno}
                onChange={e => setForm(f => ({ ...f, data_retorno: e.target.value }))}
              />
              {form.data_retorno && (
                <p className="text-xs text-mm-gold mt-1">
                  🔔 Um lembrete será criado automaticamente para esta data.
                </p>
              )}
            </div>

            <div className="col-span-2">
              <label className="mm-label">Observações</label>
              <textarea
                className="mm-input"
                rows={2}
                value={form.observacoes}
                onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))}
              />
            </div>

            {/* Upload de foto */}
            <div className="col-span-2">
              <label className="mm-label">Foto da Visita</label>
              <div className="mt-1 flex items-start gap-4">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mm-btn-secondary text-sm px-4 py-2"
                >
                  📷 {fotoFile ? 'Trocar Foto' : 'Adicionar Foto'}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={handleFotoChange}
                />
                {fotoPreview && (
                  <div className="relative">
                    <img
                      src={fotoPreview}
                      alt="Preview"
                      className="h-20 w-20 object-cover rounded-lg border border-mm-border"
                    />
                    <button
                      type="button"
                      onClick={() => { setFotoFile(null); setFotoPreview(null) }}
                      className="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full w-5 h-5 text-xs flex items-center justify-center"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="col-span-2 pt-2">
              <button
                type="submit"
                disabled={salvando || uploadingFoto}
                className="mm-btn-primary disabled:opacity-60"
              >
                {salvando || uploadingFoto ? '⏳ Salvando...' : '💾 Salvar Visita'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Histórico (visitas + amostras justificadas) ── */}
      <div className="mm-card overflow-x-auto p-0">
        {loading ? (
          <p className="text-center py-8 text-mm-text/40">Carregando...</p>
        ) : !eventos.length ? (
          <div className="text-center py-12">
            <p className="text-4xl mb-3">📍</p>
            <p className="text-mm-text/60">Nenhuma visita registrada.</p>
          </div>
        ) : (
          <table className="w-full min-w-[900px] text-sm border-separate border-spacing-0">
            <thead>
              <tr>
                {[
                  'Data',
                  ...(isGerente ? ['Representante'] : []),
                  'Estabelecimento', 'Cidade', 'Tipo', 'Chegada', 'Saída', 'Retorno', 'Foto', 'GPS',
                ].map(h => (
                  <th key={h} className="text-left py-3 px-4 text-[11px] font-semibold text-mm-text/50 uppercase tracking-wide bg-mm-bg1 border-b border-mm-border first:rounded-tl-xl last:rounded-tr-xl">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {eventos.map(e => (
                <tr key={e.id} className="hover:bg-mm-gold-lt/40 transition-colors">
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle text-mm-text/80 whitespace-nowrap">
                    {new Date(e.data + 'T00:00:00').toLocaleDateString('pt-BR')}
                  </td>
                  {isGerente && (
                    <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-mm-gold-lt text-mm-gold-dk text-[10px] font-semibold flex items-center justify-center shrink-0">
                          {iniciais(e.representante)}
                        </span>
                        <span className="text-xs text-mm-text/70 whitespace-nowrap">{e.representante ?? '—'}</span>
                      </div>
                    </td>
                  )}
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle font-medium max-w-[160px] truncate" title={e.estabelecimento}>
                    {e.estabelecimento}
                  </td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle text-mm-text/70 whitespace-nowrap">{e.cidade}</td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle">
                    {e.tipoEvento === 'visita' ? (
                      e.tipoVisita ? (
                        <Badge variant={tipoVariant[e.tipoVisita as TipoVisita]}>
                          {tipoEmoji[e.tipoVisita as TipoVisita]} {TipoVisitaLabels[e.tipoVisita as TipoVisita]}
                        </Badge>
                      ) : '—'
                    ) : (
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs whitespace-nowrap ${amostraStatusPill[e.amostraStatus]}`}
                        title={`${e.quantidade} kit${e.quantidade > 1 ? 's' : ''} · ${e.kit}`}
                      >
                        {amostraStatusLabel[e.amostraStatus]}
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle text-mm-text/70">
                    {e.tipoEvento === 'visita' ? (e.hora_chegada ?? '—') : '—'}
                  </td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle text-mm-text/70">
                    {e.tipoEvento === 'visita' ? (e.hora_saida ?? '—') : '—'}
                  </td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle text-mm-text/70 whitespace-nowrap">
                    {e.tipoEvento === 'visita' && e.data_retorno
                      ? <span className="text-mm-gold font-medium">🔔 {new Date(e.data_retorno).toLocaleDateString('pt-BR')}</span>
                      : '—'}
                  </td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle">
                    {e.foto_url
                      ? (
                        <a href={e.foto_url} target="_blank" rel="noopener noreferrer">
                          <img
                            src={e.foto_url}
                            alt="Foto"
                            className="h-8 w-8 object-cover rounded border border-mm-border hover:scale-110 transition-transform"
                          />
                        </a>
                      )
                      : <span className="text-mm-text/20">—</span>
                    }
                  </td>
                  <td className="py-3.5 px-4 border-b border-mm-border/60 align-middle">
                    {e.tipoEvento === 'visita' && e.checkin_validado
                      ? <span title={`${e.checkin_lat}, ${e.checkin_lng}`} className="text-green-600 text-base">📍</span>
                      : <span className="text-mm-text/20">—</span>
                    }
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
