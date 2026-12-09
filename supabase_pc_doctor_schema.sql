-- =============================================================================
-- Sovira PC Doctor Schema (Isolated tables for easy future repo split)
-- Run this SQL once in your Supabase Dashboard -> SQL Editor
-- =============================================================================

-- 1. Single-use owner pairing codes (expires after 15 minutes)
CREATE TABLE IF NOT EXISTS public.pc_doctor_pairing_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  label TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  pc_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pc_doctor_pairing_code ON public.pc_doctor_pairing_codes(code);
CREATE INDEX IF NOT EXISTS idx_pc_doctor_pairing_user ON public.pc_doctor_pairing_codes(user_id);

-- 2. Paired Windows PCs (No PC can be controlled without owner entering pairing code first)
CREATE TABLE IF NOT EXISTS public.pc_doctor_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  hostname TEXT NOT NULL DEFAULT 'Windows-PC',
  os_version TEXT NOT NULL DEFAULT 'Windows',
  cpu_model TEXT NOT NULL DEFAULT 'Unknown CPU',
  total_ram_gb NUMERIC(6, 1) DEFAULT 0,
  device_token_hash TEXT NOT NULL UNIQUE,
  metrics JSONB,
  paired_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pc_doctor_devices_user ON public.pc_doctor_devices(user_id);
CREATE INDEX IF NOT EXISTS idx_pc_doctor_devices_token_hash ON public.pc_doctor_devices(device_token_hash);

-- 3. Remote command queue (Scan Now, Clean Junk, Restart PC)
CREATE TABLE IF NOT EXISTS public.pc_doctor_commands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pc_id UUID NOT NULL REFERENCES public.pc_doctor_devices(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('scan', 'clean_junk', 'restart')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  message TEXT NOT NULL DEFAULT '',
  result JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_pc_doctor_commands_pc_status ON public.pc_doctor_commands(pc_id, status);
CREATE INDEX IF NOT EXISTS idx_pc_doctor_commands_created ON public.pc_doctor_commands(created_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.pc_doctor_pairing_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pc_doctor_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pc_doctor_commands ENABLE ROW LEVEL SECURITY;

-- Policies: Owners can only view/manage their own pairing codes, PCs, and commands
DROP POLICY IF EXISTS "Users manage own pairing codes" ON public.pc_doctor_pairing_codes;
CREATE POLICY "Users manage own pairing codes"
  ON public.pc_doctor_pairing_codes
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own PCs" ON public.pc_doctor_devices;
CREATE POLICY "Users manage own PCs"
  ON public.pc_doctor_devices
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own PC commands" ON public.pc_doctor_commands;
CREATE POLICY "Users manage own PC commands"
  ON public.pc_doctor_commands
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Explicit table grants for Supabase roles (RLS still enforces per-user isolation)
GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pc_doctor_pairing_codes TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pc_doctor_devices TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pc_doctor_commands TO authenticated, service_role;
