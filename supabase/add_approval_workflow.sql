-- =====================================================
-- ADD MULTI-LEVEL APPROVAL WORKFLOW COLUMNS
-- Run this in Supabase SQL Editor
-- =====================================================

-- Add columns for 2-level approval workflow
ALTER TABLE purchase_requests
ADD COLUMN IF NOT EXISTS approver_level1_id UUID REFERENCES users(id),
ADD COLUMN IF NOT EXISTS approver_level2_id UUID REFERENCES users(id),
ADD COLUMN IF NOT EXISTS approval_level1_status TEXT DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS approval_level2_status TEXT DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS approval_level1_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS approval_level2_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS approval_level1_note TEXT,
ADD COLUMN IF NOT EXISTS approval_level2_note TEXT;

-- Create index for faster queries on approvers
CREATE INDEX IF NOT EXISTS idx_approver_level1 ON purchase_requests(approver_level1_id);
CREATE INDEX IF NOT EXISTS idx_approver_level2 ON purchase_requests(approver_level2_id);

-- Comment for documentation
COMMENT ON COLUMN purchase_requests.approver_level1_id IS 'ID of Level 1 approver (e.g. Department Manager)';
COMMENT ON COLUMN purchase_requests.approver_level2_id IS 'ID of Level 2 approver (e.g. Director)';
COMMENT ON COLUMN purchase_requests.approval_level1_status IS 'pending | approved | rejected';
COMMENT ON COLUMN purchase_requests.approval_level2_status IS 'pending | approved | rejected';
