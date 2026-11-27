# 001 — Shorten the sign-in card resize

- **Status** · Done
- **Commit** · `5fcf0ca` plus the local crossfade changes in `animated-auth-panel.tsx`
- **Severity** · Medium
- **Category** · Easing and duration
- **Scope** · One height transition in one component

## Problem

The height transition in `src/features/auth/components/animated-auth-panel.tsx:12` keeps moving after the new form is fully visible. On a 1100 × 920 viewport, opening password recovery and returning to sign-in resized the card by 168 px in each direction. The height took 521–526 ms to settle and still had roughly 16 px to travel at 210 ms, when the incoming form's fade is scheduled to end. The card top held at 219.25 px throughout both transitions.

```ts
const heightSpring: Transition = { type: "spring", duration: 0.5, bounce: 0 };
```

## Target

Use a 250 ms tween with the audit playbook's ease-in-out curve for an element changing shape on screen. Use the component's existing Motion transition objects as the pattern. The measured content height remains the target so the same code handles larger forms and inline validation messages.

```ts
const heightTransition: Transition = {
  type: "tween",
  duration: 0.25,
  ease: [0.77, 0, 0.175, 1],
};
```

## Steps

1. Replace `heightSpring` with `heightTransition` in `src/features/auth/components/animated-auth-panel.tsx`.
2. On the outer `motion.div`, use `transition={reducedMotion ? instant : heightTransition}`.

## Boundaries

Keep the crossfade variants, resize measurement, reduced-motion behavior, and page layout as they are. If the height transition has changed since this audit, remeasure it before editing. The card stays in the same document position on narrow screens. The browser scrolls to reach the clicked control and can scroll back as the page shortens. Leave that scrolling behavior out of this change.

## Verification

- Run `npm run lint`, `./node_modules/.bin/tsc --noEmit`, and `git diff --check`.
- At a desktop viewport, open **Forgot password?** and select **Back to sign in**. Check that the top stays in place, the bottom settles within roughly 250 ms of the resize starting, and the incoming form's submit button becomes visible without an awkward delay. Repeat with **Continue with passkey** and **Back to sign-in options**.
- Reverse direction during the resize. The card should continue from its current height without snapping to the previous size. In a slowed recording, check that growth and shrinkage both settle without overshoot and that the existing crossfade still reads clearly.
- With reduced motion enabled, verify that the height changes immediately and the content still fades.
