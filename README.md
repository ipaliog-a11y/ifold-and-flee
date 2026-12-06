# Fold & Flee

A turn-based stealth puzzle in a handcrafted pop-up papercraft diorama. Fold a street so it lies on a different square, then walk a paper courier past the guards to the post slot.

## Play

```bash
npm install
npm run dev
```

Open the printed URL. `npm run build` typechecks and writes `dist/`. `npm test` runs the deterministic rules.

## How a turn works

Each turn is one of three actions:

- **Fold** a brass hinge. The sheet is one piece of card and can cover only one of its two squares. The square it leaves becomes a gap; the square it lands on becomes a street. A fold is refused while a courier or a guard is standing on the sheet that would lift.
- **Step** one square along a street that is currently down, with the arrows, WASD, or a tap on a neighbouring square.
- **Wait** and let the guards take their step.

After your action, each guard walks the next square of their patrol if that street is still there. If it is not, they turn back. They see only straight ahead, through streets that are lying flat. Red chevrons mark that line. Stepping into a chevron, or being there when a guard turns to face you, ends the sheet. Reaching the post slot wins before the guards answer.

Undo puts the whole turn back, including a capture. Reset lays the sheet flat to its first fold. Nothing in the rules uses randomness: the same actions always produce the same board.

## Sheets

1. **First Crease** — fold Bridge across the canal and stay off the lane the guard watches.
2. **One Sheet** — Lane and Span each have to move. Until Span lifts, the patrol can see the whole lower street.
3. **Behind the Lantern** — cross the middle row after the chevrons have walked past it, fold Step, and leave before they swing back. Fold Screen to cut the standing guard’s line.

## Controls

| Action | Keyboard | Pointer |
| --- | --- | --- |
| Step | Arrows or WASD | Tap a neighbouring square |
| Fold | 1–3, or F for the selected hinge | Tap the brass pin, the empty socket, or a Fold button |
| Select hinge | Q / E | Tap a Fold button |
| Wait | Space | Wait |
| Undo | Z or Backspace | Undo |
| Reset | R | Reset |
| Mute | M | Sound |
| Motion | N | Springs / Calm |

The motion control starts from `prefers-reduced-motion`. Calm eases the hinges with no overshoot and skips the courier’s hop. Sound is procedural paper noise and can be muted. Both choices are remembered in this browser.

## Look

The diorama follows the pop-up papercraft principles published by [xikhar/papercraft](https://github.com/xikhar/papercraft) (MIT, Copyright (c) 2026 Shikhar):

- dead-matte card, diffuse light only, no specular
- flat sheets with real thickness, a dark cut edge, and a pale lip on the lit side
- a long macro lens looking down, with the paper ground running past the frame and a shallow focus band
- one warm key from the side and soft shadows tinted by the town, not grey or black
- a constrained late-afternoon palette: cream card, terracotta, teal, brass, and post red
- layered paper UI, cut and stacked like the model
- hinges that swing on their crease, slap the table, and quiver to rest

Those are principles, not assets. Geometry, textures, levels, and code in this app are original. No papercraft kit source, gallery images, or example scenes are included. Textures are drawn on canvas at runtime. There are no image files.

## Limits

Three short sheets, not a campaign. Guards look in a straight line and bounce at a gap; they do not hunt. The depth of field is a light tilt-shift, stronger on a large screen than on a phone.
