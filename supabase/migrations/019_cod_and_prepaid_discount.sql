-- ============================================================================
-- Migration 019: Cash on Delivery (COD), Prepaid Discount & Partial Advance
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

ALTER TABLE "ShopSettings"
  ADD COLUMN IF NOT EXISTS "codEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "prepaidDiscountPercent" NUMERIC(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "codExtraChargePaise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "codAdvanceAmountPaise" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS "paymentMode" TEXT NOT NULL DEFAULT 'PREPAID',
  ADD COLUMN IF NOT EXISTS "advancePaidPaise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "codBalancePaise" INTEGER NOT NULL DEFAULT 0;

NOTIFY pgrst, 'reload schema';
