# 2026-12-23: iOS, company logos on the deck's cards

Branch `feat/ios-company-logos`.

## What changed

- Core: `JobCard.companyDomain`; `HireLoopAPI.logo(domain:)`; `Logo`
  (`isDomain`, `isRaster`, `maxBytes`); `LogoCache` actor.
- App: `CompanyTile.swift` (letter, then logo; ImageIO thumbnail, 144 px,
  pixel cap 4096 x 4096), `AppModel.logos` made with each client and dropped
  in `leave()`.
- Stand-in: `company_domain` on Northwind and Contoso, a 16 px PNG for
  `northwind.example`, `/__state` lists each logo request with its
  Authorization header.

## Security pass

- No token with a logo (core test and UI test). The shared transport
  refuses redirects. The domain is checked before it is put in the path
  (a path segment, percent-encoded, as every id is). Bytes must start as a
  PNG, JPEG, GIF, WebP or ICO; an SVG or an HTML page is the letter. The
  decoder reads the pixel size first and refuses huge images.

## Tests

- Core (`LogoTests`, 6), run locally in Docker's `swift:6.0-noble` (51 pass).
- UI (`testCardsAskTheServerForEachCompanysLogoOnceWithNoToken`): CI only,
  on the macOS runner.

## Left

- SVG logos show the letter (as on Android).
