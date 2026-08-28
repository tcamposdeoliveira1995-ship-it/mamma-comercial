'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function ConfiguracoesPage() {
  const [form, setForm] = useState({ nome:'', email:'' })
  const [senha, setSenha] = useState('')
  const [confirmaSenha, setConfirmaSenha] = useState('')
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState<{tipo:'success'|'error', texto:string}|null>(null)
  const supabase = createClient()

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data: p } = await supabase.from('perfis').select('nome, email').eq('id', user.id).single()
      if (p) setForm({ nome: p.nome, email: p.email })
    }
    load()
  }, [])

  async function salvarPerfil(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { error } = await supabase.from('perfis').update({ nome: form.nome }).eq('id', user.id)
    setMsg(error ? { tipo:'error', texto:'Erro ao salvar.' } : { tipo:'success', texto:'Perfil atualizado!' })
    setLoading(false)
  }

  async function alterarSenha(e: React.FormEvent) {
    e.preventDefault()
    if (senha !== confirmaSenha) { setMsg({ tipo:'error', texto:'As senhas não coincidem.' }); return }
    if (senha.length < 6) { setMsg({ tipo:'error', texto:'Senha deve ter ao menos 6 caracteres.' }); return }
    setLoading(true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    setMsg(error ? { tipo:'error', texto:'Erro ao alterar senha.' } : { tipo:'success', texto:'Senha alterada com sucesso!' })
    setSenha(''); setConfirmaSenha('')
    setLoading(false)
  }

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-mm-text">⚙️ Configurações</h1>
        <p className="text-sm text-mm-text/50">Gerencie seu perfil e credenciais de acesso</p>
      </div>

      {msg && (
        <div className={`mb-4 px-4 py-3 rounded-lg text-sm border ${
          msg.tipo === 'success' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {msg.texto}
        </div>
      )}

      <div className="mm-card mb-4">
        <p className="mm-section-title">Dados do Perfil</p>
        <form onSubmit={salvarPerfil} className="space-y-4">
          <div>
            <label className="mm-label">Nome</label>
            <input className="mm-input" value={form.nome} onChange={e=>setForm(f=>({...f,nome:e.target.value}))} required />
          </div>
          <div>
            <label className="mm-label">E-mail</label>
            <p className="text-xs text-mm-text/40 mt-1">O e-mail não pode ser alterado por aqui.</p>
          </div>
          <button type="submit" disabled={loading} className="mm-btn-primary disabled:opacity-60">
            {loading ? 'Salvando...' : 'Salvar Perfil'}
          </button>
        </form>
      </div>

      <div className="mm-card">
        <p className="mm-section-title">Alterar Senha</p>
        <form onSubmit={alterarSenha} className="space-y-4">
          <div>
            <label className="mm-label">Nova Senha</label>
            <input type="password" className="mm-input" value={senha} onChange={e=>setSenha(e.target.value)} minLength={6} required />
          </div>
          <div>
            <label className="mm-label">Confirmar Nova Senha</label>
            <input type="password" className="mm-input" value={confirmaSenha} onChange={e=>setConfirmaSenha(e.target.value)} minLength={6} required />
          </div>
          <button type="submit" disabled={loading} className="mm-btn-secondary disabled:opacity-60">
            {loading ? 'Alterando...' : 'Alterar Senha'}
          </button>
        </form>
      </div>
    </div>
  )
}
