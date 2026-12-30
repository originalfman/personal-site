# Overclaim

Free ad spend calculator and landing page for a fixed-price audit. Static files, no build step, no server.

- `npm run dev` serves the site locally
- `npm test` checks the calculator's maths
- `npm run preflight` lists what is missing before launch

## Going live

1. Fill in `assets/config.js`, then run `npm run preflight`.
2. Create a Vercel project from this repository with **Root Directory** set to `overclaim`. Commercial sites need a paid Vercel plan.
3. Run `npm run preflight -- --open` to remove the `noindex` tags, then deploy.

Optional lead capture: run the file in `supabase/migrations` on a Supabase project, then add its URL and publishable key to the config. The public key can add a lead but cannot read, change or delete one.

`assets/archivo.woff2` is Archivo, used under the SIL Open Font Licence (`assets/archivo-OFL.txt`).
