# Frontend: Vanilla JS and Vite

## Decision

The frontend uses plain JavaScript, HTML, and CSS, with no framework and no TypeScript. Vite runs the dev server and makes the build.

Each feature has its own folder. The state is in a `main.js`, and the page code is in a `UI/` folder. The UI code subscribes to the state and changes it only through its functions.

## Context

We used vanilla JS in the warmup app, and the team knows it best. This let us build fast without learning a new tool.

AT Protocol apps are usually written in TypeScript, because the lexicons can make types for the records. Our lexicon is small (one record type), so we check the records by hand instead.

Keeping the state apart from the page code lets the state be tested with Node, without a browser.

## Alternatives

- **TypeScript.** Types from the lexicon, but a new language for most of the team.
- **A framework (React, Vue, Svelte).** More to learn, for little gain on a canvas app.

## Consequences

- The team could start work at once, with no time to learn new tools.
- No types from the lexicon, so a change to the lexicon must be checked by hand in the code.
- We write the page updates by hand, so each UI part must subscribe to the state it shows.
