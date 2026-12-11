# Save / Load

The page's Submit button saves the drawing to the signed-in user's PDS, then enters it
in today's game. The gallery (`src/gallery/`) uses the same store to list, open, and
delete drawings.

## Page integration

`connectEditorStorage()` initializes the existing OAuth session and connects the
Submit button. The button shows progress and readable success, failure, and
signed-out messages. Repeated clicks cannot overlap saves.

The title is the name of a drawing. A Submit with a new title creates a record. If a
saved drawing already has the title, the page asks first (`editor/UI/replaceConfirmUI.js`),
and Replace updates that record. `editor/savedDrawing.js` remembers the record of the canvas
(after a Save or a gallery Load), so Replace updates that one when several drawings
have the title. There is no four-draft limit and no local storage or simulated-login
fallback.

The drawing name from the title box is saved in the record's required `title`
field on every save and update, exactly as typed. A blank or whitespace-only name
is saved as `Untitled`. The name is also still used for PNG download filenames.

## Modules

```text
storage/
  pds/
    pdsImageStore.js  # Record validation, summaries, PNG reads, save/update/delete
    oauthAgent.js     # Authenticated PDS requests
    rgbaBoard.js      # PNG encoding and decoding with transparency
    recordTime.js     # Timestamp fallback for TID record keys
  editor/
    editorStorage.js  # Connects Save and Gallery to the same store
    editorDrawing.js  # Copies the current canvas for saving
    savedDrawing.js   # Remembers the open record and resolves matching titles
    UI/
      replaceConfirmUI.js
```

`pds/` handles records and images; `editor/` connects that store to the existing page.
The Gallery stays in `src/gallery/` and gets its store from `connectEditorStorage()`.

The store retains the RGB defaults from `lexicons/board-convert.js`. The editor
supplies `rgbaBoard` to preserve RGBA pixels using the same record schema and OAuth.
The unused standalone RGB codec and extra OAuth initialization factory were removed.

## Storage API

The active page uses `saveDraft`, `updateDraft`, `loadDraft`, `deleteDraft`,
`listDraftSummaries`, and `loadDraftImage`. The legacy method names do not imply a
separate drafts UI or a four-record limit. Saving does not submit work to a game
or post it on Bluesky.

`listDraftSummaries()` returns `{ drawings, skippedCount }`, newest first, without
reading PNGs. A damaged record is skipped and counted. `loadDraftImage(imageCid)`
returns one PNG Blob for a thumbnail; `loadDraft(id)` decodes a selected drawing
for editing. The unused `listDrafts()` path, which decoded every PNG, was removed.
Save/load results contain `{ id, size, pixels, title, savedAt, uri, cid }`.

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

The directory cleanup preserves the existing Save, replace confirmation, Gallery
listing, loading, and deletion behavior. Tests for the removed codec and factory
were removed with those modules; storage tests now exercise the active summaries
list API. The D1 lifecycle test requires dependencies installed in `backend/`.
