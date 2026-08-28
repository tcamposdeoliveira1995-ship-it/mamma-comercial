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
  const [visitas, setVisitas] = useState<any[]>([])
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
    const { data } = await supabase
      .from('visitas')
      .select('*')
      .eq('representante_id', user.id)
      .order('data', { ascending: false })
      .limit(50)
    setVisitas(data ?? [])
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

      {/* ── Lista ── */}
      <div className="mm-card overflow-x-auto">
        {loading ? (
          <p className="text-center py-8 text-mm-text/40">Carregando...</p>
        ) : !visitas.length ? (
          <div className="text-center py-12">
            <p className="text-4xl mb-3">📍</p>
            <p className="text-mm-text/60">Nenhuma visita registrada.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-mm-border">
                {['Data', 'Estabelecimento', 'Cidade', 'Tipo', 'Chegada', 'Saída', 'Retorno', 'Foto', 'GPS'].map(h => (
                  <th key={h} className="text-left py-3 px-3 text-xs font-semibold text-mm-text/50 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visitas.map(v => (
                <tr key={v.id} className="border-b border-mm-border/50 hover:bg-mm-bg1 transition-colors">
                  <td className="py-3 px-3 text-mm-text/80 whitespace-nowrap">
                    {new Date(v.data).toLocaleDateString('pt-BR')}
                  </td>
                  <td className="py-3 px-3 font-medium max-w-[160px] truncate">{v.nome_estabelecimento}</td>
                  <td className="py-3 px-3 text-mm-text/70">{v.cidade}</td>
                  <td className="py-3 px-3">
                    {v.tipo_visita ? (
                      <Badge variant={tipoVariant[v.tipo_visita as TipoVisita]}>
                        {tipoEmoji[v.tipo_visita as TipoVisita]} {TipoVisitaLabels[v.tipo_visita as TipoVisita]}
                      </Badge>
                    ) : '—'}
                  </td>
                  <td className="py-3 px-3 text-mm-text/70">{v.hora_chegada ?? '—'}</td>
                  <td className="py-3 px-3 text-mm-text/70">{v.hora_saida ?? '—'}</td>
                  <td className="py-3 px-3 text-mm-text/70 whitespace-nowrap">
                    {v.data_retorno
                      ? <span className="text-mm-gold font-medium">🔔 {new Date(v.data_retorno).toLocaleDateString('pt-BR')}</span>
                      : '—'}
                  </td>
                  <td className="py-3 px-3">
                    {v.foto_url
                      ? (
                        <a href={v.foto_url} target="_blank" rel="noopener noreferrer">
                          <img
                            src={v.foto_url}
                            alt="Foto"
                            className="h-8 w-8 object-cover rounded border border-mm-border hover:scale-110 transition-transform"
                          />
                        </a>
                      )
                      : <span className="text-mm-text/20">—</span>
                    }
                  </td>
                  <td className="py-3 px-3">
                    {v.checkin_validado
                      ? <span title={`${v.checkin_lat}, ${v.checkin_lng}`} className="text-green-600 text-base">📍</span>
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
