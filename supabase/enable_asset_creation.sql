-- Enable RLS on assets table if not already enabled
ALTER TABLE assets ENABLE ROW LEVEL SECURITY;

-- Policy to allow authenticated users to INSERT assets
-- Check if policy exists first to avoid error, or just drop and recreate
DROP POLICY IF EXISTS "Enable insert for authenticated users" ON assets;
CREATE POLICY "Enable insert for authenticated users" 
ON assets FOR INSERT 
TO authenticated 
WITH CHECK (true);

-- Policy to allow authenticated users to UPDATE assets
DROP POLICY IF EXISTS "Enable update for authenticated users" ON assets;
CREATE POLICY "Enable update for authenticated users" 
ON assets FOR UPDATE 
TO authenticated 
USING (true);

-- Ensure SELECT is also enabled (usually is, but good to be sure)
DROP POLICY IF EXISTS "Enable read access for all users" ON assets;
CREATE POLICY "Enable read access for all users" 
ON assets FOR SELECT 
TO authenticated 
USING (true);
