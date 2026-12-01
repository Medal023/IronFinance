import { createClient } from '@supabase/supabase-js';
const url=import.meta.env.VITE_SUPABASE_URL?.trim();
const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
if (key && (key.startsWith('sb_secret_') || key.startsWith('eyJ'))) throw new Error('Use somente a chave moderna sb_publishable_, nunca uma chave secreta ou JWT legado.');
export const supabase = url && key && key.startsWith('sb_publishable_') ? createClient(url,key) : null;
