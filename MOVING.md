# Moving BookIt to a new web address

Browsers keep each player's games per web address. Games played at
`https://anthonymcguigan.github.io/bookit/` can't be seen at a new domain, so the
game carries them over itself. Both addresses serve this same `index.html`.

## How the move works for players

- **Old address**: a notice sits above the tabs on every game screen, and the start
  screen and menus get a "Move my games" row. One tap opens the new address in a new
  tab and hands over everything: every save slot (big IndexedDB saves too), the
  wrestler library, booker career, settings and the sign-in. Guests stay the same
  guest, so their cloud saves and Community posts come along. Nothing is deleted at
  the old address. Afterwards the old copy lets go of the sign-in (the new address
  uses it now), and the notice says "Your games are at ... now".
- **New address**: the start screen and menus offer "Played at
  anthonymcguigan.github.io/bookit?". It opens the old address, which sends the games
  back. If the new address already has games, the player is asked before they're
  replaced.
- **Move file** (fallback): when the two tabs can't talk (an iPhone home-screen app
  opens links in Safari, pop-ups blocked, a different browser), the old address
  downloads a move file and the new one loads it, from the move screen or from
  Restore a backup. The file holds the sign-in, so players are told to keep it private.

Nothing about moving shows while `MOVE.to` is empty.

## Steps, in order

1. **Pick and buy the domain.**
2. **Host the new address without turning off the old one.** Do **not** add the
   custom domain to this repo's GitHub Pages settings, or to the
   `AnthonyMcGuigan.github.io` repo: GitHub then redirects the `github.io` address to
   the new domain, the old address can never load again, and every save left there is
   stranded. Instead serve this same repo from a second host (for example Cloudflare
   Pages or Netlify, free, connected to `main`) with the new domain, and keep GitHub
   Pages running as it is. Don't set a `Cross-Origin-Opener-Policy` header on the new
   host: it would stop the two tabs from talking (the move file still works).
3. **Supabase** (Authentication → URL Configuration): set Site URL to the new address
   and add it to Redirect URLs. Keep the old address in Redirect URLs until the move
   is over, so sign-in links still work there.
4. **Turn the move on** in `index.html`: set `MOVE.to` (with the slash at the end), and
   optionally `MOVE.date`, the day the new address takes over ("BookIt is moving to
   ... on January 5"). Push to `main`; both addresses update.
5. **Stripe**: in each Payment Link (month, year, tip jar), change After payment →
   redirect to `https://NEW-DOMAIN/?supporter=done`. The webhook (`bright-service`)
   doesn't change. Also check the customer portal's return link.
6. **Google Play (TWA)**: the app's start URL is
   `https://anthonymcguigan.github.io/bookit/index.html?src=play`. Change it to the new
   domain in the app build, and publish `assetlinks.json` at
   `https://NEW-DOMAIN/.well-known/assetlinks.json`. Players who update the app land on
   the new address and use "Bring my games" there.
7. **iPhone app (Capacitor)**: games live inside the app, so nothing moves. Its share
   links and sign-in emails already point at the new address once `MOVE.to` is set.
   Update `ios-app/README.md` and the App Store listing's support/privacy URLs.
8. **Everything else that links to the old address**: privacy policy URL in the store
   listings, r/BookItSim sidebar, Stripe product pages, `android/README.md`,
   `supabase/SUPPORTER.md`.
9. **Search and link previews**: the `<head>` of `index.html` names the old address in
   `canonical`, `og:url`, `og:image`, `twitter:image` and the JSON-LD block, and
   `sitemap.xml` lists it too. Change them all to the new domain (in both copies of the
   site) so search engines and link previews follow the game. Community share links
   (`?c=...`) are built from the address the player is on, so they move by themselves.
10. **Keep the old address up** for months. Its notice keeps sending players over.
   The CSP doesn't need changing: it only allows `'self'` and the Supabase project.

## Where it lives in the code

`index.html`, section "moving to a new web address" (just before boot): `MOVE`
config, `mvCollect` (what is sent: `ringsideBooker.*` and `bookit.*` keys plus the
`bookit` IndexedDB `slotN`/`lib` entries), `mvCheck` (what is accepted), `mvApply`,
the `postMessage` handshake (`#bookit-get` / `#bookit-send`, origins checked both
ways, only between the window that opened and the one it opened), `modalMove`,
`modalMoveIn`, `mvBar`. `HOME_URL()` is the game's public address for shares and
sign-in links from the iPhone app.
