[@pixelboard.cloud] Play the game!

# Pixelboard

A small pixel drawing game built on the AT Protocol with JavaScript, HTML, and CSS. Each day has a drawing prompt. Players submit a drawing, and a Bluesky bot posts two drawings at a time so people can vote for the better one.

Choose a **32 × 32**, **64 × 64**, **128 × 128**, or **256 × 256** pixel canvas, pick a color, and start drawing. No account is required to draw. The **Log in** button logs you in with a Bluesky account, so you can submit drawings for the daily prompt, and view past drawings in the **Gallery**.

## How the game works

1. Each day (00:00 UTC) has one drawing prompt.
2. Log in, draw, and click **Submit**. Each player can enter one drawing each day.
3. Your drawing is paired with another player's drawing from the same day.
4. The bot posts each pair on Bluesky at [@pixelboard04.bsky.social](https://bsky.app/profile/pixelboard04.bsky.social). People vote with a like on the "Vote 1" or "Vote 2" reply.
5. After 24 hours, the drawing with more likes wins. Your total wins show in the stats box.

## Get started

Install [Node.js](https://nodejs.org) 24 or newer. The repo has two npm projects: the frontend (repo root) and the backend (a Cloudflare Worker in `backend/`).

1. Install the dependencies of both projects:

   ```sh
   npm install
   npm --prefix backend install
   ```

2. Create the local database. Run this again after each new migration:

   ```sh
   cd backend
   npx wrangler d1 migrations apply DB --local
   cd ..
   ```

3. Build the frontend. The Worker serves the files in `dist/`, so build again after each frontend change:

   ```sh
   npm run build
   ```

4. Start the Worker:

   ```sh
   cd backend
   npx wrangler dev
   ```

The Worker serves the app and the API at `http://localhost:8787`. The page moves itself to `http://127.0.0.1:8787`, because the OAuth login does not accept `localhost`.

`npm run dev` starts only the Vite dev server (`http://127.0.0.1:5173`). It has no `/api` routes, so the prompt, Submit, and stats do not work there.

Login loads the OAuth client from `https://esm.sh`, so it needs a network connection. A deployed site uses `public/client-metadata.json` as its OAuth client metadata, so a new domain needs its own `client_id` and `redirect_uris` there.

## Using the app

### Drawing

- **Tools:** Pencil (**P**), Eraser (**E**), Line (**L**), Eyedropper (**I**), and Fill (**F**).
- **Stroke:** set the size and shape (Square or Round) of the pencil, eraser, and line. **Blend** mixes a color that has alpha with the color below it.
- **Undo / redo:** the buttons, or **Ctrl/Cmd + Z** and **Ctrl/Cmd + Shift + Z**. **Erase all** clears the canvas, and you can undo it.
- **Zoom:** the mouse wheel, the zoom buttons, or **+**, **-**, and **0**. Drag with the right mouse button to move the canvas.
- **Size:** a new grid size erases the drawing, so the page asks first.
- **Save PNG:** downloads the drawing.

### Colors

- **Color wheel:** hue, saturation, brightness, and alpha.
- **Hex box:** type a color code.
- **Swatches:** ready-made colors below the canvas, and the last 5 colors you used.

### Submit

- **Submit:** next to the drawing name. It saves the drawing to your PDS, then enters it in today's game. You must log in first.
- **Name:** a new drawing is named after today's prompt. You can change the name.
- **Same name:** if a drawing with the same name is already in your Gallery, the page asks before it replaces it.
- **Result:** a message below the canvas shows if the drawing is paired or waits for another drawing.
- **Second drawing:** a second drawing on the same day is refused, but it stays in your Gallery.

### Voting

- **Bluesky:** the bot posts each pair on [@pixelboard04.bsky.social](https://bsky.app/profile/pixelboard04.bsky.social). Like the "Vote 1" or "Vote 2" reply to vote.
- **Header link:** **Who drew it better? Vote on Bluesky ↗** opens the account in a new tab.

### Gallery

- **Gallery:** the link in the header (after login). It shows the drawings you submitted, newest first.
- **Load:** puts a drawing back on the canvas. **Undo** brings the old drawing back.
- **Delete:** removes a drawing from your PDS, after a confirmation.

### Login

- **Log in:** top right. Type your Bluesky handle, then approve on your sign-in page.
- **Log out:** in the same place, after you log in.
- **Session:** stays after a page reload. Drawing works the same when you are logged out.

## Project structure

```text
index.html        Page layout, and the script that connects the modules
src/
  canvas/         Color grid, tools, undo and redo, zoom, Save PNG
  color/          Current color, color wheel, hex box, swatches
  submission/     Sends a drawing to today's game
  prompt/         Loads today's prompt
  stats/          Wins box
  gallery/        Gallery view
  storage/        Saves and loads drawings in the PDS (see src/storage/README.md)
  Oauth/          Bluesky login
  background/     Animated paint splatter
  status.js       Short messages below the canvas
  style.css       Page styles
public/           Favicon and OAuth client metadata
lexicons/         AT Protocol record schema for a drawing
backend/          Cloudflare Worker: API, bot, and database (see backend/README.md)
tests/            Frontend unit tests
e2e/              Playwright tests
docs/
  adr/            Architecture decisions
  images/         Design diagrams
  meeting-notes.md Link to the team meeting notes
.github/          CI, commit message check, and PR template
```

The larger frontend folders keep their state in `main.js` and their page code in `UI/`. See the [vanilla JS ADR](docs/adr/vanilla-js.md).

## Commands

Run these from the repo root:

| Command | What it does |
|---|---|
| `npm run dev` | Start the Vite dev server (frontend only, no `/api`) |
| `npm run build` | Build the frontend into `dist/` |
| `npm run preview` | Serve the build in `dist/` (frontend only, no `/api`) |
| `npm run lint` | Check the code style |
| `npm run lint:fix` | Fix the style problems that can be fixed automatically |
| `npm test` | Run the frontend unit tests (every `*.test.js` and `*.test.ts` file) |
| `npm run test:e2e` | Run the Playwright tests in `e2e/` |

Run these in `backend/`:

| Command | What it does |
|---|---|
| `npx wrangler dev` | Start the Worker with the app and the API |
| `npm test` | Run the backend tests in `backend/test/` |

Frontend unit tests go in `tests/`, backend tests go in `backend/test/`, and Playwright tests go in `e2e/`.

## Architecture decisions

The reasons for the main design choices are in [docs/adr/](docs/adr/README.md).

## Commit messages

```
type(scope): short description
```

The scope is optional. Types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`.

The format is checked when you commit and again on every pull request, along with the PR title.

## Known limits

- **Reload loses work:** the page keeps the drawing in the browser only during login. With no Save button, a reload or a closed tab loses all work that was not submitted. This also makes the Gallery's save and load less useful.
- **No drafts:** the first drawing you submit each day is your entry. You cannot store a draft without entering it.
- **Entry can change:** submitting again with the same name replaces the entry's drawing, until the bot posts the pair.
- **Odd number of players:** the last drawing of the day is never paired or posted, and the player is not told.
- **API limits:** each scheduled run (every 5 minutes) pairs at most 10 drawings, posts at most 3 pairs, and closes at most 10 votes. Bluesky also limits the bot's API calls, so posts can be late on a busy day.
- **PDS and database can disagree:** if a player changes or deletes a drawing in their PDS outside the app, the database still points to it. The bot can then post the changed drawing, or fail to post.
- **No moderation:** the bot posts any submitted drawing, with no check of its content.
- **Transparent background:** empty pixels stay transparent in the bot's post. Fill the background, or the post can look odd.
- **Small messages:** feedback shows as small text below the canvas for 5 seconds, so it is easy to miss.
- **No phone layout:** the page is not made for small screens, such as an iPhone.
