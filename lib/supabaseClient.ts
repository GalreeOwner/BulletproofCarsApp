import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Next.js stores every database reply in its fetch cache, keyed by the request (headers
// included), and keeps that store between builds. On 15 Dec 2026 a build reused day-old
// replies: the list of pages was new, the data on them old, so every newly added car showed
// "not found". Turning the cache off (`cache: "no-store"`) is not an option: Next then
// refuses to pre-build the pages. So each server process labels its requests with its own
// start time. A new build or server never matches an old reply, while the thousands of
// pages one build renders still share each reply instead of asking the database again.
// Server-side only (lib/library.ts); never import this into a browser component.
const FETCH_GENERATION = String(Date.now());

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: { headers: { "x-tuunup-fetch-generation": FETCH_GENERATION } },
});
