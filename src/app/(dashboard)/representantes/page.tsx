import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import PageWrapper from '@/components/layout/PageWrapper'
import Badge from '@/components/ui/Badge'
import DefinirSenhaBotao from '@/components/representantes/DefinirSenhaBotao'

export default async function RepresentantesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: perfil } = await supabase.from('perfis').select('perfil').eq('id', user.id).single()
  if (!['gerente','admin','diretoria'].includes(perfil?.perfil ?? '')) redirect('/dashboard')

  // Inclui também quem não é 'representante' de perfil mas atua como tal
  // (flag tambem_representante — ex.: admin que também está em campo).
  const { data: reps } = await supabase
    .from('perfis').select('*')
    .or('perfil.eq.representante,tambem_representante.eq.true')
    .order('nome')

  // Amostras de todo o histórico por representante (sem filtro de período —
  // é bem comum registrar amostras retroativas de meses anteriores, e um
  // recorte só do mês atual deixava representante com dado antigo zerado).
  const { data: amostras } = await supabase
    .from('amostras').select('representante_id, status, quantidade')

  const ranking = (reps ?? []).map(r => {
    const as_ = amostras?.filter(a => a.representante_id === r.id) ?? []
    const totalAmostras = as_.length
    const kitsEntregues = as_
      .filter(a => a.status !== 'pendente')
      .reduce((s, a) => s + (a.quantidade ?? 0), 0)
    const clientesAbertos = as_.filter(a => a.status === 'cliente_aberto').length
    const semRetorno = as_.filter(a => a.status === 'sem_retorno').length
    const taxaConversao = totalAmostras > 0
      ? ((clientesAbertos / totalAmostras) * 100).toFixed(1)
      : '0.0'
    return { ...r, totalAmostras, kitsEntregues, clientesAbertos, semRetorno, taxaConversao }
  }).sort((a, b) => b.clientesAbertos - a.clientesAbertos || b.totalAmostras - a.totalAmostras)

  const medalhas = ['🥇','🥈','🥉']

  return (
    <PageWrapper titulo="👥 Representantes" subtitulo="Painel gerencial — histórico completo">
      {/* Pódio top 3 */}
      {ranking.length >= 1 && (
        <div className="grid grid-cols-3 gap-4 mb-8">
          {ranking.slice(0,3).map((r,i) => (
            <div key={r.id} className={`mm-card text-center ${i===0 ? 'border-mm-gold border-2' : ''}`}>
              <div className="text-3xl mb-2">{medalhas[i]}</div>
              <div className="w-10 h-10 rounded-full bg-mm-gold-lt mx-auto flex items-center justify-center text-sm font-semibold text-mm-gold-dk mb-2">
                {r.nome.charAt(0)}
              </div>
              <p className="font-semibold text-mm-text text-sm">{r.nome}</p>
              <p className="text-xs text-mm-text/50 mt-0.5">{r.totalAmostras} amostras · {r.clientesAbertos} clientes abertos</p>
              <p className="text-xs text-mm-gold-dk font-semibold mt-1">{r.taxaConversao}% cliente aberto</p>
            </div>
          ))}
        </div>
      )}

      {/* Tabela completa */}
      <div className="mm-card overflow-x-auto">
        <p className="mm-section-title">Ranking Completo</p>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-mm-border">
              {['Pos.','Representante','Amostras','Kits Entregues','Clientes Abertos','Sem Retorno','% Cliente Aberto','Ações'].map(h=>(
                <th key={h} className="text-left py-3 px-3 text-xs font-semibold text-mm-text/50 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ranking.map((r,i) => (
              <tr key={r.id} className="border-b border-mm-border/50 hover:bg-mm-bg1 transition-colors">
                <td className="py-3 px-3">
                  <span className={`inline-flex w-6 h-6 rounded-full items-center justify-center text-xs font-semibold text-white ${
                    i===0?'bg-yellow-500':i===1?'bg-gray-400':i===2?'bg-amber-700':'bg-mm-gold-lt text-mm-gold-dk'
                  }`}>{i+1}</span>
                </td>
                <td className="py-3 px-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-mm-gold-lt flex items-center justify-center text-xs font-semibold text-mm-gold-dk">
                      {r.nome.charAt(0)}
                    </div>
                    <div>
                      <p className="font-medium text-mm-text">{r.nome}</p>
                      <p className="text-xs text-mm-text/40">{r.ativo ? 'Ativo' : 'Inativo'}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-3 font-semibold text-mm-gold-dk">{r.totalAmostras}</td>
                <td className="py-3 px-3 text-mm-text/70">{r.kitsEntregues}</td>
                <td className="py-3 px-3 font-semibold text-green-700">{r.clientesAbertos}</td>
                <td className="py-3 px-3 text-mm-text/70">{r.semRetorno}</td>
                <td className="py-3 px-3">
                  <Badge variant={parseFloat(r.taxaConversao)>=20?'success':parseFloat(r.taxaConversao)>=10?'warning':'danger'}>
                    {r.taxaConversao}%
                  </Badge>
                </td>
                <td className="py-3 px-3">
                  <DefinirSenhaBotao userId={r.id} nome={r.nome} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PageWrapper>
  )
}
