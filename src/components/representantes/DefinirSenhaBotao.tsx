'use client'

import { useState } from 'react'

interface Props {
  userId: string
  nome: string
}

export default function DefinirSenhaBotao({ userId, nome }: Props) {
  const [aberto, setAberto] = useState(false)
  const [senha, setSenha] = useState('')
  const [confirmaSenha, setConfirmaSenha] = useState('')
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState<{ tipo: 'success' | 'error'; texto: string } | null>(null)

  function fechar() {
    setAberto(false)
    setSenha('')
    setConfirmaSenha('')
    setMsg(null)
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    setMsg(null)

    if (senha !== confirmaSenha) {
      setMsg({ tipo: 'error', texto: 'As senhas não coincidem.' })
      return
    }
    if (senha.length < 6) {
      setMsg({ tipo: 'error', texto: 'A senha deve ter ao menos 6 caracteres.' })
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/admin/set-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, novaSenha: senha }),
      })
      const data = await res.json()

      if (!res.ok) {
        setMsg({ tipo: 'error', texto: data.error ?? 'Erro ao definir senha.' })
      } else {
        setMsg({ tipo: 'success', texto: 'Senha definida com sucesso!' })
        setSenha('')
        setConfirmaSenha('')
      }
    } catch {
      setMsg({ tipo: 'error', texto: 'Erro de conexão. Tente novamente.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <button
        onClick={() => setAberto(true)}
        className="text-xs font-medium text-mm-gold-dk hover:underline whitespace-nowrap"
      >
        🔑 Definir senha
      </button>

      {aberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="mm-card w-full max-w-sm">
            <p className="mm-section-title">Definir senha — {nome}</p>

            {msg && (
              <div
                className={`mb-3 px-3 py-2 rounded-lg text-sm border ${
                  msg.tipo === 'success'
                    ? 'bg-green-50 border-green-200 text-green-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                {msg.texto}
              </div>
            )}

            <form onSubmit={salvar} className="space-y-3">
              <div>
                <label className="mm-label">Nova Senha</label>
                <input
                  type="password"
                  className="mm-input"
                  value={senha}
                  onChange={e => setSenha(e.target.value)}
                  minLength={6}
                  required
                  autoFocus
                />
              </div>
              <div>
                <label className="mm-label">Confirmar Nova Senha</label>
                <input
                  type="password"
                  className="mm-input"
                  value={confirmaSenha}
                  onChange={e => setConfirmaSenha(e.target.value)}
                  minLength={6}
                  required
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={fechar}
                  className="mm-btn-secondary flex-1"
                  disabled={loading}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="mm-btn-primary flex-1 disabled:opacity-60"
                  disabled={loading}
                >
                  {loading ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
