// Publiczny adres i klucz projektu Supabase. Klucz "publishable" jest jawny z założenia:
// dostęp do danych pilnują reguły w bazie (supabase/schema.sql), a nie ten klucz.
// Zmienne VITE_SUPABASE_* służą tylko do testów na lokalnej bazie.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? 'https://yigsduwcjlgkoeyykvbt.supabase.co'
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_buvTLnRABAeSCy3j7gTLDg_T19j1eBk'
