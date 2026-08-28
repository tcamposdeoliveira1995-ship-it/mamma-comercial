'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setErro('')
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
    if (error) {
      setErro(error.message)
      console.log(error)
      setLoading(false)
      return
    }
    router.push('/dashboard')
  }

  async function handleEsqueci() {
    if (!email) { setErro('Digite seu e-mail primeiro.'); return }
    const supabase = createClient()
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    })
    setErro('Verifique seu e-mail para redefinir a senha.')
  }

  return (
    <div className="min-h-screen bg-mm-bg1 flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-20 h-20 rounded-full bg-white flex items-center justify-center mb-4 shadow-md overflow-hidden">
  <img
    src="/logo.png"
    alt="Mamma Mia Salgados"
    className="w-full h-full object-contain p-2"
  />
</div>
          <h1 className="text-2xl font-semibold text-mm-text">Mamma Rota Inteligente</h1>
          <p className="text-sm text-mm-text/60 mt-1">Gestão Comercial Externa</p>
        </div>

        {/* Card de login */}
        <div className="mm-card shadow-sm">
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mm-label">E-mail</label>
              <input
                type="email"
                className="mm-input"
                placeholder="seu@email.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
            <div>
              <label className="mm-label">Senha</label>
              <input
                type="password"
                className="mm-input"
                placeholder="••••••••"
                value={senha}
                onChange={e => setSenha(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>

            {erro && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {erro}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mm-btn-primary w-full disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? 'Entrando...' : 'Entrar'}
            </button>
          </form>

          <div className="text-center mt-4">
            <button
              onClick={handleEsqueci}
              className="text-sm text-mm-gold hover:text-mm-gold-dk underline underline-offset-2 transition-colors"
            >
              Esqueci minha senha
            </button>
          </div>
        </div>

        {/* Rodapé */}
        <p className="text-center text-xs text-mm-text/40 mt-8">
          Mamma Mia Salgados · Inteligência Operacional
        </p>
        <p className="text-center text-xs text-mm-text/30 mt-1">
          © 2026 By Thalita Campos — Processos e Automações
        </p>
      </div>
    </div>
  )
}
