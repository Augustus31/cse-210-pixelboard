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
npx wrangler d1 migrations apply pixelboard-db --local#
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

