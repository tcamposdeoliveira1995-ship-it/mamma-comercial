'use client'

import { useState } from 'react'

interface Topico {
  id: string
  icon: string
  titulo: string
  descricao: string
  passos: string[]
  dicas?: string[]
}

const TOPICOS: Topico[] = [
  {
    id: 'visitas',
    icon: '📍',
    titulo: 'Registro de Visitas',
    descricao: 'Como registrar uma visita comercial corretamente.',
    passos: [
      'Acesse o menu "Visitas" na barra lateral.',
      'Clique em "+ Registrar Visita".',
      'Selecione o Tipo de Visita (Prospect, Cliente Ativo + Mix, Reclamação, etc.).',
      'Se o tipo for "Cliente Ativo + Mix", preencha obrigatoriamente a justificativa para entrega do Kit Comercial.',
      'Clique em "📍 Cheguei" para registrar o check-in com GPS ao chegar no local.',
      'Preencha os dados do estabelecimento: nome, cidade, data, contato e telefone.',
      'Adicione uma foto da visita clicando em "📷 Adicionar Foto" (opcional).',
      'Informe a Data de Retorno se precisar agendar um lembrete de CRM.',
      'Clique em "🏁 Saí" antes de salvar para registrar o checkout.',
      'Clique em "💾 Salvar Visita" para concluir o registro.',
    ],
    dicas: [
      'O check-in GPS valida que você esteve no local — tente sempre registrá-lo.',
      'A foto fica vinculada à visita e pode ser visualizada no histórico.',
      'Se informar uma Data de Retorno, um lembrete será criado automaticamente no CRM.',
    ],
  },
  {
    id: 'prospects',
    icon: '🔵',
    titulo: 'Cadastro de Prospects',
    descricao: 'Como registrar e acompanhar prospects em aberto.',
    passos: [
      'Registre uma visita do tipo "Prospect" na tela de Visitas.',
      'O sistema criará automaticamente um alerta enquanto o prospect estiver pendente.',
      'Acompanhe os prospects em aberto no Dashboard — card "Prospects em Aberto".',
      'Para converter um prospect, registre uma nova visita como "Cliente Ativo + Mix".',
      'Para registrar uma perda, acesse o CRM e informe o motivo da perda.',
    ],
    dicas: [
      'Prospects sem conversão ou registro de perda permanecem com status "Pendente" e geram alertas contínuos.',
      'O motivo da perda é obrigatório — isso ajuda a identificar padrões e melhorar a abordagem.',
    ],
  },
  {
    id: 'prospect-concorrente',
    icon: '🟣',
    titulo: 'Prospect Concorrente',
    descricao: 'Como cadastrar clientes atendidos por concorrentes.',
    passos: [
      'Acesse "Prospect Concorrente" no menu lateral.',
      'Clique em "+ Novo Prospect".',
      'Preencha todos os campos obrigatórios: Nome da Empresa, CNPJ, Telefone, E-mail, Ramo de Atuação e Razão Social do Concorrente.',
      'Informe cidade e estado para análises regionais.',
      'Clique em "💾 Salvar Prospect".',
      'Quando o cliente for convertido, clique em "✅ Convertido" na linha do registro.',
      'Se a oportunidade for perdida, clique em "❌ Perdido" e informe o motivo.',
    ],
    dicas: [
      'Esses registros ficam separados dos demais para análise específica da concorrência.',
      'A Diretoria consegue visualizar todos os prospects concorrentes no Painel da Diretoria.',
    ],
  },
  {
    id: 'kits',
    icon: '📦',
    titulo: 'Kits Comerciais',
    descricao: 'Como registrar envio de kits e acompanhar conversões.',
    passos: [
      'Ao realizar uma visita do tipo "Cliente Ativo + Mix", preencha a justificativa para entrega do kit.',
      'Para registrar um kit enviado, acesse os Indicadores e veja o painel de Kits Comerciais.',
      'A Taxa de Conversão é calculada automaticamente: Kits Convertidos ÷ Kits Enviados.',
      'A Diretoria acompanha a taxa de conversão por representante no Painel Executivo.',
    ],
    dicas: [
      'Sempre justifique a entrega de kit para cliente ativo — isso é obrigatório no sistema.',
      'A taxa de conversão por kit é o principal indicador de eficiência comercial.',
    ],
  },
  {
    id: 'crm',
    icon: '🔔',
    titulo: 'CRM — Lembretes de Retorno',
    descricao: 'Como gerenciar os lembretes de retorno ao cliente.',
    passos: [
      'Ao registrar uma visita, informe a "Data de Retorno" no formulário.',
      'O sistema cria automaticamente um lembrete para aquela data.',
      'Acesse "CRM Lembretes" no menu lateral para ver todos os lembretes.',
      'Lembretes aparecem no Dashboard quando estão para hoje ou atrasados.',
      'Clique em "✅ Feito" quando o retorno for realizado.',
      'Clique em "❌ Cancelar" se o lembrete não for mais necessário.',
    ],
    dicas: [
      'Lembretes atrasados aparecem em vermelho — priorize-os.',
      'Lembretes para hoje aparecem em amarelo no Dashboard e no CRM.',
      'Filtre por "Pendente" para focar nos que ainda precisam de ação.',
    ],
  },
  {
    id: 'metas',
    icon: '🎯',
    titulo: 'Metas Comerciais',
    descricao: 'Como visualizar e acompanhar as metas do mês.',
    passos: [
      'Acesse "Metas" no menu lateral (visível para Gerente e Admin).',
      'O Admin ou Gerente clica em "+ Definir Meta" para cadastrar metas individuais.',
      'Selecione o representante, o mês, o ano e defina as metas de Visitas, Kits, Clientes e Conversões.',
      'Clique em "💾 Salvar Meta".',
      'Os cards mostram o progresso em tempo real com barras coloridas: 🟢 ≥80% · 🟡 50–79% · 🔴 <50%.',
    ],
    dicas: [
      'As metas são individuais por representante — cada um vê apenas a própria.',
      'Gerentes e Diretoria enxergam as metas de toda a equipe.',
    ],
  },
  {
    id: 'indicadores',
    icon: '📈',
    titulo: 'Indicadores',
    descricao: 'Como interpretar os indicadores de desempenho.',
    passos: [
      'Acesse "Indicadores" no menu lateral.',
      'Os cards do topo mostram o resumo do mês atual.',
      'O painel "Taxa de Conversão — Kit Comercial" mostra kits enviados x convertidos.',
      'O gráfico "Visitas por Tipo" mostra a distribuição entre as 6 categorias.',
      'O painel "Resumo Comercial" detalha cada categoria individualmente.',
    ],
    dicas: [
      'Todos os indicadores são calculados automaticamente com base nos registros do mês.',
      'Representantes veem apenas os próprios dados; Gerentes e Diretoria veem a equipe toda.',
    ],
  },
  {
    id: 'filtros',
    icon: '🔍',
    titulo: 'Utilização dos Filtros',
    descricao: 'Como usar os filtros no Painel da Diretoria.',
    passos: [
      'Acesse "Diretoria" no menu lateral (disponível para Admin e Diretoria).',
      'No topo da página, localize o painel "🔍 Filtros".',
      'Defina o período (data início e data fim) para analisar um intervalo específico.',
      'Selecione um representante para ver os indicadores individuais.',
      'Filtre por cidade para analisar a cobertura em uma praça específica.',
      'Clique em "Aplicar" para atualizar todos os indicadores com os filtros selecionados.',
      'Clique em "Limpar" para voltar à visão geral do mês atual.',
    ],
    dicas: [
      'Todos os indicadores (visitas, kits, conversões, ranking) respondem aos filtros simultaneamente.',
      'Use o filtro de representante para preparar feedbacks individuais em reuniões.',
    ],
  },
  {
    id: 'rotas',
    icon: '🗺️',
    titulo: 'Rotas',
    descricao: 'Como criar e utilizar rotas otimizadas.',
    passos: [
      'Acesse "Rotas" no menu lateral e clique em "Nova Rota".',
      'Informe o ponto de origem (endereço ou CEP).',
      'Adicione os destinos um a um, informando o CEP de cada um.',
      'Clique em "Otimizar Rota" para calcular a melhor ordem de visitas.',
      'Confirme a rota e inicie o dia de campo.',
      'Atualize o status da rota conforme o andamento: Em Andamento → Concluída.',
    ],
    dicas: [
      'A otimização usa o algoritmo do vizinho mais próximo — ideal para roteiros urbanos.',
      'Rotas concluídas ficam no histórico para análise de KM percorridos.',
    ],
  },
]

export default function AjudaPage() {
  const [aberto, setAberto] = useState<string | null>(null)
  const [busca, setBusca] = useState('')

  const topicosVisiveis = TOPICOS.filter(t =>
    busca === '' ||
    t.titulo.toLowerCase().includes(busca.toLowerCase()) ||
    t.descricao.toLowerCase().includes(busca.toLowerCase())
  )

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-mm-text">❓ Central de Ajuda</h1>
        <p className="text-sm text-mm-text/50 mt-1">Manual do sistema — instruções de uso do Mamma Rota Inteligente</p>
      </div>

      {/* Busca */}
      <div className="mb-6">
        <input
          className="mm-input w-full"
          placeholder="🔍 Buscar tópico..."
          value={busca}
          onChange={e => setBusca(e.target.value)}
        />
      </div>

      {/* Grid de tópicos */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-8">
        {topicosVisiveis.map(t => (
          <button
            key={t.id}
            onClick={() => setAberto(aberto === t.id ? null : t.id)}
            className={`text-left p-4 rounded-xl border transition-all ${
              aberto === t.id
                ? 'bg-mm-gold-lt border-mm-gold shadow-sm'
                : 'bg-white border-mm-border hover:border-mm-gold hover:bg-mm-bg1'
            }`}
          >
            <span className="text-2xl block mb-2">{t.icon}</span>
            <p className={`text-sm font-medium ${aberto === t.id ? 'text-mm-gold-dk' : 'text-mm-text'}`}>
              {t.titulo}
            </p>
            <p className="text-xs text-mm-text/50 mt-0.5 leading-relaxed">{t.descricao}</p>
          </button>
        ))}
      </div>

      {/* Conteúdo expandido */}
      {aberto && (() => {
        const topico = TOPICOS.find(t => t.id === aberto)
        if (!topico) return null
        return (
          <div className="mm-card border-l-4 border-mm-gold">
            <div className="flex items-center gap-3 mb-5">
              <span className="text-3xl">{topico.icon}</span>
              <div>
                <h2 className="text-base font-semibold text-mm-text">{topico.titulo}</h2>
                <p className="text-sm text-mm-text/50">{topico.descricao}</p>
              </div>
            </div>

            <div className="mb-5">
              <p className="text-xs font-semibold text-mm-text/40 uppercase tracking-wide mb-3">Passo a Passo</p>
              <ol className="space-y-2.5">
                {topico.passos.map((passo, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="w-6 h-6 rounded-full bg-mm-gold text-white text-xs flex items-center justify-center shrink-0 mt-0.5 font-semibold">
                      {i + 1}
                    </span>
                    <p className="text-sm text-mm-text/80 leading-relaxed">{passo}</p>
                  </li>
                ))}
              </ol>
            </div>

            {topico.dicas && (
              <div className="bg-mm-bg1 rounded-lg p-4">
                <p className="text-xs font-semibold text-mm-gold-dk uppercase tracking-wide mb-2">💡 Dicas</p>
                <ul className="space-y-1.5">
                  {topico.dicas.map((dica, i) => (
                    <li key={i} className="text-sm text-mm-text/70 flex gap-2">
                      <span className="text-mm-gold shrink-0">·</span>
                      {dica}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )
      })()}

      {topicosVisiveis.length === 0 && (
        <div className="text-center py-12">
          <p className="text-4xl mb-3">🔍</p>
          <p className="text-mm-text/60">Nenhum tópico encontrado para "{busca}".</p>
          <button onClick={() => setBusca('')} className="mm-btn-secondary text-sm mt-4">
            Limpar busca
          </button>
        </div>
      )}

      <div className="text-center mt-10 pt-6 border-t border-mm-border">
        <p className="text-xs text-mm-text/30">
          Mamma Rota Inteligente · Central de Ajuda<br />
          Dúvidas? Fale com o administrador do sistema.
        </p>
      </div>
    </div>
  )
}
