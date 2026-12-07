// Live "people listening right now" counter.
// Uses Supabase Realtime Presence: each open browser joins a shared channel,
// and Supabase tells us how many are currently connected. When a tab closes,
// the browser disconnects and the count updates automatically for everyone.
//
// SETUP (one time):
//   1. Create a free project at https://supabase.com
//   2. Project Settings -> API -> copy "Project URL" and "anon public" key
//   3. Paste them into the two constants below
//   4. Deploy the site (e.g. GitHub Pages). Locally you'll just see "1" (you).
//
// The anon key is SAFE to put in public code — it's designed to be public,
// and here we only use Realtime Presence (no database access at all).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://fsagdldefllmwrlnehqi.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_CYEY4dx_Ow28vrvi1uSqgQ_uN3FTpgJ';

const countEl = document.getElementById('listener-count');
const lineEl = countEl ? countEl.closest('.listeners') : null;

// Do nothing until the keys are filled in, so the static fallback number stays.
const keysReady =
  countEl &&
  !SUPABASE_URL.includes('YOUR-PROJECT') &&
  !SUPABASE_ANON_KEY.includes('YOUR-ANON');

if (keysReady) {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  const channel = supabase.channel('listeners', {
    config: { presence: { key: crypto.randomUUID() } },
  });

  channel
    .on('presence', { event: 'sync' }, () => {
      const online = Object.keys(channel.presenceState()).length;
      countEl.textContent = online;
      if (lineEl) lineEl.hidden = false; // show the line once the real number is in
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        channel.track({ online_at: new Date().toISOString() });
      }
    });
}
