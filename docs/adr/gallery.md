# Gallery

## Decision

The gallery (issue #19) is a second view in the same page, `index.html`. The URL hash `#gallery` shows it, and only a logged-in user sees it. The **Gallery** link in the header appears after login. The code is in `src/gallery/`.

- **Two-step loading.** `listDraftSummaries()` in `src/storage/pds/pdsImageStore.js` reads only the records (one `listRecords` request for each 100 drawings) and sorts them, newest first. Then the gallery reads the PNG blobs (`loadDraftImage()`) only for the cards on the current page. The browser shows each PNG in an `<img>` with `image-rendering: pixelated`, scaled to a fixed box. `thumbnailCache.js` keeps the PNGs that were read, so a page that the user saw before shows at once.
- **Pages, not scrolling.** The number of cards on a page comes from the size of the gallery area and the card size in the CSS (`gridFit()` in `galleryPages.js`). The current frame gives 5 columns × 2 rows. **Previous** and **Next** change the page.
- **Load** puts the drawing on the canvas as one undo step (`replaceDrawing()` in `src/canvas/replaceDrawing.js`). If the canvas has a drawing, the gallery asks first. Only the editor sizes (32, 64, 128, 256) can be loaded. A record of another size (the Lexicon allows 1–512) shows **Unsupported size**, and the user can only delete it.
- **Delete** always asks first, then deletes the record from the PDS.
- **The title is the name of a drawing.** Save with a new title makes a new record. If the PDS has a drawing with the same title, Save always asks before it replaces that drawing (`src/storage/editor/savedDrawing.js`, `src/storage/editor/UI/replaceConfirmUI.js`).
- Questions open inside the page (in the card, or below the Submit button), not as a browser `confirm()`.

## Context

The issue asks that the gallery load within 1.5 seconds on a slow network. The older `listDrafts()` reads and decodes every PNG before it returns. For 30 drawings, that is about 60 extra requests before the first picture shows. The list of records is small JSON, and all records are needed to sort by the last save time (an update keeps the record key, so the PDS order is not the save order). The pictures are the slow part, so we read only the pictures of one page.

The canvas, the Save state, and the login session live in memory. A view in the same page keeps them when the user opens the gallery and loads a drawing. The site is a single-page app on Cloudflare, so the build and the hosting do not change. The hash also lets the browser **Back** button work.

The editor, the size menu, and the canvas size math are made for the 4 sizes only, so other sizes are not loaded.

## Alternatives

- **A separate `gallery.html` page.** Rejected. It needs a multi-page Vite build, a second login start, and a way to send the loaded drawing back to the editor page.
- **Use `listDrafts()` and show a spinner.** Rejected. It is too slow with many drawings.
- **Ask `listRecords` for one page only.** Rejected. The PDS order is by record key, not by the last save time.
- **Store a smaller thumbnail file at save time.** Rejected for now. It changes the Lexicon and the save flow. The saved PNGs of pixel art are already small.
- **"Load more" button or infinite scroll** (the issue mock). Rejected. The team chose pages, and a long list reads more pictures.
- **Load any size and scale it to a menu size.** Rejected. It changes the user's art.
- **Save updates the last record without a question.** Rejected. The page cannot know if the user edited the same drawing or drew a new one with the same name, and a replace cannot be undone.

## Consequences

- Each gallery open and each Save reads the record list once (one request for each 100 drawings). The list can grow large without a change to the first-page time, because the pictures are read page by page.
- A damaged record is skipped and counted ("n saved items could not be read"), so it does not hide the other drawings.
- Titles are compared exactly as saved (case and spaces count). Two drawings saved without a name are both `Untitled`, so the second Save asks to replace the first.
- Log out, or the end of the session, returns to the editor and releases the thumbnails, so the next user does not see them.
- If the frame size or the card size in `src/style.css` changes, the cards on a page follow it. The CSS variables `--card-width`, `--card-height`, and `--card-gap` on `.gallery` must stay in the CSS, because `galleryUI.js` reads them.
