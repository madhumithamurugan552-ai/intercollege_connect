import { env } from './env.js';
import { checkSupabaseConnection } from './supabase.js';

export async function connectDatabase() {
  await checkSupabaseConnection();
  console.log(`Supabase connected: ${new URL(env.supabaseUrl).host}`);
}
