# Blueprint

Video and photo social app: video uploads up to 20 minutes, photo posts with music, live streams up to 2 hours.

## Set up
1. Create a Supabase project.
2. SQL Editor: run `schema.sql` once, then `update-all.sql` (safe to run again any time).
3. Project Settings > API: put the Project URL and publishable key in `config.js`.
4. Authentication > Sign In / Providers > Email: turn off "Confirm email" while testing.
5. Deploy the folder to GitHub Pages. Authentication > URL Configuration: set Site URL to your Pages link.
6. Moderator: the `bp_admins` statement near the bottom of `update-all.sql` makes one email a moderator. Change the email there if needed.
7. Fill in the [brackets] in `terms.html` and `privacy.html` and have a lawyer review them.

## Files
index.html, blueprint-profile.js, blueprint-supabase.js, blueprint-extra.js, blueprint-messages.js, blueprint-sound.js, blueprint-upload.js, blueprint-feed.js, blueprint-safety.js, blueprint-settings.js, blueprint-install.js, blueprint-notify.js, blueprint-sounds.js, blueprint-editor.js, blueprint-mp3.js, blueprint-explore.js, blueprint-guides.js, blueprint-verify.js, blueprint-ads.js, blueprint-gifts.js, paystack.ts, blueprint-ui.css, debug.html, send-push.ts, vapid.html, manifest.json, sw.js, icons (icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png, favicon-48.png), config.js, schema.sql, update-all.sql, terms.html, privacy.html, TESTING.md

## Optional config.js settings
```js
window.BLUEPRINT_CONFIG = {
  url: '...', key: '...',
  maxMB: 50,            // match your Storage file limit (free plan: 50)
  maxViewers: 8,        // viewers per live (direct phone-to-phone video)
  iceServers: [         // add a TURN relay so lives connect on every mobile network
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'turn:YOUR_TURN_HOST:3478', username: 'USER', credential: 'PASSWORD' }
  ]
};
```
TURN relays are sold by services such as Metered, Twilio or Cloudflare, or you can run your own (coturn).

## Limits and notes
- Free Supabase plan: 50 MB per file. Bigger videos are compressed in the browser (takes about as long as the video) or need a paid plan.
- Lives are direct phone-to-phone video for a handful of viewers. For big audiences use LiveKit, Agora or Mux.
- Private messages are protected by database rules but not end-to-end encrypted.
- Reports appear in Me > Settings > Moderation (admins only) and in the `bp_reports` table.
- Run the health check in Me > Settings any time something seems broken. Follow `TESTING.md` before inviting people.

## Install as an app (PWA)
Open the site on a phone: Android Chrome offers Install app; on iPhone use Safari > Share > Add to Home Screen. Me > Settings > Account and help has an Install button too.
When you release an update, change the version number (20261209a) in `index.html` (meta and script tags), `blueprint-settings.js` and `sw.js` so phones pick it up.
Store listings later: Android via PWABuilder or Bubblewrap (Google Play developer account), iPhone via a Capacitor wrapper (Apple Developer account and App Review; user-generated content apps need reporting, blocking and moderation, which Blueprint has).

## Phone alerts (push) setup
1. Open `vapid.html` on your site and tap Make my keys. Put the public key in `config.js` as `vapidKey: '...'`. Keep the private key secret.
2. Supabase > Edge Functions > Deploy a new function > via Editor. Name it `send-push`, paste `send-push.ts`, deploy, then switch **Verify JWT** off in the function's settings.
3. Supabase > Edge Functions > Secrets: add `VAPID_PUBLIC`, `VAPID_PRIVATE`, `VAPID_SUBJECT` (like `mailto:you@example.com`) and `PUSH_SECRET` (a long random string).
4. In the SQL Editor (do not save this in GitHub) run, with your own values:
```sql
insert into public.bp_push_config (key, value) values
  ('url', 'https://YOUR-PROJECT-REF.supabase.co/functions/v1/send-push'),
  ('secret', 'THE_SAME_PUSH_SECRET')
on conflict (key) do update set value = excluded.value;
```
5. In the app: Me > Settings > Notifications > Turn on, then Test. On iPhone (iOS 16.4+) install Blueprint to the home screen first.

## config.js: a common mistake
Every line inside the braces needs a comma after it except the last, and text values need quotes:
```js
window.BLUEPRINT_CONFIG = {
  url: 'https://YOUR-REF.supabase.co',
  key: 'YOUR_PUBLISHABLE_KEY',
  vapidKey: 'YOUR_PUBLIC_VAPID_KEY',
  jamendoId: 'YOUR_JAMENDO_CLIENT_ID'
};
```
If config.js has a mistake the app falls back to demo mode (no real videos or profile) and shows a red message at the top. Open `debug.html` to see exactly what is wrong.

## Editor and sounds
- In the post sheet, choose a video or photos, then tap Edit. You can trim and change speed, add music, change the look, remove a colour (green screen) and add text.
- Music: Blueprint Sounds (artists upload their own tracks, including Naija music) and free Creative Commons music from Jamendo (get a free client ID at devportal.jamendo.com and set `jamendoId`). Read Jamendo's terms before using it in a business. Popular commercial songs cannot be included without licences.
- Music from the library plays from its source and shows its credit. Music from your phone is mixed into the video.

## Original sounds and Explore previews
- When posting a video, "Let others use this video's sound" (on by default) turns its audio into an MP3 (videos up to 3 minutes, silent videos are skipped). The sound appears under the post with a ♪ line; tapping it opens Use this sound, Preview and Download MP3.
- Explore tiles show a picture and play a muted preview of the first 3 seconds while visible (a still picture only if the phone has Data Saver on).

- Every video shows its sound: a moving ♪ line at the bottom and a spinning disc on the right. Tap either to open the Sound page (how many videos use it, preview, Use this sound, Download MP3). Great for sound challenges.

## Accounts and passwords
- Sign in and Create account are separate screens. Sign-up asks for full name, username, email, date of birth (private), country and interests (optional), password twice, and agreement to the terms. People under 18 must tick a parent or guardian box; under 16 cannot join (change `minAge` in config.js to adjust the client check, and the 16 in section 16 of update-all.sql).
- Forgot password sends an email link that comes back to your site and asks for a new password. In Supabase > Authentication > URL Configuration, your site URL must be in Redirect URLs.
- Supabase's built-in email sender has a very small hourly limit. Before real users arrive, add your own email service (Authentication > SMTP Settings) with Resend, Brevo or similar, so confirmation and reset emails are not blocked.

## Blueprints tab
Guides are posts whose caption has numbered steps (1. 2. 3.). The tab has Discover, Continue, Saved and Mine, category chips and search. Each guide opens a checklist with progress that is remembered per person (bp_progress). "Make one" opens the post sheet with a steps template.

## Smooth playback
The feed uses two shared video players (current and next). The next video loads only after the current one has buffered ahead. Music from a sound plays only while its video is actually playing. High quality uploads can be optimized (resized to 1280 pixels, about 2.5 Mbps) before posting.

## Verified badge
Everyone in `bp_admins` is verified automatically when update-all.sql runs. Other people apply in Me > Settings > Get verified; admins review under Settings > Verification requests (approve, decline with a reason, or verify/remove a username directly). Badges cannot be set by users. Display names cannot contain tick symbols.

## Sponsored posts (ads)
Admins create ads in Me > Settings > Ads manager: advertiser, headline, optional text, button text, an https link, a video or picture, dates, how often to appear (every 3 to 20 posts), an optional view cap and an adults-only switch. Ads are labelled "Sponsored", are not personalised, and the manager shows views, taps and tap rate. To sell a slot, agree the price with the brand, take payment yourself (for example a Paystack invoice), then create the ad. Check what each brand is advertising before you publish.

## Coins, gifts and payouts (Paystack)
Adults (18+) buy coins with Paystack, then send gifts (Rose, Heart, Talking Drum, Fire, Crown, Cash Blaster, Lion, Universe) on live streams. The animation plays for everyone watching. The creator earns 50% of the gift value in naira (change `creator_share`, `coin_value_kobo` and `min_payout_kobo` in the bp_money_config table). Creators ask to cash out in Me > Settings > Coins and earnings; admins pay them from the Paystack dashboard or their bank, then mark the request paid under Payout requests.
Setup: 1) put `paystackKey: 'pk_test_...'` (public key) in config.js. 2) Deploy `paystack.ts` as an Edge Function named `paystack` with Verify JWT off. 3) Add the secret `PAYSTACK_SECRET_KEY` (your sk_test key) in Edge Functions > Secrets. 4) In Paystack > Settings > API Keys & Webhooks set the Test Webhook URL to https://YOUR-REF.supabase.co/functions/v1/paystack. 5) Run update-all.sql. Test with the test cards shown in the Paystack dashboard. Switch to live keys only after a registered business and a lawyer have checked the terms.

## Bandwidth saver
Video downloads are the biggest cost. Every new post gets a small poster picture (about 20 to 40 KB). Grids (Explore, profiles, Blueprints, sound pages) show posters, never videos. Only one Explore tile plays a 3 second muted preview at a time. The feed loads only the video on screen; the next video loads just its header until you reach it. New uploads are cached for a year and encoded at up to about 1.8 Mbps. Before launch, consider serving videos from a video host such as Cloudflare R2 or Bunny so Supabase bandwidth stays small.

Every new video also gets a 3 second preview (about 100 KB) shown in Explore while the tile is on screen. Posts made before this update show a still picture or a coloured tile.

## Cloudflare R2 for files (keeps Supabase data-out low)
Supabase keeps sign-in, the database rows, chat, payments and notifications. Videos, photos, sounds, ads and profile pictures go to one R2 bucket, in folders named after the old buckets (videos/, media/, sounds/, ads/, avatars/). Each post, sound and ad row remembers where its files are (`store` = supabase or r2), so older Supabase files keep working. Live streams do not use R2; only saved replays do.
Setup: 1) R2 bucket > Settings: turn on public access (a custom domain on your own site is best; the r2.dev address is for testing). 2) R2 bucket > Settings > CORS policy: allow your site (https://YOURNAME.github.io) with methods GET, PUT, HEAD and headers *. 3) R2 > Manage API tokens: create a token with Object Read and Write for this bucket. 4) Supabase > Edge Functions: deploy `r2-sign` (Verify JWT off is fine; it checks the sign-in itself) and add secrets R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET. 5) config.js: add r2Base: 'https://your-public-address' (no slash at the end). 6) Run update-all.sql. Deleted rows queue their R2 files in bp_r2_trash; admins can empty it with the purge action.

## Thumbnails
Every posted video gets a small picture (made on the phone; if that fails it tries again from the uploaded file). Posts in R2 that still have none show the video's first frame. Me > Settings > Account and help > "Fix video thumbnails" makes the missing pictures for your own older videos.
