import { createClient } from '@supabase/supabase-js';
// Liga por env quando um adulto criar o projeto Supabase. Sem env = modo local neste aparelho.
const url = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_SUPABASE_URL || '';
const anon = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_SUPABASE_ANON_KEY || '';
export const supabase = url && anon ? createClient(url, anon) : null;
export const supabaseLive = Boolean(supabase);
