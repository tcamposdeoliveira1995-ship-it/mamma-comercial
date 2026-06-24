# Mamma Rota Inteligente

Sistema de Gestão Comercial Externa da Mamma Mia Salgados.

## Stack
- Next.js 15 · TypeScript · Tailwind CSS
- Supabase (Auth + PostgreSQL)
- Vercel (deploy)
- ViaCEP + Nominatim/OSM (gratuito)

## Instalação

```bash
# 1. Instalar dependências
npm install

# 2. Configurar variáveis de ambiente
cp .env.example .env.local
# Editar .env.local com suas credenciais Supabase

# 3. Executar localmente
npm run dev
```

## Banco de Dados (Supabase)

No painel do Supabase → SQL Editor → colar e executar:
`supabase/migrations/001_initial.sql`

## Deploy na Vercel

```bash
# Instalar Vercel CLI
npm i -g vercel

# Deploy
vercel

# Configurar variáveis no painel Vercel:
# NEXT_PUBLIC_SUPABASE_URL
# NEXT_PUBLIC_SUPABASE_ANON_KEY
```

## Telas Implementadas

| Tela | Rota | Perfil |
|---|---|---|
| Login | `/login` | Todos |
| Dashboard | `/dashboard` | Todos |
| Nova Rota | `/rotas/nova` | Todos |
| Minhas Rotas | `/rotas` | Todos |
| Visitas + Check-in GPS | `/visitas` | Todos |
| Indicadores | `/indicadores` | Todos |
| Metas Comerciais | `/metas` | Gerente/Admin |
| Funil Comercial | `/funil` | Gerente/Admin/Diretoria |
| Relatórios + PDF + CSV | `/relatorios` | Todos |
| Representantes | `/representantes` | Gerente/Admin/Diretoria |
| Diretoria | `/diretoria` | Admin/Diretoria |
| Configurações | `/configuracoes` | Todos |

## Perfis

- `representante` — acesso às próprias rotas e visitas
- `gerente` — visão da equipe, metas, funil
- `admin` — tudo incluindo painel diretoria
- `diretoria` — painel executivo (somente leitura)

## Rodapé
Mamma Mia — Gestão Inteligente
© 2026 By Thalita Campos — Processos e Automações
