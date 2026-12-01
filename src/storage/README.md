# Save / Load

Drawings are stored as PNG blobs in the signed-in user's PDS, using the existing
OAuth session and the `cloud.pixelboard.imageBoard` record schema. Storage never
falls back to localStorage or a simulated login.

## Page integration

`index.html` calls `connectEditorStorage()` to connect the existing Save entry
point and the original left-hand Drafts column to PDS storage.

- **Save** creates a record, or updates the record last saved or loaded.
- **Save draft** creates a separate snapshot, up to four saved drawings.
- Clicking a draft once selects it; clicking again asks to load it. Unsaved work
  offers Save, then load; Load without saving; or Cancel.
- Loading is one undo step, including changes of canvas size.
- Delete removes the PDS record after confirmation and keeps the current canvas.
- Signing out clears the account's draft list from the page.

The drafts UI is adapted from `archive/drafts/`; the archived files are unchanged.
Drawing names are editor-only and are used for PNG download filenames. The shared
record schema has no title field, so names are not saved or restored.

## Modules

| Module | Responsibility |
| --- | --- |
| `editorStorage.js` | Connects OAuth, the existing Save entry point, and drafts controls. |
| `editorDrawing.js` | Copies the current grid and restores drawings through the canvas model. |
| `drafts/` | Adapts the original list, thumbnails, load dialogs, and unsaved-work checks. |
| `pdsImageStore.js` | Saves, lists, loads, updates, and deletes records; validates data and timestamps. |
| `oauthAgent.js` | Adapts `authFetch` and `currentDid` to the PDS request methods. |
| `rgbaBoard.js` | Encodes and decodes the current editor's PNGs without flattening transparency. |
| `authenticatedPdsStore.js` | Initializes OAuth before constructing a store for other callers. |
| `recordTime.js` | Reads creation times from older TID record keys. |
| `pngCodec.js` | Retains the earlier RGB codec and its compatibility tests; not used by this UI. |

The store defaults to the RGB helpers in `lexicons/board-convert.js`. The current
RGBA editor supplies `rgbaBoard` through `boardIO`, using the same record schema
and OAuth request adapter. Neither OAuth implementation nor shared conversion
helper source is modified.

## Storage API

```js
import { createAuthenticatedPdsStore } from './storage/authenticatedPdsStore.js';
import { rgbaBoard } from './storage/rgbaBoard.js';

const store = await createAuthenticatedPdsStore(
  { boardIO: rgbaBoard },
  () => import('./Oauth/oauthClient.js'),
);
const saved = await store.saveDraft({ size, pixels });
await store.updateDraft(saved.id, { size, pixels });
```

The example is for a module in `src/`. It loads the OAuth client directly because
the request adapter needs the synchronous `currentDid()` function.

`saveDraft`, `listDrafts`, `loadDraft`, `updateDraft`, and `deleteDraft` are async.
Drawing results contain `{ id, size, pixels, savedAt, uri, cid }`. A missing record
returns null on load and false on deletion. Errors have readable messages for the
page to display. `uri` can be passed to backend integration as `boardLink`; saving
does not submit a drawing to a game or post it on Bluesky.

## Format and limits

Records contain a PNG `image` blob, `width`, `height`, and optional `createdAt` and
`updatedAt` timestamps. Updates preserve creation time and advance update time.
Older records without timestamps use their TID creation time as a fallback.

The store accepts square drawings from 1 to 512 cells per side. The current page
offers 32, 64, 128, and 256. RGB callers use `#rrggbb` pixels; the editor adapter
also supports `#rrggbbaa`. There is no additional fixed PNG byte limit; actual PDS
upload errors are reported. Updates and deletes use `swapRecord` when a CID is
available, and requests check the account before and after network operations.

## Verification

```sh
npm run lint
npm test
npm run build
```

All 518 repository tests, lint, and the production build passed before submission.
Node tests use simulated PDS responses and canvas primitives. They cover RGBA
storage, errors, update identity, deletion, Save versus Save draft, session cleanup,
and loading/undo across grid sizes.

On December 1, 2026, the current page was verified with a real account and PDS:
save, listing after refresh, two-click loading, updating the same record, undo/redo
across sizes, and cancelling a load over unsaved edits passed. All 4,096 reloaded
pixels matched the PDS PNG, including 4,094 transparent cells. The record URI and
creation time stayed unchanged while update time and the PNG reference changed.
The original user drawing was not modified. The new test record was retained;
real deletion was not repeated in this run. Backend submission is not covered by
these checks.
