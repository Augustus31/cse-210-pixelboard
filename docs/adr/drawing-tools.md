# Drawing Tools

## Decision

The editor has five tools: pencil, eraser, line, fill, and eyedropper. All tools use the same three steps: pointer down, move, and up.

## Context

The app is a simple pixel drawing app for casual players, but it still needs enough tools for creative pixel art. We studied popular pixel art apps and chose the tools that are most common in them:

- **Pencil:** draws pixels.
- **Eraser:** makes pixels transparent.
- **Line:** draws a straight line.
- **Fill:** colors a connected area.
- **Eyedropper:** picks a color from the drawing, then goes back to the last tool.

The pencil, eraser, and line share one stroke size and shape, so the user sets them one time.

The same three steps for all tools let the pointer input send events without knowing the active tool.

## Alternatives

- **More tools (shapes, selection, move).** Less common, and they make the app harder for casual players.

## Consequences

- The toolbar stays small and easy to learn.
- Users who need advanced tools must use a different app.
- A new tool needs only the same three steps to work with the pointer input.
