# Backend 

The backend is a Cloudflare Worker. It serves the built frontend and the API (`/api/*`) and runs a cron job every 5 minutes that pairs submissions, post games to Bluesky and closes finished games. 

## Set up (once) 

From the repo root:

```sh
npm install
npm --prefix backend install 
```

Create `backend/.dev.vars` with the bots (or whomevers) Bluesky account details 

```
BSKY_HANDLE=yourbot.bsky.social
BSKY_APP_PASSWORD=xxxx-xxxx-xxxx-xxxx
BOT_DID=did:plc:...
```

Create the local database (have to rerun on new migrations):

```sh
cd backend
npx wrangler d1 migrations apply DB --local
```

## Run

From repo root: 

```sh
npm run build 
cd backend 
npx wrangler dev
```

This starts the local server and prints its URL. 

You can manually run the scheduled jobs by running:

```sh
curl "http://localhost:8787/cdn-cgi/local/scheduled"
```

Games close 24 hours after a pairing has been made. You can manually check this functionality by running the following SQL command to change pairings to have a date 25 hours into the past for games that haven't been finished. 

```sh
npx wrangler d1 execute DB --local --command "UPDATE pairings SET paired_at = datetime('now', '-25 hours') WHERE done = 0;"
```
Reset Database: 

```sh
npx wrangler d1 execute DB --local --command "DELETE FROM pairings; DELETE FROM submissions; DELETE FROM userstats;"
```

## Test 
You must run the following command in the backend dir. 

```sh
npm test
```


## How Submit is checked

The page asks the user's PDS for a short token (`com.atproto.server.getServiceAuth`, audience `did:web:pixelboard.cloud`, method `cloud.pixelboard.submit`) and sends it with the drawing's AT URI to `POST /api/submissions`. The Worker checks the token's signature against the user's DID document and checks that the drawing exists in the user's PDS. The Worker serves the audience's DID document at `/.well-known/did.json`.

## Local database

To check the database from another terminal in `backend/`, run:

```sh
npx wrangler d1 execute DB --local --command "SELECT COUNT(*) AS count FROM submissions;"
```

A fresh database returns `count: 0`. The `submissions` table stores the theme, UTC round
date, player's DID, and board AT URI. The board record and image live on the player's PDS.
The `pairings` table links two submissions and tracks when they were paired, the Bluesky
post URI, whether voting is done, and the winner once selected. It also tracks the bot's
claim and attempt count while it posts the pairing. The `userstats` table stores
wins and losses by DID. The full schema is in the [D1 migrations](migrations/).
Local D1 state is stored in the ignored `backend/.wrangler/` directory.

## Hosted databases

The production Worker binds `pixelboard-db` as `DB`. Cloudflare Previews bind the
separate `pixelboard-preview-db` as `DB` and share its data with one another. To apply
new migrations, sign in to the Cloudflare account that owns `pixelboard-api` and run
the appropriate command from `backend/` before deploying:

```sh
npx wrangler login
# Preview
npx wrangler d1 migrations apply DB --remote --config wrangler.preview-migrations.jsonc
# Production
npx wrangler d1 migrations apply DB --remote
```

These commands apply schema migrations only. Local rows stay in your local database.
See Cloudflare's [preview database setup](https://developers.cloudflare.com/workers/previews/resources/#d1-migrations).
