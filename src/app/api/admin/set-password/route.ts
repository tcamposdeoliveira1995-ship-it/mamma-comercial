// src/app/api/admin/set-password/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'

export async function POST(req: NextRequest) {
  try {
    const { userId, novaSenha } = await req.json()

    if (!userId || !novaSenha) {
      return NextResponse.json({ error: 'Dados incompletos.' }, { status: 400 })
    }
    if (novaSenha.length < 6) {
      return NextResponse.json({ error: 'A senha deve ter ao menos 6 caracteres.' }, { status: 400 })
    }

    // 1. Confirma que quem está chamando é admin/gerente/diretoria
    const supabaseServer = await createServerClient()
    const { data: { user } } = await supabaseServer.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 })
    }

    const { data: perfilLogado } = await supabaseServer
      .from('perfis')
      .select('perfil')
      .eq('id', user.id)
      .single()

    if (!['admin', 'gerente', 'diretoria'].includes(perfilLogado?.perfil ?? '')) {
      return NextResponse.json({ error: 'Sem permissão para esta ação.' }, { status: 403 })
    }

    // 2. Usa a service_role key para efetivamente trocar a senha do alvo
    const supabaseAdmin = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      password: novaSenha,
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json({ error: 'Erro inesperado ao definir senha.' }, { status: 500 })
  }
}
