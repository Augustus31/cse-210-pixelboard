# Pixelboard

A small pixel drawing playground built with JavaScript, HTML, and CSS. Choose a **32 × 32**, **64 × 64**, **128 × 128**, or **256 × 256** pixel canvas, pick a color, and start drawing. No account or backend is required to draw. The **Log in** button logs you in with a Bluesky account, so you can save drawings and open them again in the **Gallery**.

## Get started

Install [Node.js](https://nodejs.org) 24 or newer, then run:

The repo has two npm projects: the frontend and the backend (Cloudflare worke)

```sh
npm install
npm --prefix backend install
```

### Run the app
```sh
npm run build 
cd backend 
npx wrangler dev
```

Open the local URL printed in the terminal. To create a production build, run `npm run build`; `npm run preview` serves that build locally. Run `npm test` to run the unit tests in `tests/`.

## Worker and local database

From the repository root, build the frontend, then run Wrangler from `worker/`:

```sh
npm ci
npm run build
cd worker
npx --yes npm@11.19.1 ci
npx wrangler d1 migrations apply DB --local
npm run dev
```

The Worker serves the app at `http://localhost:8787`. To check the database from another
terminal in `worker/`, run:

```sh
npx wrangler d1 execute DB --local --command "SELECT COUNT(*) AS count FROM submissions;"
```

A fresh database returns `count: 0`. The `submissions` table stores the theme, UTC round
date, player's DID, and board AT URI. The board record and image live on the player's PDS.
The `pairings` table links two submissions and tracks when they were paired, the Bluesky
post URI, whether voting is done, and the winner once selected. The `userstats` table stores
wins and losses by DID.
Local D1 state is stored in the ignored `worker/.wrangler/` directory.

### Hosted databases

The production Worker binds `pixelboard-db` as `DB`. Cloudflare Previews bind the
separate `pixelboard-preview-db` as `DB` and share its data with one another. To apply
new migrations, sign in to the Cloudflare account that owns `pixelboard-api` and run
the appropriate command from `worker/` before deploying:

```sh
npx wrangler login
# Preview
npx wrangler d1 migrations apply DB --remote --config wrangler.preview-migrations.jsonc
# Production
npx wrangler d1 migrations apply DB --remote
```

These commands apply schema migrations only. Local rows stay in your local database.
See Cloudflare's [preview database setup](https://developers.cloudflare.com/workers/previews/resources/#d1-migrations).

### Database schema

This is the schema after applying the [D1 migrations](worker/migrations/).

```sql
CREATE TABLE submissions (
  id INTEGER PRIMARY KEY,
  theme TEXT NOT NULL,
  theme_date TEXT NOT NULL,
  user_did TEXT NOT NULL,
  board_uri TEXT NOT NULL,
  submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (theme_date, board_uri)
) STRICT;

CREATE TABLE pairings (
  id INTEGER PRIMARY KEY,
  submission_one_id INTEGER NOT NULL REFERENCES submissions (id),
  submission_two_id INTEGER NOT NULL REFERENCES submissions (id),
  paired_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
  winner_submission_id INTEGER REFERENCES submissions (id),
  post TEXT,
  CHECK (submission_one_id <> submission_two_id),
  CHECK (winner_submission_id IN (submission_one_id, submission_two_id))
) STRICT;

CREATE TABLE userstats (
  user_did TEXT NOT NULL PRIMARY KEY,
  wins INTEGER NOT NULL DEFAULT 0 CHECK (wins >= 0),
  losses INTEGER NOT NULL DEFAULT 0 CHECK (losses >= 0)
) STRICT;
```

## Drawing

- Click or drag to draw; touch and pen also work.
- Tools: Pencil (**P**), Eraser (**E**), Eyedropper (**I**), and Fill (**F**). The eraser makes cells empty (transparent). The eyedropper picks the color of a cell, then changes back to the tool you used before it. An empty cell does not change the color.
- The stroke panel sets the size and the shape (Square or Round) of the pencil and the eraser.
- **Blend** mixes a pencil color that has alpha with the color already in the cell. One stroke mixes each cell only one time.
- When the pointer is over the canvas, an outline shows which cells the tool will change.
- Undo/redo with the buttons or **Ctrl/Cmd + Z** / **Ctrl/Cmd + Shift + Z** (or **Ctrl + Y**). **Erase all** clears the canvas and is undoable too.
- Zoom with the mouse wheel, the zoom buttons, or **+**, **-**, and **0**. Drag with the right mouse button to move the canvas.
- A new grid size erases the drawing, so the page asks you to confirm first.
- **Save PNG** downloads the drawing. The file name comes from the drawing name next to the size menu.

## Colors

- **Color wheel**: choose the hue, saturation, brightness, and alpha.
- **Swatches**: ready-made colors below the canvas.
- The row next to the swatches shows the last 5 colors you drew with.

## Saving and the gallery

You must log in to save. **Submit** stores the drawing in your PDS (your Bluesky data server) under its name, then submits it (see below). There is no separate Save button.

- A new name saves a new drawing. If a saved drawing already has the name, the page asks before it replaces it.
- The **Gallery** link in the header (shown after login) opens your saved drawings, newest first. Each card shows a small picture, the name, the size, and the save date.
- Click a card to select it. **Load** puts the drawing on the canvas (**Undo** brings the old drawing back). **Delete** removes it from your PDS after a confirmation.
- **Previous** and **Next** move between pages. **Refresh** reads your PDS again.
- Only drawings of the 4 canvas sizes can be loaded. Other sizes show **Unsupported size** and can only be deleted.

## Submitting to today's prompt

**Submit** (next to the drawing name) first saves the drawing, then enters it in today's competition. You must log in to submit.

- One drawing for each user each day (UTC). Submitting the same drawing again is fine; another drawing on the same day is refused, but it stays saved in your gallery.
- When another user's drawing waits on the same day, the two drawings are paired at once. Otherwise the drawing waits for the next one. The bot posts the new pairings on Bluesky (issue #27).

The page asks the user's PDS for a short token (`com.atproto.server.getServiceAuth`, audience `did:web:pixelboard.cloud`, method `cloud.pixelboard.submit`) and sends it with the drawing's AT URI to `POST /api/submissions`. The Worker checks the token's signature against the user's DID document and checks that the drawing exists in the user's PDS. The Worker serves the audience's DID document at `/.well-known/did.json`.

## Not done yet

- The drawing is not saved in the browser, so a page reload loses work that you did not save.
- The drafts code is archived in `archive/drafts/`. It is not connected to the page.

## Login

The **Log in** button is at the top right of the page. It uses the AT Protocol OAuth module in `src/Oauth/` to log in with a Bluesky account.

- Click **Log in**, type your handle (for example `you.bsky.social`; a leading `@` is removed), and click **Continue** or press **Enter**. The form closes with a second click on **Log in**, **Esc**, or a click outside it.
- The browser goes to your sign-in page. After you approve, it comes back to Pixelboard.
- When you are logged in, the header shows your handle (for example `@you.bsky.social`) and a **Log out** button. If your PDS does not give a valid handle, the header shows a short form of your DID (your permanent AT Protocol id).
- The session stays after a page reload. If the server ends the session, the header shows **Log in** again.
- Drawing and colors work the same when you are logged in or logged out.

### Local development

- Open the page at `http://127.0.0.1:5173`. The OAuth loopback flow does not accept `localhost`, so `src/Oauth/oauthClient.js` sends `localhost` to `127.0.0.1`.
- `src/Oauth/oauthClient.js` loads the OAuth client from `https://esm.sh`, so login needs a network connection.
- A deployed site uses `public/client-metadata.json` as its OAuth client metadata. It is served at `/client-metadata.json`. Its `client_id` and `redirect_uris` name the deployed URL, so a new domain needs its own values there.

## Source

- `index.html` holds the page layout, the styles, and a script that connects the modules.
- Drawing: everything is in `src/canvas/`. `main.js` holds the color grid. `tools/` has the tools and the tool state, `UI/` builds the controls, and `history.js`, `zoom.js`, `stroke.js`, and `save.js` hold the logic.
- Colors: everything is in `src/color/`. `main.js` holds the current color and is the only file the rest of the app imports. `UI/` builds the color wheel (iro.js), the swatches, the hex input, and the last used colors.
- Drafts (archived, not connected): `archive/drafts/drafts.js` is the drafts API (`saveDraft`, `listDrafts`, `loadDraft`, `deleteDraft`). It uses local storage. `draftsColumn.js`, `dialogs.js`, `draftDisplay.js`, and `unsaved.js` in the same folder build the drafts column. Its tests are in `archive/drafts/tests/`.
- Saving: `src/storage/` stores drawings in the PDS. See `src/storage/README.md`.
- Gallery: everything is in `src/gallery/`. `galleryPages.js` finds how many cards fit on a page, `route.js` chooses the view from the `#gallery` URL hash, `thumbnailCache.js` keeps the pictures, and `UI/` builds the gallery view, the cards, and the header link.
- Login: everything is in `src/Oauth/`. `main.js` is the main script of the folder and the only file the rest of the app imports. `oauthClient.js` is the real OAuth session. `clientId.js` makes the OAuth client id. `account.js` cleans and checks the handle and makes the name label. `UI/accountMenuUI.js` builds the account area in the header.

Unit tests are in `tests/`. Vite provides development serving and production builds. The only runtime dependency is `@jaames/iro` (the color wheel).

## Commands

| Command | What it does |
|---|---|
| `npm run lint` | Check the code style |
| `npm run lint:fix` | Fix the style problems that can be fixed automatically |
| `npm test` | Run every `*.test.js` and `*.test.ts` file |

Put each test file next to the file it tests, for example `board.js` and `board.test.js`.

## Commit messages

```
type(scope): short description
```

The scope is optional. Types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`.

The format is checked when you commit and again on every pull request, along with the PR title.
