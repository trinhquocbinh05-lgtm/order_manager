-- 1. Create user in Supabase Auth (Safe Insert)
DO $$
DECLARE
  new_user_id uuid := uuid_generate_v4();
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'mindx@factory.vn') THEN
    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      recovery_sent_at,
      last_sign_in_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      new_user_id,
      'authenticated',
      'authenticated',
      'mindx@factory.vn',
      crypt('Adminforever', gen_salt('bf')),
      now(),
      NULL,
      now(),
      '{"provider":"email","providers":["email"]}',
      '{}',
      now(),
      now(),
      '',
      '',
      '',
      ''
    );
  END IF;
END $$;

-- 2. Insert into public.users with Dynamic Role Lookup
DO $$
DECLARE
  admin_role_id uuid;
BEGIN
  -- Find the UUID for 'admin' role
  SELECT id INTO admin_role_id FROM public.roles WHERE name = 'admin' LIMIT 1;

  -- Insert or Update user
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
  )
  SELECT 
      id,
      email,
      'Admin MindX',
      '0909000999',
      'https://ui-avatars.com/api/?name=Admin+MindX&background=0D8ABC&color=fff',
      'IT',
      admin_role_id, -- Use the found UUID
      'ADM009',
      now(),
      now()
  FROM auth.users
  WHERE email = 'mindx@factory.vn'
  ON CONFLICT (id) DO UPDATE SET
      role_id = EXCLUDED.role_id,
      full_name = EXCLUDED.full_name;
END $$;
