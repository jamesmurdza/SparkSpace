// lib/supabaseClient.ts
import { createClient } from "@supabase/supabase-js";

const supabaseUrl =  "https://jnakrzfjyhjbgoaueuod.supabase.co";
const supabaseAnonKey =  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpuYWtyemZqeWhqYmdvYXVldW9kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTI3MzIzMzAsImV4cCI6MjA2ODMwODMzMH0.mn5Wn7xWWWXKhkhzLZoI43aYDxIRMHdNXLNeB3zaZPk";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
