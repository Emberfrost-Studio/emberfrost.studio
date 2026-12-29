# emberfrost.studio

The studio website for Emberfrost. Plain HTML and CSS, served by GitHub Pages from `main` (root). No build step.

- `index.html`, `home.css`, `home.js`: the home page, in the look of the game's menu. `classes.js`: the class texts (the owner's wording).
- `head.css`: the header and small buttons, shared by both pages. `styles.css`: the older look, now only used by `gear.html`.
- `assets/menu`: frame art from the game, the logo film, and the campfire films (`idle`, `act_<class>`; `_s` = the phone size).
  `LOOP` in `home.js` is the second at which each film's idle loop begins: update it with a new film.
- `gear.html`, `gear.css`, `gear.js`: Gear & Stats (tabs Stats, Items, Modifiers, Sims). Its numbers, `assets/data/gear.json`, come from
  the game repo's `WorkingFiles/Scripts/Items/sim_gear.py` (about 2.5 min): rerun it after an item table changes (`--no-sims`: only
  the items, stat ranges and modifier tables, in a second; the Sims tab keeps the last full run's numbers and date). The words are in
  `gear.html` and `gear.js`.
- `assets/img/items`: the Items tab's icons, written by the same script (needs Pillow).
- `assets/img`: logo, main menu background (hero), old class card art (unused), favicon.
- `assets/brand`: the official Discord, YouTube and Twitch icons, unmodified, from their brand kits
  (discord.com/branding, brand.youtube, brand.twitch.com).
- `CNAME`: the custom domain. `.nojekyll`: serve files as they are.

Preview locally: `python -m http.server 8765` in this folder, then open http://127.0.0.1:8765. That server can't jump inside a film, so the class loops may restart.

## The launcher download

The Download button points at `https://patch.emberfrost.studio/download/EmberfrostLauncher.exe`. Upload the exe there once
(and after each launcher release), with the exe that `scripts/release-launcher.ps1` built (adjust the path):

```powershell
rclone copyto .\publish\EmberfrostLauncher.exe r2:emberfrost-patches/download/EmberfrostLauncher.exe
```

## GitHub Pages + Cloudflare setup

1. **Push** this repo to `main` on `Emberfrost-Studio/emberfrost.studio`.
2. **Verify the domain (recommended, stops domain takeover):** GitHub > the **Emberfrost-Studio organization** >
   Settings > Pages > **Add a domain** > `emberfrost.studio`. GitHub shows a TXT record name
   (`_github-pages-challenge-Emberfrost-Studio`) and value. Add it in Cloudflare (step 4), then press **Verify**.
3. **Turn on Pages:** the repo > Settings > Pages > Source **Deploy from a branch** > `main` / `/ (root)` > Save.
   Custom domain: `emberfrost.studio` (the `CNAME` file fills it in) > Save.
4. **Cloudflare DNS:** dash.cloudflare.com > the `emberfrost.studio` zone > **DNS > Records**.
   First delete any existing **A, AAAA or CNAME record named `@` (or `emberfrost.studio`) or `www`** that points elsewhere
   (a parking page, for example). Leave every other record alone, especially `patch` (the R2 patch store).
   Then **Add record** for each row, all with **Proxy status: DNS only (grey cloud)** and TTL Auto:

   | Type | Name | Content |
   |---|---|---|
   | A | `@` | `185.199.108.153` |
   | A | `@` | `185.199.109.153` |
   | A | `@` | `185.199.110.153` |
   | A | `@` | `185.199.111.153` |
   | AAAA | `@` | `2606:50c0:8000::153` |
   | AAAA | `@` | `2606:50c0:8001::153` |
   | AAAA | `@` | `2606:50c0:8002::153` |
   | AAAA | `@` | `2606:50c0:8003::153` |
   | CNAME | `www` | `emberfrost-studio.github.io` |
   | TXT | `_github-pages-challenge-Emberfrost-Studio` | the value from step 2 |

5. **Wait for GitHub:** back in the repo's Settings > Pages, the domain shows "DNS check in progress", then
   "DNS check successful" (minutes, sometimes up to an hour). GitHub then issues the HTTPS certificate (up to ~15 min more).
6. **Tick Enforce HTTPS** in Settings > Pages once it is no longer greyed out.
7. **Check:** https://emberfrost.studio and https://www.emberfrost.studio (www redirects to the apex).

**Optional, after HTTPS works:** you can switch the A, AAAA and www records to **Proxied (orange cloud)** for Cloudflare's
caching. If you do, set Cloudflare **SSL/TLS > Overview** to **Full** (never Flexible: it causes a redirect loop with
Enforce HTTPS). Leaving them grey (DNS only) is simpler and works fine; GitHub's certificate renewals need no attention then.

**If something is wrong:** "Domain does not resolve to the GitHub Pages server" = a leftover `@` record or a record still
proxied before the certificate was issued. "Too many redirects" = proxied with SSL mode Flexible: set it to Full.
