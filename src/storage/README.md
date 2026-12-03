# Save / Load

The current page connects its existing Save button to the signed-in user's PDS.
The gallery (`src/gallery/`) uses the same store to list, open, and delete drawings.

## Page integration

`connectEditorStorage()` initializes the existing OAuth session and connects the
Save entry point in `src/canvas/save.js`. The button shows progress and readable
success, failure, and signed-out messages. Repeated clicks cannot overlap saves.

The title is the name of a drawing. A Save with a new title creates a record. If a
saved drawing already has the title, the page asks first (`UI/replaceConfirmUI.js`),
and Replace updates that record. `savedDrawing.js` remembers the record of the canvas
(after a Save or a gallery Load), so Replace updates that one when several drawings
have the title. There is no four-draft limit and no local storage or simulated-login
fallback.

The drawing name from the title box is saved in the record's required `title`
field on every save and update, exactly as typed. A blank or whitespace-only name
is saved as `Untitled`. The name is also still used for PNG download filenames.

## Modules

- `editorStorage.js`: connects Save to OAuth and PDS, and gives the gallery the store.
- `savedDrawing.js`: decides if Save makes a new record or replaces one with the same title.
- `UI/replaceConfirmUI.js`: the question below Save before a replace.
- `editorDrawing.js`: copies current pixels and dimensions without changing the grid.
- `pdsImageStore.js`: provides PDS save, load, update, list, and delete operations.
- `oauthAgent.js`: adapts `authFetch` and synchronous `currentDid` to PDS requests.
- `rgbaBoard.js`: preserves transparent pixels when encoding and decoding PNGs.
- `authenticatedPdsStore.js`: initializes OAuth for other storage callers.
- `recordTime.js`: reads creation times from older TID record keys.
- `pngCodec.js`: retains the earlier standalone RGB codec and compatibility tests.

The store defaults to the RGB helpers in `lexicons/board-convert.js`. The current
editor supplies `rgbaBoard` through `boardIO` to preserve RGBA pixels. Both paths
use the same PNG Blob record schema and OAuth session.

## Storage API for later integration

```js
import { createAuthenticatedPdsStore } from './storage/authenticatedPdsStore.js';
import { rgbaBoard } from './storage/rgbaBoard.js';

const store = await createAuthenticatedPdsStore(
  { boardIO: rgbaBoard },
  () => import('./Oauth/oauthClient.js'),
);
const saved = await store.saveDraft({ size, pixels, title });
await store.updateDraft(saved.id, { size, pixels, title });
```

This example is for a module in `src/`. The legacy method names `saveDraft`,
`loadDraft`, `listDrafts`, `updateDraft`, and `deleteDraft` remain available for
callers; they no longer imply a separate drafts UI or a four-record limit.
Results contain `{ id, size, pixels, title, savedAt, uri, cid }`. Saving does not submit
work to a game or post it on Bluesky.

For the gallery, `listDraftSummaries()` reads only the records (no PNG) and gives
`{ drawings, skippedCount }`, newest first; a damaged record is skipped and counted.
`loadDraftImage(imageCid)` reads one PNG as a `Blob` for a thumbnail.

## Format and validation

Collection: `cloud.pixelboard.imageBoard`. Records contain a PNG `image` blob,
`width`, `height`, a `title` of 1–60 graphemes (at most 600 UTF-8 bytes), and
optional `createdAt` and `updatedAt`. Updating preserves
creation time. Older records use their TID time as a fallback.

The store validates square dimensions from 1 to 512, pixel count, RGB/RGBA hex
colors, and the title. Records without a valid `title` are rejected as damaged, so
drawings saved before `title` was added must be deleted from the PDS. The main page still offers its existing 32, 64, 128, and 256 size choices;
this change neither rescales existing artwork nor changes the size picker.
There is no additional fixed PNG byte limit. PDS errors are reported to callers,
and updates/deletes use `swapRecord` when a CID is available.

## Checks

```sh
npm run lint
npm test
npm run build
```

Node tests use simulated PDS responses and canvas primitives. They cover the storage
API, OAuth account checks, PNG alpha, and persistence without a four-record cap.

The simplified Save handler was checked with a real signed-in account on December 1,
2026. The first Save created a PDS record, and another Save after editing updated the
same record. Record counts were 6 before testing, 7 after saving, and 7 after updating.
Creation time was preserved, update time advanced, and the six existing records were
unchanged. All 1,024 pixels in the saved 32 × 32 PNG matched the canvas PNG export,
including 1,023 transparent pixels. Lint, all 515 Node tests, and the production build
passed. Account checks in the storage API have Node test coverage; signing out and
switching accounts were not exercised with the live account.
