# Tuunup

Pick your car and see the parts most likely to fail on it, ranked by how soon to deal with them.
Built from owner complaints, recalls and service bulletins filed with NHTSA. Live at **tuunup.com**.

Project rules and decisions live in [`claude.md`](claude.md).

## Two halves

1. **The site** (`app/`): Next.js pages, built ahead of time from the database and refreshed daily.
   It only reads, with the public key.
2. **The library builder** (`scripts/`): runs on your own computer. Downloads NHTSA data, groups
   it by generation, asks Claude to word each problem in plain English, scores urgency with a fixed
   formula, and saves the results. It needs the private keys in `.env.local`, which never leave your computer.

## Run the site locally

```bash
npm install
npm run dev          # http://localhost:3000, updates as you edit
npm run build        # the same build Vercel runs; must pass before you push
```

`.env.local` needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Add or refresh cars

```bash
npm run build-library -- --make Honda --model Civic --dry-run   # preview, nothing saved
npm run build-library -- --make Honda --model Civic --ai sonnet  # build and save
npm run build-library -- --resume --ai sonnet                    # pick up a batch after closing the window
```

Also needs `SUPABASE_SERVICE_ROLE_KEY` and `ANTHROPIC_API_KEY` in `.env.local`. Cars and generations
are listed in `scripts/library/catalog.ts` (one row per car). The live site picks up new data within a day, or straight
away on the next deploy.

## Deploy

Vercel builds every push. The `main` branch is production (tuunup.com); other branches get preview links.
