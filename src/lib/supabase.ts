
import { createClient } from '@supabase/supabase-js';

// [CONFIG] Environment Variables
// We access Vite's imported environment variables here.
// Note: These must be prefixed with VITE_ to be exposed to the client-side bundle.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * [UTILITY] Configuration Check
 * Used by AuthContext and other services to determine if we should:
 * - A: Connect to real backend (Production/Dev with credentials)
 * - B: Active "Mock Mode" for demo purposes
 */
export const isSupabaseConfigured = () => {
    return (
        !!supabaseUrl &&
        !!supabaseAnonKey &&
        supabaseUrl !== 'your_supabase_url_here' &&
        supabaseAnonKey !== 'your_supabase_anon_key_here'
    );
};

// [CLIENT] Singleton Instance
// We export a single configured instance to be reused across the app.
// If credentials are missing, we still create a client (to satisfy type checkers)
// but it will fail network requests, which is why `isSupabaseConfigured()` checks are vital.
export const supabase = createClient(
    supabaseUrl || 'https://placeholder-url.com',
    supabaseAnonKey || 'placeholder-key'
);
