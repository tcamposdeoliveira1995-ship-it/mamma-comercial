-- ============================================================
-- MAMMA ROTA INTELIGENTE — Schema completo v2
-- supabase/migrations/001_initial.sql
-- ============================================================

-- PERFIS
CREATE TABLE perfis (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  nome TEXT NOT NULL,
  email TEXT NOT NULL,
  perfil TEXT NOT NULL DEFAULT 'representante'
    CHECK (perfil IN ('representante', 'gerente', 'admin', 'diretoria')),
  empresa TEXT DEFAULT 'Mamma Mia Salgados',
  ativo BOOLEAN DEFAULT true,
  criado_em TIMESTAMPTZ DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ DEFAULT NOW()
);

-- ROTAS
CREATE TABLE rotas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  representante_id UUID REFERENCES perfis(id) ON DELETE CASCADE NOT NULL,
  data DATE NOT NULL,
  origem TEXT NOT NULL,
  origem_lat FLOAT,
  origem_lng FLOAT,
  destinos JSONB NOT NULL DEFAULT '[]',
  ordem_otimizada JSONB DEFAULT '[]',
  distancia_total_km FLOAT,
  tempo_estimado_min INT,
  economia_estimada_km FLOAT,
  status TEXT DEFAULT 'criada'
    CHECK (status IN ('criada', 'em_andamento', 'concluida', 'cancelada')),
  criado_em TIMESTAMPTZ DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ DEFAULT NOW()
);

-- VISITAS
CREATE TABLE visitas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  representante_id UUID REFERENCES perfis(id) ON DELETE CASCADE NOT NULL,
  rota_id UUID REFERENCES rotas(id) ON DELETE SET NULL,
  nome_estabelecimento TEXT NOT NULL,
  cidade TEXT NOT NULL,
  data DATE NOT NULL,
  hora_chegada TIME,
  hora_saida TIME,
  tempo_permanencia_min INT GENERATED ALWAYS AS (
    CASE
      WHEN hora_chegada IS NOT NULL AND hora_saida IS NOT NULL
      THEN EXTRACT(EPOCH FROM (hora_saida - hora_chegada)) / 60
      ELSE NULL
    END
  ) STORED,
  contato TEXT,
  telefone TEXT,
  observacoes TEXT,
  resultado TEXT CHECK (resultado IN (
    'visitado','retornar','sem_interesse','novo_cliente','cliente_convertido'
  )),
  checkin_lat FLOAT,
  checkin_lng FLOAT,
  checkin_hora TIMESTAMPTZ,
  checkout_hora TIMESTAMPTZ,
  checkin_validado BOOLEAN DEFAULT false,
  criado_em TIMESTAMPTZ DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ DEFAULT NOW()
);

-- METAS COMERCIAIS
CREATE TABLE metas_comerciais (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  representante_id UUID REFERENCES perfis(id) ON DELETE CASCADE NOT NULL,
  mes INT NOT NULL CHECK (mes BETWEEN 1 AND 12),
  ano INT NOT NULL,
  meta_visitas INT DEFAULT 0,
  meta_novos_clientes INT DEFAULT 0,
  meta_conversoes INT DEFAULT 0,
  criado_por UUID REFERENCES perfis(id),
  criado_em TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(representante_id, mes, ano)
);

-- INDICADORES DIÁRIOS
CREATE TABLE indicadores_diarios (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  representante_id UUID REFERENCES perfis(id) ON DELETE CASCADE NOT NULL,
  data DATE NOT NULL,
  total_visitas INT DEFAULT 0,
  total_km FLOAT DEFAULT 0,
  tempo_campo_min INT DEFAULT 0,
  novos_clientes INT DEFAULT 0,
  conversoes INT DEFAULT 0,
  criado_em TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(representante_id, data)
);

-- ─── ROW LEVEL SECURITY ──────────────────────────────────────────

ALTER TABLE perfis ENABLE ROW LEVEL SECURITY;
ALTER TABLE rotas ENABLE ROW LEVEL SECURITY;
ALTER TABLE visitas ENABLE ROW LEVEL SECURITY;
ALTER TABLE metas_comerciais ENABLE ROW LEVEL SECURITY;
ALTER TABLE indicadores_diarios ENABLE ROW LEVEL SECURITY;

-- Helper: perfil do usuário atual
CREATE OR REPLACE FUNCTION perfil_atual()
RETURNS TEXT AS $$
  SELECT perfil FROM perfis WHERE id = auth.uid()
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Perfis
CREATE POLICY "perfis_select" ON perfis FOR SELECT USING (
  auth.uid() = id OR perfil_atual() IN ('gerente','admin','diretoria')
);
CREATE POLICY "perfis_update" ON perfis FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "perfis_insert_admin" ON perfis FOR INSERT WITH CHECK (
  perfil_atual() IN ('admin')
);

-- Rotas
CREATE POLICY "rotas_all" ON rotas FOR ALL USING (
  representante_id = auth.uid() OR perfil_atual() IN ('gerente','admin','diretoria')
);

-- Visitas
CREATE POLICY "visitas_all" ON visitas FOR ALL USING (
  representante_id = auth.uid() OR perfil_atual() IN ('gerente','admin','diretoria')
);

-- Metas
CREATE POLICY "metas_select" ON metas_comerciais FOR SELECT USING (
  representante_id = auth.uid() OR perfil_atual() IN ('gerente','admin','diretoria')
);
CREATE POLICY "metas_insert" ON metas_comerciais FOR INSERT WITH CHECK (
  perfil_atual() IN ('gerente','admin')
);
CREATE POLICY "metas_update" ON metas_comerciais FOR UPDATE USING (
  perfil_atual() IN ('gerente','admin')
);

-- Indicadores
CREATE POLICY "indicadores_all" ON indicadores_diarios FOR ALL USING (
  representante_id = auth.uid() OR perfil_atual() IN ('gerente','admin','diretoria')
);

-- ─── TRIGGERS ────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION set_atualizado_em()
RETURNS TRIGGER AS $$
BEGIN NEW.atualizado_em = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_perfis_updated BEFORE UPDATE ON perfis
  FOR EACH ROW EXECUTE FUNCTION set_atualizado_em();
CREATE TRIGGER tr_rotas_updated BEFORE UPDATE ON rotas
  FOR EACH ROW EXECUTE FUNCTION set_atualizado_em();
CREATE TRIGGER tr_visitas_updated BEFORE UPDATE ON visitas
  FOR EACH ROW EXECUTE FUNCTION set_atualizado_em();

-- Cria perfil ao registrar usuário no Supabase Auth
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO perfis (id, nome, email, perfil)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nome', 'Usuário'),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'perfil', 'representante')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
