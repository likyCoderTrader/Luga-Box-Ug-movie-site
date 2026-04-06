import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('⚠️ Supabase environment variables are missing! Please check your .env.local or deployment settings.');
}

export const supabase = createClient(
  supabaseUrl || 'https://invalid-supabase-url.local', 
  supabaseAnonKey || 'invalid-key'
);
