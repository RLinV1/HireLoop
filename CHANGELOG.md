# Changelog

Every HireLoop release, newest first. Release Please writes each entry from
the Conventional Commit titles of the pull requests it holds; see
`docs/releases.md`.

## [0.15.0](https://github.com/RLinV1/HireLoop/compare/v0.14.0...v0.15.0) (2026-12-15)


### Features

* **brand:** Orbit logo, icons and colour tokens ([ba14bfb](https://github.com/RLinV1/HireLoop/commit/ba14bfb43098371245355936961c7b0862985eb3))
* **brand:** Orbit revamp of the logo, icons, UI and landing page ([b597514](https://github.com/RLinV1/HireLoop/commit/b59751459a7fdf65a0b591cf92f36456150e6ece))
* **deploy:** AWS and Google Cloud deploy boilerplate with Terraform, CI and deploys ([#94](https://github.com/RLinV1/HireLoop/issues/94)) ([69495b8](https://github.com/RLinV1/HireLoop/commit/69495b8b9b3e5ae04303499b95c8ca0d805ae833))
* **extension:** draft written answers on their own when an AI model is running ([#106](https://github.com/RLinV1/HireLoop/issues/106)) ([befea65](https://github.com/RLinV1/HireLoop/commit/befea658a451f3c198c47626d0a31e26ed048e8e))
* **extension:** give the popup the Orbit indigo ([#130](https://github.com/RLinV1/HireLoop/issues/130)) ([46cc6ff](https://github.com/RLinV1/HireLoop/commit/46cc6ff6f3019d3553a140d023fa1e4726e0752c))
* **extension:** have the AI answer short and number questions with no saved answer ([c7429da](https://github.com/RLinV1/HireLoop/commit/c7429da7708f3a7d20e7504da3c87a2c45b16eaa))
* **extension:** pick the resume a job gets before the fill, and have the AI answer from it ([616916c](https://github.com/RLinV1/HireLoop/commit/616916c3d90d1835e21bf7589e98e116831de810))
* **extension:** pick the resume a job gets before the fill, and have the AI answer from it ([364b3f2](https://github.com/RLinV1/HireLoop/commit/364b3f2672b34ddbdc5622724dfcf62053bf41aa))
* **extension:** restyle the popup and panel in the new colours ([8b3bdcf](https://github.com/RLinV1/HireLoop/commit/8b3bdcfafca32054911e5a5be30229907a055959))
* **extension:** run Auto Apply's queue and notices from HireLoop's extension ([f4e2ceb](https://github.com/RLinV1/HireLoop/commit/f4e2ceb382923c224527744901d604efd3beac1c))
* **extension:** run Auto Apply's queue and notices from HireLoop's extension ([7880788](https://github.com/RLinV1/HireLoop/commit/788078832d3bda2ccfd8ed9446edb59140e06b8b))
* **extension:** today's date in date boxes, the AI answers switch in the page's panel, and close a list left open before a search ([790a4f1](https://github.com/RLinV1/HireLoop/commit/790a4f10f1f7ad4e28741288f882d2aceacb4e28))
* **jobs:** cut the oldest postings when the snapshot passes a size limit ([#96](https://github.com/RLinV1/HireLoop/issues/96)) ([d2b898b](https://github.com/RLinV1/HireLoop/commit/d2b898be7776292c2e7b3eff8883b23461044914))
* **jobs:** find possible connections with a live web search model ([0d3629b](https://github.com/RLinV1/HireLoop/commit/0d3629b1f21bfac883292d1a4cf1c4810b4e4781))
* **jobs:** suggest possible connections for each job ([558f618](https://github.com/RLinV1/HireLoop/commit/558f618f36c10146c8b6e685c9b6c3add2dd8116))
* **jobs:** suggest possible connections for each job ([abd22ed](https://github.com/RLinV1/HireLoop/commit/abd22ed05a32c9cbb3a569fb6c7efb99f65ca1a5))
* **landing:** loop each section's figure as you scroll to it ([#129](https://github.com/RLinV1/HireLoop/issues/129)) ([fca4798](https://github.com/RLinV1/HireLoop/commit/fca47987a52f046b9ffe9323b563268872639e73))
* **landing:** rebuild the home page around The Loop ([4a4ef8e](https://github.com/RLinV1/HireLoop/commit/4a4ef8e7b560faa5b2f4d52887278fd307931d3f))
* live site uses MCP only, with the user's own API key as an opt-in ([66fdcc2](https://github.com/RLinV1/HireLoop/commit/66fdcc250039130e240c4f5ea7632b18d5f7cb2b))
* live site uses MCP only, with the user's own API key as an opt-in ([7ba7706](https://github.com/RLinV1/HireLoop/commit/7ba7706941db3cc2923e78e4993fde5d08ec5c33))
* **ui:** HireLoop line icons for the rail ([024079b](https://github.com/RLinV1/HireLoop/commit/024079b0d9d932ca8ac047175469c43f2495dfd2))
* **ui:** score rings on job cards and a Why it fits panel ([#120](https://github.com/RLinV1/HireLoop/issues/120)) ([ebe52da](https://github.com/RLinV1/HireLoop/commit/ebe52da43e33630f482d34e9584238078ca7862d))


### Fixes

* **ai:** give the stack's Ollama room to read resumes, and write full-length cover letters ([#102](https://github.com/RLinV1/HireLoop/issues/102)) ([71c71a8](https://github.com/RLinV1/HireLoop/commit/71c71a8e15cc9ce98ca70cee84e382b6744fae5a))
* **backend:** escape the job-alert email and tighten the ATS phone check ([#103](https://github.com/RLinV1/HireLoop/issues/103)) ([f8ba85c](https://github.com/RLinV1/HireLoop/commit/f8ba85ccf1fb03f8ddb43c7d603d0b12fa0cb1cd))
* **backend:** read resume choices back in a fixed order ([#128](https://github.com/RLinV1/HireLoop/issues/128)) ([b4f7b69](https://github.com/RLinV1/HireLoop/commit/b4f7b6924a4461efd4761d820182f95eaa6fbde3))
* close the remaining codebase audit findings ([1b1f323](https://github.com/RLinV1/HireLoop/commit/1b1f323c249a8bd7b9c40e82abc3a447512398d3))
* **deps:** patch pillow, pypdf and other known advisories ([#99](https://github.com/RLinV1/HireLoop/issues/99)) ([75374b4](https://github.com/RLinV1/HireLoop/commit/75374b4ae2d8832dbf44b066e340d2d04a782d23))
* **extension:** fill a queue tab whose page loaded before the queue saved it ([d240f29](https://github.com/RLinV1/HireLoop/commit/d240f297a49c36d5e4f252f336d3a1ffc31e0c50))
* **extension:** fill the common questions live postings ask ([f2cdd73](https://github.com/RLinV1/HireLoop/commit/f2cdd738a33a50ee357e42e955dfad8ccde726bc))
* **extension:** keep storage from page scripts and clear permissions on forget ([8253385](https://github.com/RLinV1/HireLoop/commit/82533850009540c5f290649628a204a55714a625))
* **extension:** keep the popup's original colours ([dd21a3f](https://github.com/RLinV1/HireLoop/commit/dd21a3fe41ae74e062c162fddc809c0b53d4dcd1))
* **extension:** keep the words in boxes a page empties as it starts, and pick from Lever's location search ([0e89690](https://github.com/RLinV1/HireLoop/commit/0e89690c819459acfbea0fdd56d5329d548e73d8))
* **extension:** leave how to pronounce a name to the applicant ([a2f313e](https://github.com/RLinV1/HireLoop/commit/a2f313e9c14c337580051f586f0acd6d1784178b))
* **extension:** leave name pronunciation, a high school year and a disability form's signature alone ([91359af](https://github.com/RLinV1/HireLoop/commit/91359affee72a90050afe77a5280fe66d80826d5))
* **extension:** Lever misfills, AI short answers, today's date, and an AI answers switch ([01d3e74](https://github.com/RLinV1/HireLoop/commit/01d3e7439223d231515e4ca1b3cf1350693497a1))
* **extension:** pick the city, not the university named after it, from a place list ([5dc15c7](https://github.com/RLinV1/HireLoop/commit/5dc15c73b0d7a80fdc76fa3fe369988f909fffad))
* **extension:** read a list's own options, not one another field left open ([853d181](https://github.com/RLinV1/HireLoop/commit/853d181347f5b454617e90d669aa638776df0c0a))
* **extension:** say why a resume couldn't be attached ([d81a5dd](https://github.com/RLinV1/HireLoop/commit/d81a5dd281cc6f9abcc02fccf59a2a9156aed8df))
* **extension:** wait for a fresh page's own script before filling it ([8d9065a](https://github.com/RLinV1/HireLoop/commit/8d9065aa8ad6c961452e3c7bada358f8e1a274e8))
* **extension:** watch the applicant's Submit while a fresh page settles ([7f20390](https://github.com/RLinV1/HireLoop/commit/7f20390a66ff199b49e846e0cefbdc86d1dc78e6))
* **frontend:** handle an unreachable API at sign-in and clear the Jobs session on sign-out ([#101](https://github.com/RLinV1/HireLoop/issues/101)) ([02de001](https://github.com/RLinV1/HireLoop/commit/02de001374c5c559fd43a7e4aa3110bb027c927c))
* **frontend:** upgrade Next.js to 16.5.1 for critical security advisories ([#98](https://github.com/RLinV1/HireLoop/issues/98)) ([932e51d](https://github.com/RLinV1/HireLoop/commit/932e51d34c2580f0692715351a88cc1b051f962c))
* harden headers, sign-in, uploads and scraper from the codebase audit ([f5eec9f](https://github.com/RLinV1/HireLoop/commit/f5eec9f0ce773ccaec79df42cdf4ffdb1401c672))
* harden headers, sign-in, uploads and scraper from the codebase audit ([1c1c3b1](https://github.com/RLinV1/HireLoop/commit/1c1c3b195da72d83cac8c82e78379738b32eab55))
* **infra:** lock down the cloud edge, metadata and CI tokens ([fc3db24](https://github.com/RLinV1/HireLoop/commit/fc3db24e24a6fb1d53306e6e072f2419bba2f16d))
* **jobs:** stop a failed logo read from hiding a company's logo for a week ([#104](https://github.com/RLinV1/HireLoop/issues/104)) ([45be1f5](https://github.com/RLinV1/HireLoop/commit/45be1f5f144c57a913c39b565c4cd9af29a03752))
* **scraper:** stop partial reads passing as whole boards ([#100](https://github.com/RLinV1/HireLoop/issues/100)) ([df5a2db](https://github.com/RLinV1/HireLoop/commit/df5a2db9e3c09bb0bbded5c2efb597c978b43b30))
* trust forwarded addresses only from proxy hops, harden scraper and Scout ([3022204](https://github.com/RLinV1/HireLoop/commit/3022204cceed9e713e7fd6f6671c5e22ac73f77e))
* **web:** close the company gate gap, hide design-kit, trim the proxy matcher ([21f29eb](https://github.com/RLinV1/HireLoop/commit/21f29eb2941b07e6d8d060a6a7108ffd51f33b72))

## [0.14.0](https://github.com/RLinV1/HireLoop/compare/v0.13.0...v0.14.0) (2026-12-12)


### Features

* **jobs:** refresh the job postings snapshot on a schedule ([#89](https://github.com/RLinV1/HireLoop/issues/89)) ([1b96448](https://github.com/RLinV1/HireLoop/commit/1b96448b87e299c92aafc1e8e519a429141db619))
* **ui:** recolour the store art, share card and demo video in indigo ([71b006d](https://github.com/RLinV1/HireLoop/commit/71b006deef70226e5a51bf0cad2459673bfd23a2))
* **ui:** revamp the brand and its tints in indigo ([a818b8d](https://github.com/RLinV1/HireLoop/commit/a818b8de7ea9e2871c15ebcdd2512293652593b4))
* **ui:** revamp the brand and its tints in indigo ([705053b](https://github.com/RLinV1/HireLoop/commit/705053bbdc952a6e379a8f142820b545ffd5ad79))


### Fixes

* **extension:** fill Workday prompt ties and Greenhouse education end dates ([a2454f8](https://github.com/RLinV1/HireLoop/commit/a2454f8bfe7ba12c12000f0d6d31205753b80253))
* **extension:** fill Workday prompt ties and Greenhouse education end dates ([4b2ed73](https://github.com/RLinV1/HireLoop/commit/4b2ed739f88e10fab339479c3793270bfc9d951e))
* **jobs:** publish the job postings snapshot on its own branch, not main ([#92](https://github.com/RLinV1/HireLoop/issues/92)) ([bbfba7b](https://github.com/RLinV1/HireLoop/commit/bbfba7b05e4c5c0c4a95b35c1cee2ee1a4706024))
* **release:** group changes into one weekly release ([#87](https://github.com/RLinV1/HireLoop/issues/87)) ([68748c9](https://github.com/RLinV1/HireLoop/commit/68748c95c595dbbde22ab47b718cfef4baec9604))

## [0.13.0](https://github.com/RLinV1/HireLoop/compare/v0.12.2...v0.13.0) (2026-12-12)


### Features

* **demo:** sharper 1920px video with the side panel ([#85](https://github.com/RLinV1/HireLoop/issues/85)) ([7bc7883](https://github.com/RLinV1/HireLoop/commit/7bc7883cfc8331e8550099fe1b80c940452af789))

## [0.12.2](https://github.com/RLinV1/HireLoop/compare/v0.12.1...v0.12.2) (2026-12-12)


### Speed

* **jobs:** draw the first screenful of job cards first ([#83](https://github.com/RLinV1/HireLoop/issues/83)) ([b75eb6c](https://github.com/RLinV1/HireLoop/commit/b75eb6c26e55f9fcc9e83356177150c81509c783))

## [0.12.1](https://github.com/RLinV1/HireLoop/compare/v0.12.0...v0.12.1) (2026-12-12)


### Fixes

* **ai:** turn on local AI with a button and say why no model can be picked ([#81](https://github.com/RLinV1/HireLoop/issues/81)) ([04ae8e6](https://github.com/RLinV1/HireLoop/commit/04ae8e624999187eb3acc2d6f7a65abf73cea8ee))

## [0.12.0](https://github.com/RLinV1/HireLoop/compare/v0.11.0...v0.12.0) (2026-12-12)


### Features

* **passwords:** add and edit in a dialog, search, and one card per sign-in ([#79](https://github.com/RLinV1/HireLoop/issues/79)) ([51c0b58](https://github.com/RLinV1/HireLoop/commit/51c0b58aebc8ef7619b127e46ae621e996eb7483))

## [0.11.0](https://github.com/RLinV1/HireLoop/compare/v0.10.1...v0.11.0) (2026-12-12)


### Features

* **landing:** job sites as a scrolling bar and placeholder reviews on /demo ([#75](https://github.com/RLinV1/HireLoop/issues/75)) ([47ec59e](https://github.com/RLinV1/HireLoop/commit/47ec59e77aedaba3522073e551cbf70aa2b3f91e))
* **profile:** open the answer sections collapsed ([#76](https://github.com/RLinV1/HireLoop/issues/76)) ([e24dde4](https://github.com/RLinV1/HireLoop/commit/e24dde47b30263593afd2a5ef136d7826510fdc5))

## [0.10.1](https://github.com/RLinV1/HireLoop/compare/v0.10.0...v0.10.1) (2026-12-12)


### Fixes

* **onboarding:** start the resume reading's entries collapsed ([#73](https://github.com/RLinV1/HireLoop/issues/73)) ([12233cd](https://github.com/RLinV1/HireLoop/commit/12233cd612527062f5a09935f9f899a71c25c5b3))

## [0.10.0](https://github.com/RLinV1/HireLoop/compare/v0.9.0...v0.10.0) (2026-12-12)


### Features

* **extension:** open HireLoop in Chrome's side panel with a polished review ([#71](https://github.com/RLinV1/HireLoop/issues/71)) ([73dad36](https://github.com/RLinV1/HireLoop/commit/73dad367af8bb36abe091783e8348a54d11b634e))

## [0.9.0](https://github.com/RLinV1/HireLoop/compare/v0.8.1...v0.9.0) (2026-12-12)


### Features

* **landing:** See HireLoop work page with the demo video and supported job sites ([#66](https://github.com/RLinV1/HireLoop/issues/66)) ([962ff16](https://github.com/RLinV1/HireLoop/commit/962ff16abd672b646546dc8443aae8537cec234a))

## [0.8.1](https://github.com/RLinV1/HireLoop/compare/v0.8.0...v0.8.1) (2026-12-12)


### Fixes

* **jobs:** give logos to jobs the scrape cycle didn't read ([#68](https://github.com/RLinV1/HireLoop/issues/68)) ([319ea55](https://github.com/RLinV1/HireLoop/commit/319ea5551057168bf073eb365a155027b82822d6))

## [0.8.0](https://github.com/RLinV1/HireLoop/compare/v0.7.0...v0.8.0) (2026-12-12)


### Features

* **profile:** edit application answers on My Profile ([#48](https://github.com/RLinV1/HireLoop/issues/48)) ([b3f9572](https://github.com/RLinV1/HireLoop/commit/b3f9572988e3fe27b6df73b641889831b64e73e8))

## [0.7.0](https://github.com/RLinV1/HireLoop/compare/v0.6.1...v0.7.0) (2026-12-12)


### Features

* **extension:** track an application as Applied when the user submits it ([#49](https://github.com/RLinV1/HireLoop/issues/49)) ([f2044e9](https://github.com/RLinV1/HireLoop/commit/f2044e9eb2149f94ee2f493a74fc3e2f8aba8ae7))

## [0.6.1](https://github.com/RLinV1/HireLoop/compare/v0.6.0...v0.6.1) (2026-12-12)


### Fixes

* **extension:** fill Ashby's graduation date and resume right, and show a real posting in the demo ([#46](https://github.com/RLinV1/HireLoop/issues/46)) ([a956f7d](https://github.com/RLinV1/HireLoop/commit/a956f7d90630144c96c39e9b2608d7f71f2bd879))

## [0.6.0](https://github.com/RLinV1/HireLoop/compare/v0.5.0...v0.6.0) (2026-12-12)


### Features

* **extension:** fill from the starred or chosen resume ([#59](https://github.com/RLinV1/HireLoop/issues/59)) ([4032f7e](https://github.com/RLinV1/HireLoop/commit/4032f7ed3ab7db3e1d6b309efd979f4bc29c1d77))

## [0.5.0](https://github.com/RLinV1/HireLoop/compare/v0.4.0...v0.5.0) (2026-12-12)


### Features

* **extension:** show the resume and its ATS score in the panel ([#57](https://github.com/RLinV1/HireLoop/issues/57)) ([f04e076](https://github.com/RLinV1/HireLoop/commit/f04e0766b67029143e434f335316cfbd22dd5aae))

## [0.4.0](https://github.com/RLinV1/HireLoop/compare/v0.3.0...v0.4.0) (2026-12-12)


### Features

* **jobs:** show company logos from the stack ([#55](https://github.com/RLinV1/HireLoop/issues/55)) ([bf1b18d](https://github.com/RLinV1/HireLoop/commit/bf1b18daa6a0fdc00cd87121f7b83c5cb0fa8faf))

## [0.3.0](https://github.com/RLinV1/HireLoop/compare/v0.2.4...v0.3.0) (2026-12-12)


### Features

* save a "how did you hear about us" answer for applications ([#52](https://github.com/RLinV1/HireLoop/issues/52)) ([883b6e1](https://github.com/RLinV1/HireLoop/commit/883b6e1a20bf7614010d5fbce5998811ceb495fd))

## [0.2.4](https://github.com/RLinV1/HireLoop/compare/v0.2.3...v0.2.4) (2026-12-12)


### Fixes

* **selfhost:** commit the empty default CA file ([#50](https://github.com/RLinV1/HireLoop/issues/50)) ([9535dc2](https://github.com/RLinV1/HireLoop/commit/9535dc2e1b4b77091f7e52238e7e4bd3adce557c))

## [0.2.3](https://github.com/RLinV1/HireLoop/compare/v0.2.2...v0.2.3) (2026-12-12)


### Fixes

* **extension:** flag Workday fields whose required star is hidden from screen readers ([#47](https://github.com/RLinV1/HireLoop/issues/47)) ([9233924](https://github.com/RLinV1/HireLoop/commit/92339240fa3b48dfe14677ffc859c801224f12d1))

## [0.2.2](https://github.com/RLinV1/HireLoop/compare/v0.2.1...v0.2.2) (2026-12-12)


### Fixes

* **db:** merge the two Alembic heads ([#44](https://github.com/RLinV1/HireLoop/issues/44)) ([455f863](https://github.com/RLinV1/HireLoop/commit/455f863a7458d952e156861f341fc4b0eb5e529c))

## [0.2.1](https://github.com/RLinV1/HireLoop/compare/v0.2.0...v0.2.1) (2026-12-12)


### Fixes

* **extension:** leave nameless optional fields out of the review panel ([#42](https://github.com/RLinV1/HireLoop/issues/42)) ([51b4629](https://github.com/RLinV1/HireLoop/commit/51b4629937ba71b32ca25ea55be985282912d434))

## [0.2.0](https://github.com/RLinV1/HireLoop/compare/v0.1.0...v0.2.0) (2026-12-11)


### Features

* **ai:** pick the resume reading model, and say whether AI or the rules read it ([#32](https://github.com/RLinV1/HireLoop/issues/32)) ([22b2328](https://github.com/RLinV1/HireLoop/commit/22b23283335099d405192179206e7c945ff0fdf3))
* **jobs:** add software postings from Simplify's and Jobright's public lists ([#31](https://github.com/RLinV1/HireLoop/issues/31)) ([4d791fb](https://github.com/RLinV1/HireLoop/commit/4d791fbb2cb428be370a3810c6f08439ec48f323))
* **release:** numbered releases with a changelog ([#34](https://github.com/RLinV1/HireLoop/issues/34)) ([c35d3af](https://github.com/RLinV1/HireLoop/commit/c35d3af6c2f22bec411d62fb35b1cc41874f9cce))
* **release:** release every update as its own version ([#39](https://github.com/RLinV1/HireLoop/issues/39)) ([5860379](https://github.com/RLinV1/HireLoop/commit/5860379fea0136b6a686fd307a985773b15f5e31))
* **release:** show the version and say when an update is out ([#35](https://github.com/RLinV1/HireLoop/issues/35)) ([fca6ee7](https://github.com/RLinV1/HireLoop/commit/fca6ee7bf41d3594a3a18846bab71b527d076547))


### Fixes

* **extension:** match self-identification answers to option fields only ([#33](https://github.com/RLinV1/HireLoop/issues/33)) ([2ee6428](https://github.com/RLinV1/HireLoop/commit/2ee6428b8ab6d322e887699119646ebed13a3b1f))
* **release:** read the release pull request with jq ([#40](https://github.com/RLinV1/HireLoop/issues/40)) ([57affe9](https://github.com/RLinV1/HireLoop/commit/57affe9bfed341584cd8d575fcb19a212b585ee2))

## 0.1.0 (2026-12-11)

The first HireLoop version, before releases were numbered: the Jobs page with
postings scraped at start-up and on a timer, the resume builder with
templates, AI tailoring and the ATS score, stored resumes and cover letters,
the applications tracker, the Chrome extension that fills Greenhouse and
Workday applications for you to review, the Password Manager, Gmail
notifications, the Claude connection over MCP, and Settings > AI Models for
local Ollama models.
