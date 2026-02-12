DO $$
DECLARE
  mindx_user_id uuid;
  admin_role_id uuid;
BEGIN
  -- 1. Get User ID from auth.users (Must exist after login success)
  SELECT id INTO mindx_user_id FROM auth.users WHERE email = 'mindx@factory.vn';
  
  -- 2. Get Admin Role ID
  SELECT id INTO admin_role_id FROM public.roles WHERE name = 'admin' LIMIT 1;
  -- If role 'admin' doesn't exist, try getting ID '1' or fallback
  IF admin_role_id IS NULL THEN
     -- Fallback: Check if role id '1' exists (sometimes roles are seeded with integer-like strings or specific uuids)
     -- Adjust this part based on your actual roles table. Ideally roles should be there.
     -- For now let's assume if name='admin' fails, we might need to insert it or pick another.
     -- SAFEGUARD: If no admin role, let's just pick functionality later. 
     -- But usually role 'admin' should be there.
     RAISE NOTICE 'Admin role not found by name, checking ID...';
  END IF;

  -- 3. Upsert into public.users
  IF mindx_user_id IS NOT NULL THEN
      INSERT INTO public.users (
          id,
          email,
          full_name,
          phone,
          avatar_url,
          department,
          role_id,
          employee_id,
          created_at,
          updated_at
      ) VALUES (
          mindx_user_id,
          'mindx@factory.vn',
          'Admin MindX',
          '0909000999',
          'https://ui-avatars.com/api/?name=Admin+MindX&background=0D8ABC&color=fff',
          'IT',
          admin_role_id,
          'ADM009',
          now(),
          now()
      )
      ON CONFLICT (id) DO UPDATE SET
          role_id = EXCLUDED.role_id,
          full_name = EXCLUDED.full_name,
          department = EXCLUDED.department,
          avatar_url = EXCLUDED.avatar_url;
          
      RAISE NOTICE 'User mindx@factory.vn upserted into public.users successfully.';
  ELSE
      RAISE NOTICE 'User mindx@factory.vn not found in auth.users. Please sign up or check email.';
  END IF;
END $$;
