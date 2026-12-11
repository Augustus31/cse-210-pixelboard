# Background: Animated Paint Splatter

## Decision

The page background is an animated pixel paint splatter, drawn on a canvas behind the page. Splats of pastel paint appear, grow, and fade. The background code was AI generated, then tested and fixed by hand.

## Context

The editor is a fixed frame in the middle of the page, so the space around it was empty. The splatter fills this space with a pixel art look, without taking attention from the canvas. It is behind the page and takes no clicks.

The background must not slow down the drawing. It limits its own work:

- **CPU limit:** it uses at most 25% of the main thread. It measures each render, and on a slow computer it draws fewer frames each second.
- **Frame limit:** at most 30 frames each second. The splats move slowly, so 30 looks the same as 60, for half of the work.
- **Splat limit:** at most 10 splats on the screen. No new splat is added until an old one fades.
- **Real time:** speeds are based on real time, not on frames, so a splat lives the same time at all frame rates.
- **Cheap math:** big pixels (8 screen pixels each), lookup tables in place of slow math, and far droplets are calculated as one point.

## Testing

- Checked by hand in different browsers, on fast and slow computers.
- Unit tests check that a splat fades in the same time at 10 and 60 frames each second, that the splats stop at the limit, and that the frames stop at the limit.

## Alternatives

- **A plain color or a static image.** No CPU use, but the empty space stays plain.

## Consequences

- The background always uses some CPU, but never more than its limit.
- The AI-generated code is complex. A change must keep the limits and pass the tests.
