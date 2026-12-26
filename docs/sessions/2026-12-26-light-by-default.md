# Light by default (2026-12-26)

**Asked:** onboarding was dark right after a white sign-up page. Raymond wants
light by default, and onboarding consistent with the landing and sign-in pages.

**Changed:** with no pick a browser draws Light; System is now a stored pick.
Onboarding carries `data-light-only`. HireLoop's apps still follow the device
with no pick, told apart by user agent (`defaultTheme`, `frontend/src/lib/theme.ts`),
so their website tabs match the screens around them.

**Left:** nobody has looked at it in a browser on a dark computer yet.
