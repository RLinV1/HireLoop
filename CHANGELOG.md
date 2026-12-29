# Changelog

Every HireLoop release, newest first. Release Please writes each entry from
the Conventional Commit titles of the pull requests it holds; see
`docs/releases.md`.

## [0.19.0](https://github.com/RLinV1/HireLoop/compare/v0.18.0...v0.19.0) (2026-12-29)


### Features

* list CareerKernel's and coawp's jobs with their true level ([#512](https://github.com/RLinV1/HireLoop/issues/512)) ([3f58886](https://github.com/RLinV1/HireLoop/commit/3f58886ef1cece9b6be087a3bf780c1506355c52))


### Fixes

* **extension:** fill Oracle, BambooHR and Workday forms right and save a home address ([#513](https://github.com/RLinV1/HireLoop/issues/513)) ([717345a](https://github.com/RLinV1/HireLoop/commit/717345a55992e2c1899318f85d69b87b39c19e2f))
* **extension:** use a new Submit setting at once and say why a job wasn't submitted ([#514](https://github.com/RLinV1/HireLoop/issues/514)) ([2ca6cdc](https://github.com/RLinV1/HireLoop/commit/2ca6cdcbed78cfcfa894b37000a3c2a72ce06459))
* **web:** move the hiring systems above the reviews and make them compact ([#515](https://github.com/RLinV1/HireLoop/issues/515)) ([c8bdc4d](https://github.com/RLinV1/HireLoop/commit/c8bdc4db88c212c8dccd88b2c5d5f6be2761a500))
* **web:** put the extension's download on its setup page ([#508](https://github.com/RLinV1/HireLoop/issues/508)) ([cc0240e](https://github.com/RLinV1/HireLoop/commit/cc0240ebd8501cc9b86d94aee184886ed19bb092))
* **web:** take the app promos off Home and the /desktop page out ([#509](https://github.com/RLinV1/HireLoop/issues/509)) ([7de075f](https://github.com/RLinV1/HireLoop/commit/7de075fe9a0bda64dee47821f3c698770e83932e))

## [0.18.0](https://github.com/RLinV1/HireLoop/compare/v0.17.0...v0.18.0) (2026-12-28)


### Features

* add Submit Without Review to Auto Apply, off by default ([#502](https://github.com/RLinV1/HireLoop/issues/502)) ([6cfba81](https://github.com/RLinV1/HireLoop/commit/6cfba81e28dfed7237ea2d616024ad181077cf6a))
* **admin:** add stats charts and a feedback form ([#424](https://github.com/RLinV1/HireLoop/issues/424)) ([29b7d22](https://github.com/RLinV1/HireLoop/commit/29b7d228a098a58fd65c60d7d4f8562252551ea2))
* **admin:** add the Admin page and an invite-only waitlist ([#406](https://github.com/RLinV1/HireLoop/issues/406)) ([112ff1d](https://github.com/RLinV1/HireLoop/commit/112ff1d3147004191853d01e10806195c84d0080))
* **admin:** count open jobs from Simplify and Jobright ([#434](https://github.com/RLinV1/HireLoop/issues/434)) ([887f796](https://github.com/RLinV1/HireLoop/commit/887f7969ededc311ea13648259ccae016e41477f))
* **admin:** fold long waitlist and feedback messages ([#428](https://github.com/RLinV1/HireLoop/issues/428)) ([75326ea](https://github.com/RLinV1/HireLoop/commit/75326eae2bc61d3a2bde038515dfb56971adb064))
* **admin:** show who is online and what gets filled ([#421](https://github.com/RLinV1/HireLoop/issues/421)) ([810e261](https://github.com/RLinV1/HireLoop/commit/810e26176074aed41ce163af5d725000e66277d0))
* **applications:** suggest a follow-up when an application goes quiet ([#389](https://github.com/RLinV1/HireLoop/issues/389)) ([e0249db](https://github.com/RLinV1/HireLoop/commit/e0249dbedef6e91e0531389ad17f5c20345ef3e0))
* **apps:** allow plain http to single-word home server names ([#372](https://github.com/RLinV1/HireLoop/issues/372)) ([106a8b0](https://github.com/RLinV1/HireLoop/commit/106a8b04656efbeb252dd6c0dc07368370343930))
* **apps:** say when swipes from before a restart were sent ([#381](https://github.com/RLinV1/HireLoop/issues/381)) ([a1f4117](https://github.com/RLinV1/HireLoop/commit/a1f411717caa81be274506bb30769f80bae04ac2))
* **auth:** add a password or another Google account, and Google in the extension ([#461](https://github.com/RLinV1/HireLoop/issues/461)) ([704db72](https://github.com/RLinV1/HireLoop/commit/704db729cd778681250d56551b70d79c7ab3d471))
* **auth:** add GitHub and LinkedIn sign-in ([#412](https://github.com/RLinV1/HireLoop/issues/412)) ([b6ddae3](https://github.com/RLinV1/HireLoop/commit/b6ddae31eddd5a53555ab9ea80de8a9ab8214223))
* **auth:** make sign-up invite-only and ready for Cloudflare ([#393](https://github.com/RLinV1/HireLoop/issues/393)) ([45353fc](https://github.com/RLinV1/HireLoop/commit/45353fce3b15cd1f9491a67394a97d91bcfbf360))
* **auth:** refuse common and easy passwords ([#469](https://github.com/RLinV1/HireLoop/issues/469)) ([2ef9f90](https://github.com/RLinV1/HireLoop/commit/2ef9f9096513d90c72f127511b0cc09f7a89ff88))
* **auto-apply:** look for new matches when you come back to swipe ([#382](https://github.com/RLinV1/HireLoop/issues/382)) ([1793c23](https://github.com/RLinV1/HireLoop/commit/1793c23edd6d434807dc9dd89d15952f5e0f31a1))
* **brand:** use the signature logo everywhere ([#459](https://github.com/RLinV1/HireLoop/issues/459)) ([e036f60](https://github.com/RLinV1/HireLoop/commit/e036f60e9b4bf031e214b4fd80bbd0023db3ca21))
* **companies:** follow a company and hear about its new jobs ([#368](https://github.com/RLinV1/HireLoop/issues/368)) ([8d55d52](https://github.com/RLinV1/HireLoop/commit/8d55d5232d9486b2102abe3069e46a208c4a3c80))
* **desktop:** sign in with Google, LinkedIn or GitHub through the browser ([#419](https://github.com/RLinV1/HireLoop/issues/419)) ([2662f2a](https://github.com/RLinV1/HireLoop/commit/2662f2a9e13a37401f35db4098b79d714832c993))
* **extension:** accept agreements, answer more questions and simplify Settings ([#494](https://github.com/RLinV1/HireLoop/issues/494)) ([82ef06f](https://github.com/RLinV1/HireLoop/commit/82ef06f54a996dbe3442370c00ece3a329daf0ea))
* **extension:** answer where you will work from with your saved work location ([#370](https://github.com/RLinV1/HireLoop/issues/370)) ([b7dc48e](https://github.com/RLinV1/HireLoop/commit/b7dc48ec6850d2c16f3d4cd84a564940876f18b0))
* **extension:** answer written questions when Fill runs ([#436](https://github.com/RLinV1/HireLoop/issues/436)) ([52d3fff](https://github.com/RLinV1/HireLoop/commit/52d3fff259b25e467af9f489647cda48fd53ecdc))
* **extension:** connect to the live site by default ([#433](https://github.com/RLinV1/HireLoop/issues/433)) ([c1409fa](https://github.com/RLinV1/HireLoop/commit/c1409fa2d601ce49b0de35cb0d82ddcabdae24a5))
* **extension:** create accounts for you, with a setting to turn it off ([#385](https://github.com/RLinV1/HireLoop/issues/385)) ([bba1687](https://github.com/RLinV1/HireLoop/commit/bba168717bb9e28f95829d8ad895dcac34546d1c))
* **extension:** sign in once with the saved account during Auto Apply ([#496](https://github.com/RLinV1/HireLoop/issues/496)) ([fb28c34](https://github.com/RLinV1/HireLoop/commit/fb28c34ba02e642480e2a865c6045afda319c409))
* **extension:** sign in through the website with Google, LinkedIn or GitHub ([#416](https://github.com/RLinV1/HireLoop/issues/416)) ([c4151d5](https://github.com/RLinV1/HireLoop/commit/c4151d5899019268a4ecce16992b12030d73f32a))
* **extension:** work on job sites from the install, with no setting ([#490](https://github.com/RLinV1/HireLoop/issues/490)) ([7f3328e](https://github.com/RLinV1/HireLoop/commit/7f3328ec5600c183998e996452c243486a7c7e24))
* **frontend:** add dark mode to the landing, sign-in and onboarding pages ([#426](https://github.com/RLinV1/HireLoop/issues/426)) ([b233897](https://github.com/RLinV1/HireLoop/commit/b233897bc89ce1f0411dd4f9d22db419d3805b11))
* **frontend:** add help guides and suggest the extension on Home ([#435](https://github.com/RLinV1/HireLoop/issues/435)) ([5a47fd4](https://github.com/RLinV1/HireLoop/commit/5a47fd4d6cb6a87e4ab5f0a2fa49532158275950))
* **frontend:** fill Home, give Experiences its own row and separate the tabs ([#415](https://github.com/RLinV1/HireLoop/issues/415)) ([74f2031](https://github.com/RLinV1/HireLoop/commit/74f20312b2aba239b3937d23c95314265e4ef21d))
* **frontend:** make Swipe a deck of job cards with the key facts ([#417](https://github.com/RLinV1/HireLoop/issues/417)) ([8e5f1b1](https://github.com/RLinV1/HireLoop/commit/8e5f1b10c9572408bd960b3a9b5f56195258f393))
* **frontend:** move Application Info under Documents ([#420](https://github.com/RLinV1/HireLoop/issues/420)) ([a86bdf8](https://github.com/RLinV1/HireLoop/commit/a86bdf843c5136e498ba14dbc90bd6178988aeb1))
* **frontend:** recommend the desktop app on Home and give it a page ([#425](https://github.com/RLinV1/HireLoop/issues/425)) ([d2e477f](https://github.com/RLinV1/HireLoop/commit/d2e477fa6b31a167abc7d5a3586abb031030df84))
* **frontend:** shorter sidebar and a one-screen Home with your profile ([#374](https://github.com/RLinV1/HireLoop/issues/374)) ([5c6e7da](https://github.com/RLinV1/HireLoop/commit/5c6e7da32caea675249a0a918aa592a5be9617ce))
* **jobs:** add roles for every major ([#446](https://github.com/RLinV1/HireLoop/issues/446)) ([93549dc](https://github.com/RLinV1/HireLoop/commit/93549dc439e5ddfea361cbbeb42ce50d13781a68))
* **jobs:** give every job a category ([#471](https://github.com/RLinV1/HireLoop/issues/471)) ([ea773e8](https://github.com/RLinV1/HireLoop/commit/ea773e8849d289c98ca90690b2999342272af59b))
* **jobs:** hide a company you don't want to see ([#387](https://github.com/RLinV1/HireLoop/issues/387)) ([fb41483](https://github.com/RLinV1/HireLoop/commit/fb414839238ed95e023cd078b4ca979e0264a051))
* **jobs:** link Jobright jobs to the employer, drop copies and date them truly ([#322](https://github.com/RLinV1/HireLoop/issues/322)) ([336ed9b](https://github.com/RLinV1/HireLoop/commit/336ed9be0fad58cb78d7c017bc47f0df6be45f7a))
* **jobs:** list US jobs only ([#468](https://github.com/RLinV1/HireLoop/issues/468)) ([d71118d](https://github.com/RLinV1/HireLoop/commit/d71118d81230a2b2f074add06707303e259352f0))
* **jobs:** say when a job was listed again ([#386](https://github.com/RLinV1/HireLoop/issues/386)) ([f91600c](https://github.com/RLinV1/HireLoop/commit/f91600c446ba67ad90547c60e426998a05eb1c66))
* **jobs:** show similar jobs on a job's page ([#369](https://github.com/RLinV1/HireLoop/issues/369)) ([c460cbb](https://github.com/RLinV1/HireLoop/commit/c460cbb1e6cb217fa7d64365bb34a25bc7aef6df))
* **landing:** film the demo again with the new logo ([#474](https://github.com/RLinV1/HireLoop/issues/474)) ([001aa14](https://github.com/RLinV1/HireLoop/commit/001aa145be36ed9a5ea9cf56c90ca35030dc9f50))
* **landing:** glide the reviews and offer the hosted beta ([#460](https://github.com/RLinV1/HireLoop/issues/460)) ([17fb6a5](https://github.com/RLinV1/HireLoop/commit/17fb6a501d5ec9b58d94500dfdf9dbee2352cf52))
* **landing:** redesign the landing page around a new loop ([#432](https://github.com/RLinV1/HireLoop/issues/432)) ([2d95dea](https://github.com/RLinV1/HireLoop/commit/2d95deadd0bedc4957a5e82e37389178f016def1))
* **landing:** show the features in panels and add pages for the apps ([#450](https://github.com/RLinV1/HireLoop/issues/450)) ([f21fc0c](https://github.com/RLinV1/HireLoop/commit/f21fc0c8ee14c058d12b4cd12a8e4c0c1ebaf534))
* list roles by popularity ([#437](https://github.com/RLinV1/HireLoop/issues/437)) ([147acf3](https://github.com/RLinV1/HireLoop/commit/147acf365ec02d8e21d165c9617f229c460cdf15))
* list SpeedyApply's jobs and fill in list jobs' descriptions ([#503](https://github.com/RLinV1/HireLoop/issues/503)) ([4d7f185](https://github.com/RLinV1/HireLoop/commit/4d7f1855728d451f11fb33ce2eadb33569bac96e))
* **mobile:** sign in to the phone apps through the website ([#418](https://github.com/RLinV1/HireLoop/issues/418)) ([90468d2](https://github.com/RLinV1/HireLoop/commit/90468d2d17911f4997663be4dfea33170a76aa34))
* **onboarding:** show roles from every field ([#449](https://github.com/RLinV1/HireLoop/issues/449)) ([b1a87b0](https://github.com/RLinV1/HireLoop/commit/b1a87b06de698edd4aed48f2a5cfbe16fc131ef5))
* **profile:** pick your phone's country from a list ([#383](https://github.com/RLinV1/HireLoop/issues/383)) ([d1ba39f](https://github.com/RLinV1/HireLoop/commit/d1ba39f9bcc598c0b4f97c4510e68a9388aede22))
* **profile:** save a phone country code and a work location for forms ([#339](https://github.com/RLinV1/HireLoop/issues/339)) ([40515ed](https://github.com/RLinV1/HireLoop/commit/40515edc89222857e6a02e07bcb724ab6c830f8d))
* **resumes:** show which resume gets replies ([#367](https://github.com/RLinV1/HireLoop/issues/367)) ([9acb93a](https://github.com/RLinV1/HireLoop/commit/9acb93acab43f8ae387d5698ee2753d93ff2158e))
* **scraper:** add 87 company job boards ([#465](https://github.com/RLinV1/HireLoop/issues/465)) ([492474d](https://github.com/RLinV1/HireLoop/commit/492474dbcdb58f03119bd5dc8bd03ec52c7f7c9b))
* **scraper:** read Amazon, ByteDance and Intuit job boards and date TikTok jobs ([#343](https://github.com/RLinV1/HireLoop/issues/343)) ([f936537](https://github.com/RLinV1/HireLoop/commit/f936537c6c703fb7661fee437c6cb1b64b1d88b9))
* **scraper:** read BAE Systems, General Atomics and Teradyne job boards ([#323](https://github.com/RLinV1/HireLoop/issues/323)) ([f3c993d](https://github.com/RLinV1/HireLoop/commit/f3c993da7f985dfa86a95af491ece17258fcd21a))
* **scraper:** read the public job lists for every major ([#442](https://github.com/RLinV1/HireLoop/issues/442)) ([e8e8730](https://github.com/RLinV1/HireLoop/commit/e8e8730a90d3e270ab1c71a57e5210ccb91e2f48))
* **scraper:** read Workday and iCIMS jobs from a home computer ([#486](https://github.com/RLinV1/HireLoop/issues/486)) ([a3427d7](https://github.com/RLinV1/HireLoop/commit/a3427d739b1b998653276f09b9112458ab5933fd))
* show real people to contact for each job ([#430](https://github.com/RLinV1/HireLoop/issues/430)) ([18223b8](https://github.com/RLinV1/HireLoop/commit/18223b86dca819d6b02b4e6b60d6f7d11cb37303))
* **skills:** show the skills your saved jobs ask for most ([#388](https://github.com/RLinV1/HireLoop/issues/388)) ([c5c2bef](https://github.com/RLinV1/HireLoop/commit/c5c2befcfcdd4c82a224ccc277f9476a4951f9ac))
* **tracker:** add any job by its link, with its description ([#452](https://github.com/RLinV1/HireLoop/issues/452)) ([19e1dce](https://github.com/RLinV1/HireLoop/commit/19e1dcedc0404bd4bf3c219a34a862327debb545))
* **tracker:** export applications as a CSV file ([#363](https://github.com/RLinV1/HireLoop/issues/363)) ([d528dc9](https://github.com/RLinV1/HireLoop/commit/d528dc9d4ff4c63f7d50fc742ffc9a84e49cb859))
* **tracker:** prepare for an interview from the posting and your own experiences ([#390](https://github.com/RLinV1/HireLoop/issues/390)) ([8280c30](https://github.com/RLinV1/HireLoop/commit/8280c30c905a10d2b8881ffeb313b84b84d597cc))
* **tracker:** suggest stage changes from your own Gmail ([#392](https://github.com/RLinV1/HireLoop/issues/392)) ([2b8c415](https://github.com/RLinV1/HireLoop/commit/2b8c415fca768629540656733229b7c677f945e4))
* **tracker:** tailor and score jobs you added, and save only the job's text ([#458](https://github.com/RLinV1/HireLoop/issues/458)) ([2f94e13](https://github.com/RLinV1/HireLoop/commit/2f94e13d0d47b84b8a999bfd2340f65841f037fe))
* **web:** put Profile back in the sidebar ([#481](https://github.com/RLinV1/HireLoop/issues/481)) ([405144f](https://github.com/RLinV1/HireLoop/commit/405144f12d8a6d5201b7f62c366ea34cd68c1e8d))
* **web:** select the resume sent and reopen the application from the Tracker ([#491](https://github.com/RLinV1/HireLoop/issues/491)) ([8f3a0f3](https://github.com/RLinV1/HireLoop/commit/8f3a0f33d4ac8a65dd2f7b5709f0942a39e7f024))
* **website:** open Send Feedback in a popup ([#448](https://github.com/RLinV1/HireLoop/issues/448)) ([3e63590](https://github.com/RLinV1/HireLoop/commit/3e635909ca1df36d42cb803e8e4dbac92c8bab03))


### Fixes

* **android:** keep unsent swipes and Undo when the app is killed, drop overtaken Auto Apply reads ([#338](https://github.com/RLinV1/HireLoop/issues/338)) ([28b6a81](https://github.com/RLinV1/HireLoop/commit/28b6a81c3d40367ee947aade9a490fba0aa73128))
* **api:** match an Eightfold form to its posting ([#489](https://github.com/RLinV1/HireLoop/issues/489)) ([4baade0](https://github.com/RLinV1/HireLoop/commit/4baade0615f94d2838ba35a1a52d4af265ad1cea))
* **api:** read a GPA whole when the PDF draws it with a gap ([#498](https://github.com/RLinV1/HireLoop/issues/498)) ([683d5bb](https://github.com/RLinV1/HireLoop/commit/683d5bb1e4b83a093d84370c9530226bc567053e))
* **api:** read a school's whole major and the coursework beside its GPA ([#499](https://github.com/RLinV1/HireLoop/issues/499)) ([577b099](https://github.com/RLinV1/HireLoop/commit/577b099601846cd9e5a3e015434e9bfe674c7704))
* **api:** read lowercase company names, Dean's List and more skills from a resume ([#501](https://github.com/RLinV1/HireLoop/issues/501)) ([666a776](https://github.com/RLinV1/HireLoop/commit/666a7765c3aea6bf51afb35396eab7e1aa4bdfbe))
* **api:** read resumes of graduates and more job types ([#504](https://github.com/RLinV1/HireLoop/issues/504)) ([f6e3500](https://github.com/RLinV1/HireLoop/commit/f6e35009e798f3c7edb020b9e14d79d8976183a6))
* **api:** stop a crafted email or resume from stalling the server ([#407](https://github.com/RLinV1/HireLoop/issues/407)) ([73008c5](https://github.com/RLinV1/HireLoop/commit/73008c5f9eeb7010133109d86eb1a93d1d17cc4a))
* **applications:** start queued jobs from their row and track Apply Now ([#373](https://github.com/RLinV1/HireLoop/issues/373)) ([a72ec0c](https://github.com/RLinV1/HireLoop/commit/a72ec0c3b0955b6435dc01a91a6d22fcda15e5eb))
* **apps:** never let a saved swipe undo a later change ([#379](https://github.com/RLinV1/HireLoop/issues/379)) ([09dd655](https://github.com/RLinV1/HireLoop/commit/09dd655e6bb0256fb7f0a142b368fdb53e191303))
* **apps:** stop offering an undo saved over a day ago ([#380](https://github.com/RLinV1/HireLoop/issues/380)) ([189accb](https://github.com/RLinV1/HireLoop/commit/189accb1212ae152b4d90c4662d96b470aee7e00))
* **auto-apply:** let a skipped job be queued again ([#484](https://github.com/RLinV1/HireLoop/issues/484)) ([220fae6](https://github.com/RLinV1/HireLoop/commit/220fae6018efd646427725d43b5b515d41c3c7b8))
* **deps:** patch the packages the coverage tool brings in ([#410](https://github.com/RLinV1/HireLoop/issues/410)) ([cd3b9cc](https://github.com/RLinV1/HireLoop/commit/cd3b9cc2579d57d8c1108814e899111b7369af10))
* **desktop:** open email links in the mail app ([#371](https://github.com/RLinV1/HireLoop/issues/371)) ([9ea316b](https://github.com/RLinV1/HireLoop/commit/9ea316b45ac2876c23b67dae6bd6e3d009e8f76c))
* **desktop:** retry sooner after a failed look, end the session on Change Server ([#346](https://github.com/RLinV1/HireLoop/issues/346)) ([10ae38d](https://github.com/RLinV1/HireLoop/commit/10ae38d8ad96af2569014bbd1a2b49ce61d443d4))
* **extension:** always tick terms boxes, on account pages too ([#384](https://github.com/RLinV1/HireLoop/issues/384)) ([62005a4](https://github.com/RLinV1/HireLoop/commit/62005a4f6d880f4eaee355c15feebcb9c6fb62cf))
* **extension:** ask for drafts that fit small boxes and say when one was cut ([#378](https://github.com/RLinV1/HireLoop/issues/378)) ([ba8a96c](https://github.com/RLinV1/HireLoop/commit/ba8a96c4a70853b10c730f4c9ffd0e98ea8db19f))
* **extension:** draw the panel in the website's theme ([#482](https://github.com/RLinV1/HireLoop/issues/482)) ([73c8402](https://github.com/RLinV1/HireLoop/commit/73c8402edd762a4f03472f3729651ebfbc13dc52))
* **extension:** get through Eightfold applications ([#485](https://github.com/RLinV1/HireLoop/issues/485)) ([81d8af4](https://github.com/RLinV1/HireLoop/commit/81d8af469e6f19b40466fa42d2dbed864c1d7cf1))
* **extension:** give the restart screen its padding ([#478](https://github.com/RLinV1/HireLoop/issues/478)) ([f5fe0eb](https://github.com/RLinV1/HireLoop/commit/f5fe0eb30dab3d866fef75d85a5f0062eb107855))
* **extension:** leave the code off the phone when the page already picked it ([#377](https://github.com/RLinV1/HireLoop/issues/377)) ([66edca9](https://github.com/RLinV1/HireLoop/commit/66edca9a500c0349c1fd74e89960ebeb1effa23d))
* **extension:** offer Add to Tracker only for jobs HireLoop doesn't have ([#479](https://github.com/RLinV1/HireLoop/issues/479)) ([d98bf5f](https://github.com/RLinV1/HireLoop/commit/d98bf5f8fcc71d4f0ff69bc11d6829ee727713be))
* **extension:** restart after an update instead of filling with mixed files ([#376](https://github.com/RLinV1/HireLoop/issues/376)) ([86798f5](https://github.com/RLinV1/HireLoop/commit/86798f520e405073ff2139fb18d2d1de3010b70a))
* **extension:** say a box's limit, send the phone code once and search code lists by country ([#345](https://github.com/RLinV1/HireLoop/issues/345)) ([d2f21c7](https://github.com/RLinV1/HireLoop/commit/d2f21c784b672da117f859c40699b3b8cd06fb1e))
* **extension:** show the resume on IBM's application ([#477](https://github.com/RLinV1/HireLoop/issues/477)) ([5a875e1](https://github.com/RLinV1/HireLoop/commit/5a875e1c0f4262f157d85332d281ed6498143075))
* **extension:** sign in on the website, and show it in the panel ([#476](https://github.com/RLinV1/HireLoop/issues/476)) ([9f01fec](https://github.com/RLinV1/HireLoop/commit/9f01feca509f633501fc391bfc22d0b729f386b0))
* **extension:** stop the errors after a reload and style the panel's menus ([#493](https://github.com/RLinV1/HireLoop/issues/493)) ([8dd563c](https://github.com/RLinV1/HireLoop/commit/8dd563cb3283fe3522f8a21a9950bc9689149b0d))
* **extension:** take slow Workday picks and attach the resume to Autofill with Resume ([#488](https://github.com/RLinV1/HireLoop/issues/488)) ([958d60c](https://github.com/RLinV1/HireLoop/commit/958d60c6049921fd6adcf152b684a5083c5065c5))
* **extension:** take the on-page panel away when the extension reloads ([#480](https://github.com/RLinV1/HireLoop/issues/480)) ([ff57e57](https://github.com/RLinV1/HireLoop/commit/ff57e579f7bf0543c6478e59f55cb08f683986c0))
* finish the open items of the UI audit ([#431](https://github.com/RLinV1/HireLoop/issues/431)) ([7f3f972](https://github.com/RLinV1/HireLoop/commit/7f3f9724b5671bab5c238a5ac382720751b1b8cc))
* **frontend:** give setup's links page its own heading ([#422](https://github.com/RLinV1/HireLoop/issues/422)) ([eec8bf4](https://github.com/RLinV1/HireLoop/commit/eec8bf4210139df220f81e831d3aa59e43e19761))
* **frontend:** keep keyboard focus on Swipe and announce status messages ([#427](https://github.com/RLinV1/HireLoop/issues/427)) ([2ebaeaa](https://github.com/RLinV1/HireLoop/commit/2ebaeaa1ae787af6e5f1cace9ad5a7db5de576f1))
* **frontend:** say Sign up with Google on the sign-up page ([#466](https://github.com/RLinV1/HireLoop/issues/466)) ([b50d5ed](https://github.com/RLinV1/HireLoop/commit/b50d5ed4fa6a3d463adb3a244e25c65f7c3b4750))
* **frontend:** start light and keep onboarding light ([#413](https://github.com/RLinV1/HireLoop/issues/413)) ([d6b63af](https://github.com/RLinV1/HireLoop/commit/d6b63afd984e4d33d6bea7076113a0dafd209f21))
* **frontend:** swipe a card when the drag starts on its logo ([#411](https://github.com/RLinV1/HireLoop/issues/411)) ([d791439](https://github.com/RLinV1/HireLoop/commit/d791439ffa19b39c5dd6649f55a3059adf4cd7b2))
* **frontend:** widen the waitlist popup and match the bot check to the page ([#423](https://github.com/RLinV1/HireLoop/issues/423)) ([a816b82](https://github.com/RLinV1/HireLoop/commit/a816b823f8f77610da33c69ece408cb7b8990c82))
* **infra:** clear old images before a deploy, and merge the two migration heads ([#505](https://github.com/RLinV1/HireLoop/issues/505)) ([04aed1d](https://github.com/RLinV1/HireLoop/commit/04aed1dc891cd13976699c79bab4306a266a1302))
* **infra:** hold requests while a deploy restarts the app ([#451](https://github.com/RLinV1/HireLoop/issues/451)) ([07c2c2e](https://github.com/RLinV1/HireLoop/commit/07c2c2e105c4afcf6b594fd9bf172f4ec00219b1))
* **infra:** keep Ollama off the live hosts ([#405](https://github.com/RLinV1/HireLoop/issues/405)) ([6b6496e](https://github.com/RLinV1/HireLoop/commit/6b6496eca4d88c182494f779aae299739493063c))
* **ios:** refill after late swipes and keep unsent swipes and Undo across a kill ([#337](https://github.com/RLinV1/HireLoop/issues/337)) ([a36ec69](https://github.com/RLinV1/HireLoop/commit/a36ec69c38768302a5f54643b7619a51007d02af))
* **jobs:** add the Workday jobs GitHub's scraper reaches ([#472](https://github.com/RLinV1/HireLoop/issues/472)) ([7a16f5e](https://github.com/RLinV1/HireLoop/commit/7a16f5eaead34302314b05c37a0fb32a06dd8d0b))
* **jobs:** ask refused Workday boards again in the same round ([#473](https://github.com/RLinV1/HireLoop/issues/473)) ([5259439](https://github.com/RLinV1/HireLoop/commit/5259439a9efdfd7520aab42f6291b64f7464f7ff))
* **jobs:** file architects, compliance and science jobs under the right role ([#467](https://github.com/RLinV1/HireLoop/issues/467)) ([46e471f](https://github.com/RLinV1/HireLoop/commit/46e471fbf2328d67f2c6c00c5fb60f5fcf66e1fb))
* **jobs:** give stored iCIMS jobs their real titles and roles ([#361](https://github.com/RLinV1/HireLoop/issues/361)) ([635c930](https://github.com/RLinV1/HireLoop/commit/635c930f41006a2127bab7257948646a4acdfc95))
* **jobs:** make the daily digest follow Job Preferences ([#344](https://github.com/RLinV1/HireLoop/issues/344)) ([e38e267](https://github.com/RLinV1/HireLoop/commit/e38e2678742ecbe1fae9b55964c260da0e60fe41))
* **jobs:** read a US town as its state, not a city abroad ([#359](https://github.com/RLinV1/HireLoop/issues/359)) ([ee4f352](https://github.com/RLinV1/HireLoop/commit/ee4f3521aa81520a68bb56b112a3174748194513))
* **jobs:** read the descriptions four readers missed ([#470](https://github.com/RLinV1/HireLoop/issues/470)) ([f52490d](https://github.com/RLinV1/HireLoop/commit/f52490d6c503f94170183cb56c44a34bc93dc3cb))
* **jobs:** retry a scraping round soon after a deploy stops one ([#463](https://github.com/RLinV1/HireLoop/issues/463)) ([f4bb8b7](https://github.com/RLinV1/HireLoop/commit/f4bb8b79af45d5fd5df9d284b74c0d167b7f6ffd))
* let a connected Claude or ChatGPT tailor resumes and write letters on the live site ([#500](https://github.com/RLinV1/HireLoop/issues/500)) ([9f5c680](https://github.com/RLinV1/HireLoop/commit/9f5c680f954202b53eb91eec0386d38a026020d1))
* limit password guessing on the website and make dark mode readable ([#320](https://github.com/RLinV1/HireLoop/issues/320)) ([7b91cad](https://github.com/RLinV1/HireLoop/commit/7b91cad674b64b9cc017ce08b0acdad8e007181c))
* **onboarding:** keep an upload as it is and require a location ([#414](https://github.com/RLinV1/HireLoop/issues/414)) ([0e9c146](https://github.com/RLinV1/HireLoop/commit/0e9c1463e3c283dcbf199219269a1aeb687e5dd4))
* **onboarding:** keep the saved resume across a reload ([#360](https://github.com/RLinV1/HireLoop/issues/360)) ([59ed574](https://github.com/RLinV1/HireLoop/commit/59ed574736cb6cf9c3b69da19e9b26634d88420a))
* **scraper:** leave out boards read in the last 12 hours at home ([#492](https://github.com/RLinV1/HireLoop/issues/492)) ([922c675](https://github.com/RLinV1/HireLoop/commit/922c675f1726e1b9437a7fc285e297b530de4569))
* **scraper:** match robots.txt the standard way ([#362](https://github.com/RLinV1/HireLoop/issues/362)) ([3d01e32](https://github.com/RLinV1/HireLoop/commit/3d01e32066b1441536db2d0c5725534b753ca3a0))
* **scraper:** read Oracle boards a few postings short of their count ([#464](https://github.com/RLinV1/HireLoop/issues/464)) ([5a14996](https://github.com/RLinV1/HireLoop/commit/5a14996a61709abe33b7dd8f573ddf41221c4f64))
* **scraper:** read Rippling boards from its open API ([#462](https://github.com/RLinV1/HireLoop/issues/462)) ([e6bdf0a](https://github.com/RLinV1/HireLoop/commit/e6bdf0ae42db0a332379323fe5ceb1f401c16c3d))
* **scraper:** stop only the Workday data center that refuses ([#441](https://github.com/RLinV1/HireLoop/issues/441)) ([483d4c3](https://github.com/RLinV1/HireLoop/commit/483d4c37cf7f8305316e75cc14e477e8c32dceb7))
* **web:** keep the Swipe deck going while swipes are still saving ([#340](https://github.com/RLinV1/HireLoop/issues/340)) ([7aa05d1](https://github.com/RLinV1/HireLoop/commit/7aa05d1ad2613c2e6fcc3bf6cd789e5135cc5a85))
* **web:** make dark mode brighter and easier to read ([#475](https://github.com/RLinV1/HireLoop/issues/475)) ([179cbd2](https://github.com/RLinV1/HireLoop/commit/179cbd29ce90f69b046a4d6ad3a34c138a623df4))
* **web:** show company logos on white in dark mode ([#483](https://github.com/RLinV1/HireLoop/issues/483)) ([5342d15](https://github.com/RLinV1/HireLoop/commit/5342d15bf9cbd323558edecce60fe8bf1bbeeeb0))
* **web:** show the primary resume's school on My Profile ([#497](https://github.com/RLinV1/HireLoop/issues/497)) ([c3a30d7](https://github.com/RLinV1/HireLoop/commit/c3a30d75afd360bedaebf0b5a6d752cb767de9aa))
* **web:** show the recruiter's email on their card ([#487](https://github.com/RLinV1/HireLoop/issues/487)) ([a2118d5](https://github.com/RLinV1/HireLoop/commit/a2118d5eb5a8170ce8bb501b64110b517d552c4c))
* **web:** stop asking "Did You Apply?" when the extension is connected ([#495](https://github.com/RLinV1/HireLoop/issues/495)) ([f02009f](https://github.com/RLinV1/HireLoop/commit/f02009fb2cf148b75ae1c50e4fb1677ca8994246))


### Speed

* **auto-apply:** count the queue without loading its jobs ([#375](https://github.com/RLinV1/HireLoop/issues/375)) ([434c86e](https://github.com/RLinV1/HireLoop/commit/434c86e0ab7929306f3af526dff5fb29f126ccf0))

## [0.17.0](https://github.com/RLinV1/HireLoop/compare/v0.16.0...v0.17.0) (2026-12-25)


### Features

* **android:** count Saved as In progress and name each posting's site, as the website does ([#252](https://github.com/RLinV1/HireLoop/issues/252)) ([8302b7f](https://github.com/RLinV1/HireLoop/commit/8302b7f20021561ff653c289a7e6326e06344ebb))
* **android:** filter the swipe deck by location and role ([#235](https://github.com/RLinV1/HireLoop/issues/235)) ([1d98d96](https://github.com/RLinV1/HireLoop/commit/1d98d9613f15e220f53b708c0d47ecd210a46e24))
* **android:** filter the swipe deck by salary, start date and auto apply ([#237](https://github.com/RLinV1/HireLoop/issues/237)) ([cc17e14](https://github.com/RLinV1/HireLoop/commit/cc17e14b7f90affe3ecb94cc41fbd097848f60eb))
* **android:** filter the swipe deck like the Jobs page ([#215](https://github.com/RLinV1/HireLoop/issues/215)) ([26991ea](https://github.com/RLinV1/HireLoop/commit/26991eaf3c1efec827eb50c796b4cd22779c2df8))
* **android:** follow the phone's dark mode ([#239](https://github.com/RLinV1/HireLoop/issues/239)) ([a5a2b1c](https://github.com/RLinV1/HireLoop/commit/a5a2b1cca5eba6e3196a60f4288fdd9ca0eab9a3))
* **android:** show company logos on the deck's cards from the user's server ([#241](https://github.com/RLinV1/HireLoop/issues/241)) ([450ac88](https://github.com/RLinV1/HireLoop/commit/450ac8884d82ebddabe7a7e746ea921fcacadf10))
* **android:** Swipe first, with Auto Apply, Documents and Profile tabs ([#264](https://github.com/RLinV1/HireLoop/issues/264)) ([38f9445](https://github.com/RLinV1/HireLoop/commit/38f9445c42ab2bf7e1f02b118eaa238aff038973))
* **api:** serve the Jobs page's filters from one list the website and apps share ([#312](https://github.com/RLinV1/HireLoop/issues/312)) ([2c810e9](https://github.com/RLinV1/HireLoop/commit/2c810e9537b9a083e8cd2ee11a1b726d6293e151))
* **app:** fill onboarding from the resume, suggest cities and filter by job source ([#310](https://github.com/RLinV1/HireLoop/issues/310)) ([a8814af](https://github.com/RLinV1/HireLoop/commit/a8814af0b3181380d14d930bef4dca10196ddcb4))
* **app:** show every job when all of a filter's options are picked, and clear up job cards ([#314](https://github.com/RLinV1/HireLoop/issues/314)) ([e8ba3b3](https://github.com/RLinV1/HireLoop/commit/e8ba3b3d0057e2d3e937e74d16559d7e80bdb3ec))
* **backend:** Auto Apply settings and the boxes it ticked ([#259](https://github.com/RLinV1/HireLoop/issues/259)) ([af911ad](https://github.com/RLinV1/HireLoop/commit/af911add55439b6b1128e94022da83c9a6b5a95a))
* **connections:** import LinkedIn connections and show who you know at a company ([#262](https://github.com/RLinV1/HireLoop/issues/262)) ([42a6e2d](https://github.com/RLinV1/HireLoop/commit/42a6e2d67705df7d2d9ae9cf7e16b3589d9ba404))
* **desktop:** dark mode that follows the computer or View &gt; Appearance ([#234](https://github.com/RLinV1/HireLoop/issues/234)) ([483b5cc](https://github.com/RLinV1/HireLoop/commit/483b5ccfc255c62603f32a301e3ed931ca5d5947))
* **desktop:** HireLoop app for Mac and Windows ([#219](https://github.com/RLinV1/HireLoop/issues/219)) ([39f42d1](https://github.com/RLinV1/HireLoop/commit/39f42d12aa6f3d507cc515fee4da1aab5466dfb8))
* **desktop:** menu bar icon and notifications when jobs need you ([#223](https://github.com/RLinV1/HireLoop/issues/223)) ([ed1b12e](https://github.com/RLinV1/HireLoop/commit/ed1b12e206f6568ed804e76fa6439653497168ef))
* **desktop:** Open at Login and screen reader support on Swipe ([#231](https://github.com/RLinV1/HireLoop/issues/231)) ([5317e2a](https://github.com/RLinV1/HireLoop/commit/5317e2a4a24d8ed236b2a6bae7f8aa03667f151c))
* **desktop:** show the website itself, full size, in place of copied screens ([#313](https://github.com/RLinV1/HireLoop/issues/313)) ([dbd4015](https://github.com/RLinV1/HireLoop/commit/dbd4015547f21d9b741a42ba38cbc2c1296b9001))
* **desktop:** Workplace, Job Type, Experience and visa filters on the deck ([#224](https://github.com/RLinV1/HireLoop/issues/224)) ([ece3ae1](https://github.com/RLinV1/HireLoop/commit/ece3ae19d43ad90f40952a75228705ccbd327934))
* **extension:** close submitted tabs and let users close the icon ([#272](https://github.com/RLinV1/HireLoop/issues/272)) ([04aae33](https://github.com/RLinV1/HireLoop/commit/04aae3341442d4596541aeb378172c739f1e8a45))
* **extension:** follow a posting's Apply link and say why a queue tab waits ([#260](https://github.com/RLinV1/HireLoop/issues/260)) ([cd19985](https://github.com/RLinV1/HireLoop/commit/cd199857a42431739f8aef83f02903fa09a1c91e))
* **extension:** Submit for me and Tick terms boxes ([#261](https://github.com/RLinV1/HireLoop/issues/261)) ([1534aaa](https://github.com/RLinV1/HireLoop/commit/1534aaa62b4f5c877068485043159807533f9a7d))
* **frontend:** Auto Apply settings, experimental Swipe tab ([#263](https://github.com/RLinV1/HireLoop/issues/263)) ([bef2843](https://github.com/RLinV1/HireLoop/commit/bef2843078bc124e00e15202ba439a94513ecc50))
* **frontend:** dark mode for the website ([#233](https://github.com/RLinV1/HireLoop/issues/233)) ([03e849c](https://github.com/RLinV1/HireLoop/commit/03e849cf1cded547999cfc6c61903cd78793174e))
* **frontend:** number the Companies pages ([#275](https://github.com/RLinV1/HireLoop/issues/275)) ([cbb92e3](https://github.com/RLinV1/HireLoop/commit/cbb92e36fd05d3048a698d57c74198debbda9b59))
* **frontend:** show a popup while a resume is read and review its details ([#276](https://github.com/RLinV1/HireLoop/issues/276)) ([6e8009b](https://github.com/RLinV1/HireLoop/commit/6e8009be952c35a840798f86ad78911dc7266954))
* **frontend:** sign in right after sign-up and show typed passwords ([#271](https://github.com/RLinV1/HireLoop/issues/271)) ([00825f6](https://github.com/RLinV1/HireLoop/commit/00825f6e29fd8cbe191122ffe99c2c2d21d8f66d))
* **ios:** company logos on the deck's cards from the user's server ([#245](https://github.com/RLinV1/HireLoop/issues/245)) ([e3b25e4](https://github.com/RLinV1/HireLoop/commit/e3b25e4ba0bf8c9f969b59e9a1532d991cfd0510))
* **ios:** count Saved as In progress and name each posting's site, as the website does ([#251](https://github.com/RLinV1/HireLoop/issues/251)) ([d1893e7](https://github.com/RLinV1/HireLoop/commit/d1893e75d04bb153eeea1bbaeb8b2cbf5f6d352c))
* **ios:** dark mode that follows the phone ([#236](https://github.com/RLinV1/HireLoop/issues/236)) ([3a3375c](https://github.com/RLinV1/HireLoop/commit/3a3375ca23c2f9263c14b34fddff31b0c0f086fe))
* **ios:** HireLoop app for iPhone and iPad ([#226](https://github.com/RLinV1/HireLoop/issues/226)) ([28f1efd](https://github.com/RLinV1/HireLoop/commit/28f1efd52742538450c05b78ad316ab6d4e6268e))
* **ios:** Location, Role, Salary and Start Date filters on the deck ([#247](https://github.com/RLinV1/HireLoop/issues/247)) ([d2d2852](https://github.com/RLinV1/HireLoop/commit/d2d28527cd2d5f906571af8eb7bd4da7267462a0))
* **ios:** Swipe first, with Auto Apply, Documents and Profile tabs ([#265](https://github.com/RLinV1/HireLoop/issues/265)) ([7867737](https://github.com/RLinV1/HireLoop/commit/786773741613f20c9d252cc5241a3dfbf96ccb86))
* **ios:** Workplace, Job Type, Experience and visa filters on the deck ([#228](https://github.com/RLinV1/HireLoop/issues/228)) ([916087a](https://github.com/RLinV1/HireLoop/commit/916087ab13f3b27d415317661678ba9a5dfd9e29))
* **jobs:** add a company directory and show people to contact on every job ([#255](https://github.com/RLinV1/HireLoop/issues/255)) ([07ae48f](https://github.com/RLinV1/HireLoop/commit/07ae48fe25b0e5ecfe7e18caf91491802fb2683f))
* **jobs:** name each job's site, filter by it and turn sites off ([#309](https://github.com/RLinV1/HireLoop/issues/309)) ([b38b023](https://github.com/RLinV1/HireLoop/commit/b38b023ed5e18aa0b9b0b7ee9081da7e51a7f1c3))
* **landing:** show the animated film on the demo page ([#274](https://github.com/RLinV1/HireLoop/issues/274)) ([88acd59](https://github.com/RLinV1/HireLoop/commit/88acd5934b24cc4d85c60f9149b503e1c9faea9d))
* **scraper:** read whole Jobvite boards and add 101 JazzHR and Jobvite boards ([#254](https://github.com/RLinV1/HireLoop/issues/254)) ([48ba34a](https://github.com/RLinV1/HireLoop/commit/48ba34a0f31636741b8a3dd472628a8a17300ed0))


### Fixes

* **ai:** keep the local model close to the facts and tailoring's numbers ([#307](https://github.com/RLinV1/HireLoop/issues/307)) ([6a669ce](https://github.com/RLinV1/HireLoop/commit/6a669ce354d7b55b199ef26e7afc70a9007cf346))
* **android:** drop the deck's Auto Apply Supported filter, which changed nothing ([#240](https://github.com/RLinV1/HireLoop/issues/240)) ([c67b22f](https://github.com/RLinV1/HireLoop/commit/c67b22fcd7b9f40728edfe4601761982bf23e54a))
* **android:** keep the page on rotation and count applications in progress ([#214](https://github.com/RLinV1/HireLoop/issues/214)) ([4651482](https://github.com/RLinV1/HireLoop/commit/46514828eac972e864ee8eea9a3e69a710da1ba5))
* **android:** keep the session when the server can't be reached ([#213](https://github.com/RLinV1/HireLoop/issues/213)) ([cddd30f](https://github.com/RLinV1/HireLoop/commit/cddd30fd916b87dca26779aec5dba0a9373d2cd7))
* **android:** open at sign-in when the saved session can't be read ([#238](https://github.com/RLinV1/HireLoop/issues/238)) ([e73af6c](https://github.com/RLinV1/HireLoop/commit/e73af6c9c81f1323b28e2751057220b4c9503459))
* **android:** races on the Swipe and Auto Apply tabs ([#280](https://github.com/RLinV1/HireLoop/issues/280)) ([336187f](https://github.com/RLinV1/HireLoop/commit/336187fc7aef1d6f06f674a5628287e53136afbf))
* **android:** reload when back in front, keep why a load failed, refill after late swipes ([#297](https://github.com/RLinV1/HireLoop/issues/297)) ([2ae53c7](https://github.com/RLinV1/HireLoop/commit/2ae53c744499610ad8ff3b18a09c464ede95ae32))
* **android:** send swipes in order so Undo takes back the last one ([#221](https://github.com/RLinV1/HireLoop/issues/221)) ([11681c9](https://github.com/RLinV1/HireLoop/commit/11681c95a165fa43a2e65fad26df518cb9c908fa))
* **android:** use http for a bare home address and clear the web cache on sign-out ([#216](https://github.com/RLinV1/HireLoop/issues/216)) ([30f6ad7](https://github.com/RLinV1/HireLoop/commit/30f6ad7885ac03abf7825717c360feb851df8013))
* **cover-letters:** list what a local letter or note says that you never did ([#308](https://github.com/RLinV1/HireLoop/issues/308)) ([f09dfe2](https://github.com/RLinV1/HireLoop/commit/f09dfe2dcdbed7a2bfac1f91e9f611cabd9b6916))
* **desktop:** reopen the window on a screen after a monitor is unplugged ([#225](https://github.com/RLinV1/HireLoop/issues/225)) ([b34bcb9](https://github.com/RLinV1/HireLoop/commit/b34bcb9094d10e8cdf826d6e9735eea637bd1276))
* **extension:** answer only from a field's own list and keep every question ([#267](https://github.com/RLinV1/HireLoop/issues/267)) ([44ec4bb](https://github.com/RLinV1/HireLoop/commit/44ec4bb6929a76310866b3b5607624b9d731f2db))
* **extension:** fill middle name and phone country code from saved facts, marked to check ([#299](https://github.com/RLinV1/HireLoop/issues/299)) ([4a845c3](https://github.com/RLinV1/HireLoop/commit/4a845c3bd91340a4406e868001c93cb20d1a3afd))
* **extension:** fit each answer to its box and match two more link and location questions ([#281](https://github.com/RLinV1/HireLoop/issues/281)) ([4a845c3](https://github.com/RLinV1/HireLoop/commit/4a845c3bd91340a4406e868001c93cb20d1a3afd))
* **extension:** keep answers on Fill again and show the application only ([#318](https://github.com/RLinV1/HireLoop/issues/318)) ([035c7f7](https://github.com/RLinV1/HireLoop/commit/035c7f7bbb6d146599a35ff9e4c37b0b411b3aef))
* **frontend:** fix company page layouts and date imports locally ([#269](https://github.com/RLinV1/HireLoop/issues/269)) ([999a793](https://github.com/RLinV1/HireLoop/commit/999a793ea648af3f75a5ea05e599eda7dddb71a6))
* **frontend:** readable dark tooltip, web-only stored links, one connection ([#278](https://github.com/RLinV1/HireLoop/issues/278)) ([6d1e7ce](https://github.com/RLinV1/HireLoop/commit/6d1e7ce95e46b0b73618782c27044aae9717703f))
* **frontend:** scroll the Tracker board and make its cards smaller ([#273](https://github.com/RLinV1/HireLoop/issues/273)) ([019a580](https://github.com/RLinV1/HireLoop/commit/019a580182c487fa46727402f4377260d97dcab0))
* **frontend:** Up Next says when the resume lists didn't load ([#295](https://github.com/RLinV1/HireLoop/issues/295)) ([6d1e7ce](https://github.com/RLinV1/HireLoop/commit/6d1e7ce95e46b0b73618782c27044aae9717703f))
* **ios:** Auto Apply switches save one at a time ([#296](https://github.com/RLinV1/HireLoop/issues/296)) ([8dc1829](https://github.com/RLinV1/HireLoop/commit/8dc18290286320c6787c7df4f4171056a7c7e50a))
* **ios:** light look in dark mode and a tap on each swipe ([#230](https://github.com/RLinV1/HireLoop/issues/230)) ([a05bd52](https://github.com/RLinV1/HireLoop/commit/a05bd52345ef6c4c55cccf53ec6249b726de7eec))
* **ios:** Undo, empty deck, coming back, stale answers, VoiceOver and large text ([#277](https://github.com/RLinV1/HireLoop/issues/277)) ([2ea3c3e](https://github.com/RLinV1/HireLoop/commit/2ea3c3e12a86c8584c19cb4654dd4e8c10951177))
* **jobs:** read co-ops, work models, years and office codes correctly ([#319](https://github.com/RLinV1/HireLoop/issues/319)) ([1b72c49](https://github.com/RLinV1/HireLoop/commit/1b72c4978f0171572ed1f717b5e9c75c0277c3e4))
* keep a new user's answers, email and preferences ([#316](https://github.com/RLinV1/HireLoop/issues/316)) ([3742ba4](https://github.com/RLinV1/HireLoop/commit/3742ba454d02e7bfa6396126ffc780f20e727e12))
* **scraper:** close a posting once its board stops listing it ([#258](https://github.com/RLinV1/HireLoop/issues/258)) ([d1c6f03](https://github.com/RLinV1/HireLoop/commit/d1c6f03116afe7072ca3e7f4d9a404441910eaf6))
* **scraper:** close removed jobs again instead of refusing every closure ([#270](https://github.com/RLinV1/HireLoop/issues/270)) ([53e5d19](https://github.com/RLinV1/HireLoop/commit/53e5d19214d61d4c47df2e2c51f44ef9e0ede6cf))
* **scraper:** keep what a posting's page gave when its board is read again ([#253](https://github.com/RLinV1/HireLoop/issues/253)) ([f21b5f5](https://github.com/RLinV1/HireLoop/commit/f21b5f519e78db70153a025825d7d88beaba2652))
* **scraper:** read Workday boards through the two-week window ([#248](https://github.com/RLinV1/HireLoop/issues/248)) ([ceb262a](https://github.com/RLinV1/HireLoop/commit/ceb262a0037819bdf8613777ed53806cbc3c6390))
* **scraper:** show internships under the Internship filter at once ([#268](https://github.com/RLinV1/HireLoop/issues/268)) ([0cd6eb9](https://github.com/RLinV1/HireLoop/commit/0cd6eb909f0cc5f19a389d3ee74933e209e96dda))

## [0.16.0](https://github.com/RLinV1/HireLoop/compare/v0.15.0...v0.16.0) (2026-12-22)


### Features

* **android:** HireLoop app with the whole web app, job swiping and statistics ([#137](https://github.com/RLinV1/HireLoop/issues/137)) ([fb36cde](https://github.com/RLinV1/HireLoop/commit/fb36cde1149e641b055f15375b374f6018bc39e4))
* **auth:** ask for the password twice at sign-up ([#142](https://github.com/RLinV1/HireLoop/issues/142)) ([66401cf](https://github.com/RLinV1/HireLoop/commit/66401cf46161b87526a539659bf1b1047058ac83))
* **connections:** show possible connections once the applicant has applied ([#145](https://github.com/RLinV1/HireLoop/issues/145)) ([3cc9679](https://github.com/RLinV1/HireLoop/commit/3cc9679756ffd9dfdd13d9f141dec71bcc9474c0))
* **extension:** add an Autofill with HireLoop AI button to written questions ([#143](https://github.com/RLinV1/HireLoop/issues/143)) ([4e5fdb5](https://github.com/RLinV1/HireLoop/commit/4e5fdb582757a4b82ebe048acdd44294df58a607))
* **extension:** one big Fill button, Cancel and a simpler panel ([#183](https://github.com/RLinV1/HireLoop/issues/183)) ([10e0966](https://github.com/RLinV1/HireLoop/commit/10e0966c184651b807c33a5e02e40d80b2eb96a0))
* **extension:** open HireLoop on top of the page or in the side panel ([#203](https://github.com/RLinV1/HireLoop/issues/203)) ([565ef2a](https://github.com/RLinV1/HireLoop/commit/565ef2a5806503b0767727b8f62ce2fe0eaa0d41))
* **extension:** open the extension page on Settings when it is its own tab ([#195](https://github.com/RLinV1/HireLoop/issues/195)) ([a2136f7](https://github.com/RLinV1/HireLoop/commit/a2136f77ac744c9f90527b04f5ca5db671b44e5b))
* **extension:** pick the closest option and save a sign-in typed by hand ([#202](https://github.com/RLinV1/HireLoop/issues/202)) ([f3cd194](https://github.com/RLinV1/HireLoop/commit/f3cd194e9c48d2ada7e85ddf35c374651a1bae6d))
* **extension:** save answers as you type and track unfinished applications as In Progress ([#147](https://github.com/RLinV1/HireLoop/issues/147)) ([700a986](https://github.com/RLinV1/HireLoop/commit/700a9866061143cf90f7979c7d8bd1100ba4d1dd))
* **frontend:** show each job's site and close the applied popup by itself ([#201](https://github.com/RLinV1/HireLoop/issues/201)) ([f7bf2b8](https://github.com/RLinV1/HireLoop/commit/f7bf2b82fc166e71d658c71c9b870fa55d7ac3c4))
* **jobs:** open the iCIMS form of postings on a company's own careers site ([#181](https://github.com/RLinV1/HireLoop/issues/181)) ([819f00c](https://github.com/RLinV1/HireLoop/commit/819f00cb0e253cea572db8ef023f340e08b96627))
* **landing:** show one real application from start to end in the demo video ([#167](https://github.com/RLinV1/HireLoop/issues/167)) ([6223f5e](https://github.com/RLinV1/HireLoop/commit/6223f5efd1089d0dbae65482351863755c87856b))
* **resumes:** switch primary resume experiences and improve uploads ([#212](https://github.com/RLinV1/HireLoop/issues/212)) ([81268e0](https://github.com/RLinV1/HireLoop/commit/81268e0ab3569ec62fc5e83d8f80cce986257448))
* **selfhost:** make signup email confirmation opt-in ([#205](https://github.com/RLinV1/HireLoop/issues/205)) ([84a513a](https://github.com/RLinV1/HireLoop/commit/84a513af88e6e825c482154f1d4b2b82254fc601))
* show only jobs from the last two weeks ([#138](https://github.com/RLinV1/HireLoop/issues/138)) ([e41741c](https://github.com/RLinV1/HireLoop/commit/e41741cef81adf4cc11cc292317d7efb93709e57))
* **tracker:** add a board view with a column per stage ([#148](https://github.com/RLinV1/HireLoop/issues/148)) ([109dadf](https://github.com/RLinV1/HireLoop/commit/109dadfd31dc33ea13fd04bff53dab397c017086))
* **tracker:** fold Saved into In Progress ([#150](https://github.com/RLinV1/HireLoop/issues/150)) ([acdfb06](https://github.com/RLinV1/HireLoop/commit/acdfb0665ec02de7cebd9bd3f7f7ec24ae6f5aac))
* **tracker:** move a job to any stage, with no confirmation ([#190](https://github.com/RLinV1/HireLoop/issues/190)) ([98c1018](https://github.com/RLinV1/HireLoop/commit/98c1018d78e291910d0cd99bcea0ff3199ce87ce))


### Fixes

* **api:** bound upload names, removed skills and next-application ids ([#159](https://github.com/RLinV1/HireLoop/issues/159)) ([0b7d908](https://github.com/RLinV1/HireLoop/commit/0b7d908caf029966ea69cd2959132fbaa90c6b86))
* **api:** cap test emails, refuse bad uploads, answer 409 on a login race ([#157](https://github.com/RLinV1/HireLoop/issues/157)) ([c05daa1](https://github.com/RLinV1/HireLoop/commit/c05daa155c7824f6e9e69c807b7e57c4f4240bdd))
* **api:** count sign-in guesses against the brake when they start ([#160](https://github.com/RLinV1/HireLoop/issues/160)) ([c0d1c70](https://github.com/RLinV1/HireLoop/commit/c0d1c70219d659c52779e5edd31542ee0b538247))
* **api:** each student sees their own company and title on an added job ([#155](https://github.com/RLinV1/HireLoop/issues/155)) ([3938c77](https://github.com/RLinV1/HireLoop/commit/3938c771d7b9e3332fdda97ab572667178cef132))
* **api:** keep the city out of a school's name ([#152](https://github.com/RLinV1/HireLoop/issues/152)) ([4c8151c](https://github.com/RLinV1/HireLoop/commit/4c8151cd9d12c132d814137d12b5600a0589549d))
* **api:** match Ashby and Lever forms to their job ([#151](https://github.com/RLinV1/HireLoop/issues/151)) ([42eba45](https://github.com/RLinV1/HireLoop/commit/42eba453d35f5e3878c8b7c6195a6432b3c47309))
* **api:** show each student a logo for the company they typed on an added job ([#161](https://github.com/RLinV1/HireLoop/issues/161)) ([e9bd850](https://github.com/RLinV1/HireLoop/commit/e9bd850f37b7da091caff440f33f0a97bcce979f))
* **backend:** read the whole major in a double-spaced resume ([#200](https://github.com/RLinV1/HireLoop/issues/200)) ([4bbdf9c](https://github.com/RLinV1/HireLoop/commit/4bbdf9c044740227b5ced0ebbeb11d92ef7ca035))
* **backend:** upgrade pypdf to 7.4.1 for CVE-2026-150312 ([#222](https://github.com/RLinV1/HireLoop/issues/222)) ([9a3721d](https://github.com/RLinV1/HireLoop/commit/9a3721ddcdd1096ddadd61d08b6e319f99a1d614))
* **connector:** drop clients that signed no one in when the client list is full ([#162](https://github.com/RLinV1/HireLoop/issues/162)) ([5b62485](https://github.com/RLinV1/HireLoop/commit/5b62485536f4646400cb64bc765d7af29d4c3822))
* **connector:** keep one personal token when two are made at once ([#166](https://github.com/RLinV1/HireLoop/issues/166)) ([afc0809](https://github.com/RLinV1/HireLoop/commit/afc080904f9db458049f450767e18f3167e3a944))
* **connector:** let ChatGPT sign in and keep the MCP token out of argv ([#146](https://github.com/RLinV1/HireLoop/issues/146)) ([37e934d](https://github.com/RLinV1/HireLoop/commit/37e934dfa3178970d24ab7ac40a16a3c6e819d6f))
* **connector:** limit connector setups and sign-in starts per address ([#163](https://github.com/RLinV1/HireLoop/issues/163)) ([9c46a89](https://github.com/RLinV1/HireLoop/commit/9c46a89fe26e00ff564efdc252edbcf2e12746da))
* **extension:** a failed Submit is no longer tracked as Applied ([#154](https://github.com/RLinV1/HireLoop/issues/154)) ([0b34538](https://github.com/RLinV1/HireLoop/commit/0b34538df1a27d0c84447edd10036e640f165b25))
* **extension:** add every saved skill on Workday and name the ones not added ([#191](https://github.com/RLinV1/HireLoop/issues/191)) ([a8b64e1](https://github.com/RLinV1/HireLoop/commit/a8b64e15baae78f11d6d63838a21fa45f3fc4c97))
* **extension:** add every saved Workday entry and never copy one into another panel ([#188](https://github.com/RLinV1/HireLoop/issues/188)) ([727e078](https://github.com/RLinV1/HireLoop/commit/727e0784bda8e584c923e473498210cf052bfce7))
* **extension:** attach the resume only to an upload that asks for one ([#192](https://github.com/RLinV1/HireLoop/issues/192)) ([e3a8966](https://github.com/RLinV1/HireLoop/commit/e3a8966af925d742bdd4e19da11ee0a4ac57f974))
* **extension:** call an application ready only when its form is open ([#180](https://github.com/RLinV1/HireLoop/issues/180)) ([11c6778](https://github.com/RLinV1/HireLoop/commit/11c677880ffc2c38bf7895e64f77509d34d4353c))
* **extension:** credit a queue tab only with its own job posting ([#168](https://github.com/RLinV1/HireLoop/issues/168)) ([49547c3](https://github.com/RLinV1/HireLoop/commit/49547c3e44283c3bca5ed7f8492097c24b7b8a8b))
* **extension:** fill embedded forms that load late ([#173](https://github.com/RLinV1/HireLoop/issues/173)) ([a0a1db5](https://github.com/RLinV1/HireLoop/commit/a0a1db55b66e215f112704b07a7eaf877d958edf))
* **extension:** fill the steps of a real Workday application ([#182](https://github.com/RLinV1/HireLoop/issues/182)) ([97b7628](https://github.com/RLinV1/HireLoop/commit/97b7628c5240fa49309f0be55cea9eb067134d18))
* **extension:** give Workday's signing date today's date ([#194](https://github.com/RLinV1/HireLoop/issues/194)) ([7965526](https://github.com/RLinV1/HireLoop/commit/7965526e561805e3d46b5dfe27a4786d176feeb8))
* **extension:** keep Auto Apply queue tabs to their job's form ([#156](https://github.com/RLinV1/HireLoop/issues/156)) ([ee1359b](https://github.com/RLinV1/HireLoop/commit/ee1359bbb4de4b989ddb6568baddc40874022b22))
* **extension:** keep state and school answers to their own questions ([#177](https://github.com/RLinV1/HireLoop/issues/177)) ([52b80af](https://github.com/RLinV1/HireLoop/commit/52b80af6e10121c3ed002b5fb189054881df4379))
* **extension:** mark closed postings and unsent results truthfully ([#171](https://github.com/RLinV1/HireLoop/issues/171)) ([9584f11](https://github.com/RLinV1/HireLoop/commit/9584f11e6b3da0c0062c616d5585009c789b73b0))
* **extension:** mark more closed postings and answer future work authorization truthfully ([#178](https://github.com/RLinV1/HireLoop/issues/178)) ([c73a36a](https://github.com/RLinV1/HireLoop/commit/c73a36af24b653be4fa8bc9650c5b1a91a5c67e4))
* **extension:** never give the applicant's details for a reference or a second job ([#179](https://github.com/RLinV1/HireLoop/issues/179)) ([57e78dd](https://github.com/RLinV1/HireLoop/commit/57e78dda52dbe26fc1711d98bf4189ecdad4a1c0))
* **extension:** never keep a profile that arrives after sign-out ([#169](https://github.com/RLinV1/HireLoop/issues/169)) ([ea9a073](https://github.com/RLinV1/HireLoop/commit/ea9a073060bf169b0be62431965d6435aeb7feb4))
* **extension:** open queued jobs on the page that holds the form ([#170](https://github.com/RLinV1/HireLoop/issues/170)) ([18d33fc](https://github.com/RLinV1/HireLoop/commit/18d33fc7750e325dfc659a0a457777ec134c5de2))
* **extension:** open the panel's own tab where Chrome blocks drawing on the page ([#204](https://github.com/RLinV1/HireLoop/issues/204)) ([a9992a0](https://github.com/RLinV1/HireLoop/commit/a9992a02a30b3429574494fd0a6860b5c8cdf270))
* **extension:** open Workday jobs on their application ([#176](https://github.com/RLinV1/HireLoop/issues/176)) ([8e1a66f](https://github.com/RLinV1/HireLoop/commit/8e1a66f292902a44faf43bd9b3e1467bb12ea866))
* **extension:** pick Computer and Information Science for a Computer Science major on Workday ([#185](https://github.com/RLinV1/HireLoop/issues/185)) ([ee42e75](https://github.com/RLinV1/HireLoop/commit/ee42e758b54616523f9248bb8b24d32241480881))
* **extension:** read Ashby's required and Yes/No questions and Lever's job title ([#140](https://github.com/RLinV1/HireLoop/issues/140)) ([f12da2c](https://github.com/RLinV1/HireLoop/commit/f12da2c9f9a202e572b47039d1fe0eb7bae39786))
* **extension:** read drawn lists and named checkbox groups ([#172](https://github.com/RLinV1/HireLoop/issues/172)) ([c11a190](https://github.com/RLinV1/HireLoop/commit/c11a190c7b09a14a6c79a84ba15012d6d26a5388))
* **extension:** stop answering questions that only look alike ([#174](https://github.com/RLinV1/HireLoop/issues/174)) ([d8dee70](https://github.com/RLinV1/HireLoop/commit/d8dee7041438300842dc069ce5b00827c4cc9136))
* **extension:** validate registration saves and replace stale queue tabs ([#206](https://github.com/RLinV1/HireLoop/issues/206)) ([8502c84](https://github.com/RLinV1/HireLoop/commit/8502c847e787058af03d78809e033aaace1c8a75))
* **frontend:** check links out and API path segments ([#158](https://github.com/RLinV1/HireLoop/issues/158)) ([8af57c4](https://github.com/RLinV1/HireLoop/commit/8af57c43e96c30373c7f320475ce0fa4902af2ec))
* **frontend:** don't call a tracked job closed when HireLoop has no description ([#189](https://github.com/RLinV1/HireLoop/issues/189)) ([22c641c](https://github.com/RLinV1/HireLoop/commit/22c641cbbf5fe0aaf9bec8dca7c6b00fa0f9b30e))
* **frontend:** hide the Company tab when HireLoop has nothing on the company ([#186](https://github.com/RLinV1/HireLoop/issues/186)) ([e33d56c](https://github.com/RLinV1/HireLoop/commit/e33d56cf0530c2b004ae94a1453e4b13432126c8))
* **frontend:** make npm test find the tests on Windows ([#149](https://github.com/RLinV1/HireLoop/issues/149)) ([04e3783](https://github.com/RLinV1/HireLoop/commit/04e37836fd630ac013662c2cba8d92499e3f2a27))
* **frontend:** raise es-toolkit to 1.54.0 for GHSA-mc5p-3gj7-h877 ([#227](https://github.com/RLinV1/HireLoop/issues/227)) ([cce7e68](https://github.com/RLinV1/HireLoop/commit/cce7e680b603d312d734d1ee57a43af244fa64d5))
* **frontend:** show a sign-in button only when its provider is set up ([#187](https://github.com/RLinV1/HireLoop/issues/187)) ([8e6b4d5](https://github.com/RLinV1/HireLoop/commit/8e6b4d5c2f56a158746c798335601f928e860d02))
* **landing:** join the return arrow's line to its head ([#139](https://github.com/RLinV1/HireLoop/issues/139)) ([0920724](https://github.com/RLinV1/HireLoop/commit/09207243f0ce35b0691018a37fe571797ad0f6da))
* **logos:** find a company's icon on its www site ([#184](https://github.com/RLinV1/HireLoop/issues/184)) ([5288e65](https://github.com/RLinV1/HireLoop/commit/5288e65681cd8259c74590921568d00566e42b9a))
* **scraper:** keep a slow careers site from stopping the whole scrape ([#198](https://github.com/RLinV1/HireLoop/issues/198)) ([811eaa2](https://github.com/RLinV1/HireLoop/commit/811eaa2bd24727bb797734105e177d6a1f9dd796))
* skip blocked jobs in the queue, refuse third-party frames, hold the practice step ([#136](https://github.com/RLinV1/HireLoop/issues/136)) ([7cd476b](https://github.com/RLinV1/HireLoop/commit/7cd476b9e6a18f749c6217ec4816327a71b225f7))

## [0.15.0](https://github.com/RLinV1/HireLoop/compare/v0.14.0...v0.15.0) (2026-12-15)


### Features

* **brand:** Orbit logo, icons and colour tokens ([ba14bfb](https://github.com/RLinV1/HireLoop/commit/ba14bfb43098371245355936961c7b0862985eb3))
* **deploy:** AWS and Google Cloud deploy boilerplate with Terraform, CI and deploys ([#94](https://github.com/RLinV1/HireLoop/issues/94)) ([69495b8](https://github.com/RLinV1/HireLoop/commit/69495b8b9b3e5ae04303499b95c8ca0d805ae833))
* **extension:** draft written answers on their own when an AI model is running ([#106](https://github.com/RLinV1/HireLoop/issues/106)) ([befea65](https://github.com/RLinV1/HireLoop/commit/befea658a451f3c198c47626d0a31e26ed048e8e))
* **extension:** give the popup the Orbit indigo ([#130](https://github.com/RLinV1/HireLoop/issues/130)) ([46cc6ff](https://github.com/RLinV1/HireLoop/commit/46cc6ff6f3019d3553a140d023fa1e4726e0752c))
* **extension:** have the AI answer short and number questions with no saved answer ([c7429da](https://github.com/RLinV1/HireLoop/commit/c7429da7708f3a7d20e7504da3c87a2c45b16eaa))
* **extension:** pick the resume a job gets before the fill, and have the AI answer from it ([364b3f2](https://github.com/RLinV1/HireLoop/commit/364b3f2672b34ddbdc5622724dfcf62053bf41aa))
* **extension:** restyle the popup and panel in the new colours ([8b3bdcf](https://github.com/RLinV1/HireLoop/commit/8b3bdcfafca32054911e5a5be30229907a055959))
* **extension:** run Auto Apply's queue and notices from HireLoop's extension ([7880788](https://github.com/RLinV1/HireLoop/commit/788078832d3bda2ccfd8ed9446edb59140e06b8b))
* **extension:** today's date in date boxes, the AI answers switch in the page's panel, and close a list left open before a search ([790a4f1](https://github.com/RLinV1/HireLoop/commit/790a4f10f1f7ad4e28741288f882d2aceacb4e28))
* **jobs:** cut the oldest postings when the snapshot passes a size limit ([#96](https://github.com/RLinV1/HireLoop/issues/96)) ([d2b898b](https://github.com/RLinV1/HireLoop/commit/d2b898be7776292c2e7b3eff8883b23461044914))
* **jobs:** find possible connections with a live web search model ([0d3629b](https://github.com/RLinV1/HireLoop/commit/0d3629b1f21bfac883292d1a4cf1c4810b4e4781))
* **jobs:** suggest possible connections for each job ([abd22ed](https://github.com/RLinV1/HireLoop/commit/abd22ed05a32c9cbb3a569fb6c7efb99f65ca1a5))
* **landing:** loop each section's figure as you scroll to it ([#129](https://github.com/RLinV1/HireLoop/issues/129)) ([fca4798](https://github.com/RLinV1/HireLoop/commit/fca47987a52f046b9ffe9323b563268872639e73))
* **landing:** rebuild the home page around The Loop ([4a4ef8e](https://github.com/RLinV1/HireLoop/commit/4a4ef8e7b560faa5b2f4d52887278fd307931d3f))
* live site uses MCP only, with the user's own API key as an opt-in ([7ba7706](https://github.com/RLinV1/HireLoop/commit/7ba7706941db3cc2923e78e4993fde5d08ec5c33))
* **ui:** HireLoop line icons for the rail ([024079b](https://github.com/RLinV1/HireLoop/commit/024079b0d9d932ca8ac047175469c43f2495dfd2))
* **ui:** score rings on job cards and a Why it fits panel ([#120](https://github.com/RLinV1/HireLoop/issues/120)) ([ebe52da](https://github.com/RLinV1/HireLoop/commit/ebe52da43e33630f482d34e9584238078ca7862d))


### Fixes

* **ai:** give the stack's Ollama room to read resumes, and write full-length cover letters ([#102](https://github.com/RLinV1/HireLoop/issues/102)) ([71c71a8](https://github.com/RLinV1/HireLoop/commit/71c71a8e15cc9ce98ca70cee84e382b6744fae5a))
* **backend:** escape the job-alert email and tighten the ATS phone check ([#103](https://github.com/RLinV1/HireLoop/issues/103)) ([f8ba85c](https://github.com/RLinV1/HireLoop/commit/f8ba85ccf1fb03f8ddb43c7d603d0b12fa0cb1cd))
* **backend:** read resume choices back in a fixed order ([#128](https://github.com/RLinV1/HireLoop/issues/128)) ([b4f7b69](https://github.com/RLinV1/HireLoop/commit/b4f7b6924a4461efd4761d820182f95eaa6fbde3))
* **deps:** patch pillow, pypdf and other known advisories ([#99](https://github.com/RLinV1/HireLoop/issues/99)) ([75374b4](https://github.com/RLinV1/HireLoop/commit/75374b4ae2d8832dbf44b066e340d2d04a782d23))
* **extension:** fill a queue tab whose page loaded before the queue saved it ([d240f29](https://github.com/RLinV1/HireLoop/commit/d240f297a49c36d5e4f252f336d3a1ffc31e0c50))
* **extension:** fill the common questions live postings ask ([f2cdd73](https://github.com/RLinV1/HireLoop/commit/f2cdd738a33a50ee357e42e955dfad8ccde726bc))
* **extension:** keep storage from page scripts and clear permissions on forget ([8253385](https://github.com/RLinV1/HireLoop/commit/82533850009540c5f290649628a204a55714a625))
* **extension:** keep the popup's original colours ([dd21a3f](https://github.com/RLinV1/HireLoop/commit/dd21a3fe41ae74e062c162fddc809c0b53d4dcd1))
* **extension:** keep the words in boxes a page empties as it starts, and pick from Lever's location search ([0e89690](https://github.com/RLinV1/HireLoop/commit/0e89690c819459acfbea0fdd56d5329d548e73d8))
* **extension:** leave how to pronounce a name to the applicant ([a2f313e](https://github.com/RLinV1/HireLoop/commit/a2f313e9c14c337580051f586f0acd6d1784178b))
* **extension:** leave name pronunciation, a high school year and a disability form's signature alone ([91359af](https://github.com/RLinV1/HireLoop/commit/91359affee72a90050afe77a5280fe66d80826d5))
* **extension:** pick the city, not the university named after it, from a place list ([5dc15c7](https://github.com/RLinV1/HireLoop/commit/5dc15c73b0d7a80fdc76fa3fe369988f909fffad))
* **extension:** read a list's own options, not one another field left open ([853d181](https://github.com/RLinV1/HireLoop/commit/853d181347f5b454617e90d669aa638776df0c0a))
* **extension:** say why a resume couldn't be attached ([d81a5dd](https://github.com/RLinV1/HireLoop/commit/d81a5dd281cc6f9abcc02fccf59a2a9156aed8df))
* **extension:** wait for a fresh page's own script before filling it ([8d9065a](https://github.com/RLinV1/HireLoop/commit/8d9065aa8ad6c961452e3c7bada358f8e1a274e8))
* **extension:** watch the applicant's Submit while a fresh page settles ([7f20390](https://github.com/RLinV1/HireLoop/commit/7f20390a66ff199b49e846e0cefbdc86d1dc78e6))
* **frontend:** handle an unreachable API at sign-in and clear the Jobs session on sign-out ([#101](https://github.com/RLinV1/HireLoop/issues/101)) ([02de001](https://github.com/RLinV1/HireLoop/commit/02de001374c5c559fd43a7e4aa3110bb027c927c))
* **frontend:** upgrade Next.js to 16.5.1 for critical security advisories ([#98](https://github.com/RLinV1/HireLoop/issues/98)) ([932e51d](https://github.com/RLinV1/HireLoop/commit/932e51d34c2580f0692715351a88cc1b051f962c))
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
