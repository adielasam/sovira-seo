-- =============================================================================
-- Sovira PC Doctor v1.4.0 — Hardware-Locked One-Time Licensing & Trial Schema
-- Run this SQL once in your Supabase Dashboard -> SQL Editor
-- =============================================================================

-- 1. Creator-issued & Paystack-issued one-time licence keys (₦4,000 per PC)
CREATE TABLE IF NOT EXISTS public.pc_doctor_licenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'unused' CHECK (status IN ('unused', 'used', 'revoked')),
  buyer_name TEXT,
  buyer_email TEXT,
  buyer_phone TEXT,
  school_name TEXT,
  payment_method TEXT NOT NULL DEFAULT 'admin_manual' CHECK (
    payment_method IN ('paystack', 'bank_transfer', 'admin_manual', 'school_pack')
  ),
  payment_reference TEXT,
  amount_ngn INTEGER NOT NULL DEFAULT 4000,
  hardware_dna_hash TEXT,
  hardware_dna_preview JSONB,
  activated_at TIMESTAMPTZ,
  last_verified_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pc_doctor_licenses_code ON public.pc_doctor_licenses(code);
CREATE INDEX IF NOT EXISTS idx_pc_doctor_licenses_status ON public.pc_doctor_licenses(status);
CREATE INDEX IF NOT EXISTS idx_pc_doctor_licenses_dna ON public.pc_doctor_licenses(hardware_dna_hash);
CREATE INDEX IF NOT EXISTS idx_pc_doctor_licenses_ref ON public.pc_doctor_licenses(payment_reference);

-- 2. Server-tracked 14-day hardware-bound trials (prevents infinite trial resets on reinstall)
CREATE TABLE IF NOT EXISTS public.pc_doctor_trials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hardware_dna_hash TEXT NOT NULL UNIQUE,
  hostname TEXT,
  os_version TEXT,
  hardware_dna_preview JSONB,
  trial_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  trial_expires_at TIMESTAMPTZ NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  converted_license_code TEXT
);

CREATE INDEX IF NOT EXISTS idx_pc_doctor_trials_dna ON public.pc_doctor_trials(hardware_dna_hash);

-- Row Level Security: only service_role (server APIs) accesses raw licence tables directly
ALTER TABLE public.pc_doctor_licenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pc_doctor_trials ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pc_doctor_licenses TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pc_doctor_trials TO service_role;
