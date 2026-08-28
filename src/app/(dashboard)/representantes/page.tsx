import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import PageWrapper from '@/components/layout/PageWrapper'
import Badge from '@/components/ui/Badge'
import DefinirSenhaBotao from '@/components/representantes/DefinirSenhaBotao'
import { format, startOfMonth, endOfMonth } from 'date-fns'

export default async function RepresentantesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: perfil } = await supabase.from('perfis').select('perfil').eq('id', user.id).single()
  if (!['gerente','admin','diretoria'].includes(perfil?.perfil ?? '')) redirect('/dashboard')

  const hoje = new Date()
  const inicio = format(startOfMonth(hoje), 'yyyy-MM-dd')
  const fim = format(endOfMonth(hoje), 'yyyy-MM-dd')

  const { data: reps } = await supabase
    .from('perfis').select('*').eq('perfil','representante').order('nome')

  // Visitas do mês por representante
  const { data: visitas } = await supabase
    .from('visitas').select('representante_id, resultado, tempo_permanencia_min')
    .gte('data', inicio).lte('data', fim)

  // KM do mês por representante
  const { data: rotas } = await supabase
    .from('rotas').select('representante_id, distancia_total_km')
    .gte('data', inicio).lte('data', fim)

  const ranking = (reps ?? []).map(r => {
    const vs = visitas?.filter(v=>v.representante_id === r.id) ?? []
    const rs = rotas?.filter(ro=>ro.representante_id === r.id) ?? []
    const total = vs.length
    const novos = vs.filter(v=>v.resultado==='novo_cliente').length
    const conv = vs.filter(v=>v.resultado==='cliente_convertido').length
    const km = rs.reduce((s,ro)=>s+(ro.distancia_total_km??0),0)
    const tempoTotal = vs.reduce((s,v)=>s+(v.tempo_permanencia_min??0),0)
    const eficiencia = total > 0 ? ((conv/total)*100).toFixed(1) : '0.0'
    return { ...r, total, novos, conv, km: km.toFixed(0), tempoTotal, eficiencia }
  }).sort((a,b) => b.conv - a.conv || b.total - a.total)

  const medalhas = ['🥇','🥈','🥉']

  return (
    <PageWrapper titulo="👥 Representantes" subtitulo={`Painel gerencial — ${format(hoje, 'MMMM yyyy')}`}>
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
              <p className="text-xs text-mm-text/50 mt-0.5">{r.total} visitas · {r.conv} conversões</p>
              <p className="text-xs text-mm-gold-dk font-semibold mt-1">{r.eficiencia}% eficiência</p>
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
              {['Pos.','Representante','Visitas','KM','Tempo Campo','Novos Clientes','Conversões','Eficiência','Ações'].map(h=>(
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
                <td className="py-3 px-3 font-semibold text-mm-gold-dk">{r.total}</td>
                <td className="py-3 px-3 text-mm-text/70">{r.km} km</td>
                <td className="py-3 px-3 text-mm-text/70">{Math.floor(r.tempoTotal/60)}h{r.tempoTotal%60}min</td>
                <td className="py-3 px-3 text-mm-text/70">{r.novos}</td>
                <td className="py-3 px-3 font-semibold text-green-700">{r.conv}</td>
                <td className="py-3 px-3">
                  <Badge variant={parseFloat(r.eficiencia)>=20?'success':parseFloat(r.eficiencia)>=10?'warning':'danger'}>
                    {r.eficiencia}%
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
