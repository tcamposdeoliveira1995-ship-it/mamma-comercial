// src/types/index.ts

export type Perfil = 'representante' | 'gerente' | 'admin' | 'diretoria'

export interface Usuario {
  id: string
  nome: string
  email: string
  perfil: Perfil
  empresa?: string
  ativo: boolean
  criado_em?: string
}

// ─── DESTINO / ROTA ──────────────────────────────────────────────
export interface Destino {
  cep: string
  endereco: string
  cidade: string
  lat?: number
  lng?: number
  ordem?: number
}

export interface Rota {
  id: string
  representante_id: string
  representante?: Usuario
  data: string
  origem: string
  origem_lat?: number
  origem_lng?: number
  destinos: Destino[]
  ordem_otimizada: Destino[]
  distancia_total_km?: number
  tempo_estimado_min?: number
  economia_estimada_km?: number
  status: 'criada' | 'em_andamento' | 'concluida' | 'cancelada'
  criado_em: string
  atualizado_em?: string
}

// ─── VISITA ──────────────────────────────────────────────────────
export type TipoVisita =
  | 'prospect'
  | 'prospect_concorrente'
  | 'cliente_ativo_mix'
  | 'cliente_inativo'
  | 'reclamacao'
  | 'treinamento'

export const TipoVisitaLabels: Record<TipoVisita, string> = {
  prospect:              'Prospect',
  prospect_concorrente:  'Prospect Concorrente',
  cliente_ativo_mix:     'Cliente Ativo + Mix',
  cliente_inativo:       'Cliente Inativo',
  reclamacao:            'Reclamação',
  treinamento:           'Treinamento',
}

export const TipoVisitaBadgeColor: Record<TipoVisita, string> = {
  prospect:              'bg-blue-100 text-blue-800',
  prospect_concorrente:  'bg-purple-100 text-purple-800',
  cliente_ativo_mix:     'bg-green-100 text-green-800',
  cliente_inativo:       'bg-amber-100 text-amber-800',
  reclamacao:            'bg-red-100 text-red-800',
  treinamento:           'bg-mm-gold-lt text-mm-gold-dk',
}

// Mantido para compatibilidade com código existente
export type ResultadoVisita =
  | 'visitado'
  | 'retornar'
  | 'sem_interesse'
  | 'novo_cliente'
  | 'cliente_recuperado'

export const ResultadoLabels: Record<ResultadoVisita, string> = {
  visitado:           'Visitado',
  retornar:           'Retornar',
  sem_interesse:      'Sem Interesse',
  novo_cliente:       'Novo Cliente',
  cliente_recuperado: 'Cliente Recuperado',
}

export const ResultadoBadgeColor: Record<ResultadoVisita, string> = {
  visitado:           'bg-blue-100 text-blue-800',
  retornar:           'bg-amber-100 text-amber-800',
  sem_interesse:      'bg-red-100 text-red-800',
  novo_cliente:       'bg-green-100 text-green-800',
  cliente_recuperado: 'bg-mm-gold-lt text-mm-gold-dk',
}

export interface Visita {
  id: string
  representante_id: string
  representante?: Usuario
  rota_id?: string
  nome_estabelecimento: string
  cidade: string
  data: string
  hora_chegada?: string
  hora_saida?: string
  tempo_permanencia_min?: number
  contato?: string
  cargo_contato?: string
  telefone?: string
  observacoes?: string
  resultado?: ResultadoVisita
  tipo_visita?: TipoVisita
  foto_url?: string
  justificativa_kit?: string
  data_retorno?: string
  checkin_lat?: number
  checkin_lng?: number
  checkin_hora?: string
  checkout_hora?: string
  checkin_validado?: boolean
  criado_em: string
  atualizado_em?: string
}

// ─── INDICADORES ─────────────────────────────────────────────────
export interface IndicadorDiario {
  representante_id: string
  data: string
  total_visitas: number
  total_km: number
  tempo_campo_min: number
  novos_clientes: number
  conversoes: number
}

// ─── METAS COMERCIAIS ────────────────────────────────────────────
export interface MetaComercial {
  id: string
  usuario_id: string          // nome real da coluna no banco
  representante?: Usuario
  mes: number
  ano: number
  meta_visitas: number
  meta_clientes: number       // nome real da coluna no banco
  meta_conversoes: number
  meta_kits: number           // novo campo
  criado_em?: string
}

export interface ResultadoMeta {
  meta: MetaComercial
  realizado_visitas: number
  realizado_clientes: number
  realizado_conversoes: number
  realizado_kits: number
  pct_visitas: number
  pct_clientes: number
  pct_conversoes: number
  pct_kits: number
}

export function statusMeta(pct: number): 'danger' | 'warning' | 'success' {
  if (pct < 50) return 'danger'
  if (pct < 80) return 'warning'
  return 'success'
}

// ─── KITS COMERCIAIS ─────────────────────────────────────────────
export interface KitComercial {
  id: string
  representante_id: string
  representante?: Usuario
  cliente_nome: string
  cliente_cidade?: string
  cnpj?: string
  data_envio: string
  convertido: boolean
  data_conversao?: string
  justificativa?: string
  criado_por?: string
  criado_em: string
  atualizado_em?: string
}

// ─── CARTEIRA DE CLIENTES ─────────────────────────────────────────
export type StatusCliente = 'ativo' | 'inativo' | 'prospect' | 'perdido'

export interface CarteiraCliente {
  id: string
  representante_id: string
  representante?: Usuario
  nome_empresa: string
  cnpj?: string
  telefone?: string
  email?: string
  ramo_atuacao?: string
  cidade?: string
  estado?: string
  regiao?: string
  status: StatusCliente
  data_inicio?: string
  observacoes?: string
  criado_por?: string
  criado_em: string
  atualizado_em?: string
}

// ─── PROSPECTS ───────────────────────────────────────────────────
export type StatusProspect = 'pendente' | 'convertido' | 'perdido'

export interface Prospect {
  id: string
  representante_id: string
  representante?: Usuario
  cliente_id?: string
  nome_empresa: string
  cnpj?: string
  telefone?: string
  email?: string
  cidade?: string
  estado?: string
  status: StatusProspect
  motivo_perda?: string
  data_primeiro_contato: string
  data_conversao?: string
  ultimo_alerta_em?: string
  criado_em: string
  atualizado_em?: string
}

// ─── PROSPECT CONCORRENTE ────────────────────────────────────────
export interface ProspectConcorrente {
  id: string
  representante_id: string
  representante?: Usuario
  nome_empresa: string
  cnpj: string
  telefone: string
  email: string
  ramo_atuacao: string
  razao_social_concorrente: string
  cidade?: string
  estado?: string
  status: StatusProspect
  motivo_perda?: string
  data_primeiro_contato: string
  observacoes?: string
  criado_em: string
  atualizado_em?: string
}

// ─── CRM LEMBRETES ───────────────────────────────────────────────
export type StatusLembrete = 'pendente' | 'realizado' | 'cancelado'

export interface CrmLembrete {
  id: string
  representante_id: string
  visita_id?: string
  cliente_nome: string
  data_retorno: string
  observacoes?: string
  status: StatusLembrete
  email_enviado: boolean
  email_enviado_em?: string
  criado_em: string
  atualizado_em?: string
}

// ─── HISTÓRICO DE CONVERSÕES ─────────────────────────────────────
export interface HistoricoConversao {
  id: string
  representante_id: string
  prospect_id?: string
  cliente_id?: string
  kit_comercial_id?: string
  data_conversao: string
  observacoes?: string
  criado_em: string
}

// ─── HISTÓRICO DE TROCA DE REPRESENTANTE ─────────────────────────
export interface HistoricoTrocaRepresentante {
  id: string
  cliente_id: string
  representante_anterior_id?: string
  representante_novo_id?: string
  motivo?: string
  trocado_por?: string
  trocado_em: string
}

// ─── FUNIL ───────────────────────────────────────────────────────
export interface EtapaFunil {
  label: string
  valor: number
  cor: string
}

export interface DadosFunil {
  prospectados: number
  visitados: number
  negociacao: number
  convertidos: number
  pct_visita: number
  pct_negociacao: number
  pct_conversao: number
}

// ─── DASHBOARD DIRETORIA ─────────────────────────────────────────
export interface FiltrosDiretoria {
  periodo_inicio?: string
  periodo_fim?: string
  representante_id?: string
  cidade?: string
  estado?: string
  regiao?: string
}

export interface DashboardDiretoria {
  prospectados_mes: number
  conversoes_mes: number
  taxa_conversao: number
  kits_enviados_mes: number
  km_total_mes: number
  representantes_ativos: number
  cidades_visitadas: number
  tempo_medio_visita_min: number
  top3: { nome: string; conversoes: number; visitas: number }[]
  meta_equipe_pct: number
  visitas_semana: number
  visitas_por_tipo: Record<TipoVisita, number>
  reclamacoes_mes: number
  treinamentos_mes: number
}

// ─── APIS ────────────────────────────────────────────────────────
export interface ViaCEPResponse {
  cep: string
  logradouro: string
  complemento: string
  bairro: string
  localidade: string
  uf: string
  erro?: boolean
}

export interface NominatimResult {
  lat: string
  lon: string
  display_name: string
}
