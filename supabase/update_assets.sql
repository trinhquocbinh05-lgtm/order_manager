-- Add missing columns
ALTER TABLE assets ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE assets ADD COLUMN IF NOT EXISTS specification text;

-- Re-apply RLS policies just in case
ALTER TABLE assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enable insert for authenticated users" ON assets;
CREATE POLICY "Enable insert for authenticated users" 
ON assets FOR INSERT 
TO authenticated 
WITH CHECK (true);

DROP POLICY IF EXISTS "Enable update for authenticated users" ON assets;
CREATE POLICY "Enable update for authenticated users" 
ON assets FOR UPDATE 
TO authenticated 
USING (true);

DROP POLICY IF EXISTS "Enable read access for all users" ON assets;
CREATE POLICY "Enable read access for all users" 
ON assets FOR SELECT 
TO authenticated 
USING (true);
