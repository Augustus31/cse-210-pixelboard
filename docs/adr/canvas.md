# Canvas: Three Layers

## Decision

The canvas has three layers: a checkerboard, the drawing, and a hover outline. Only the drawing is saved.

## Context

Each layer has a different purpose and changes at its own rate, so each one is a separate layer:

- **Checkerboard:** shows transparent pixels. Changes only with the canvas size.
- **Drawing:** the pixels. Changes with each stroke.
- **Hover outline:** shows the pixels that the tool will change. Changes with each pointer move.

Separate layers also keep the checkerboard and the outline out of the saved image.

## Alternatives

- **One layer for everything.** More redraws, and Save must remove the checkerboard and the outline.

## Consequences

- The layers must stay lined up during zoom and resize.
- The top layer must not block clicks.
