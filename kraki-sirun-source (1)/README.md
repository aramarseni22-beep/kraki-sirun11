# ԿՐԱԿՈՑԻ ՍԻՐՈՒՆ

3Դ օնլայն շուտեր (Three.js + Node WebSocket). Սերվերը authoritative է, կլիենտը՝ client-side prediction + reconciliation։

## Գործարկում
```bash
npm install
npm start            # http://localhost:3000
npm test             # smoke թեստ (սերվերը պետք է աշխատի)
```

## Կառուցվածք
| Թղթապանակ | Բովանդակություն |
|---|---|
| `shared/` | config (զենք, կարողություն, խանութ), map, physics, geometry — **նույն կոդը սերվերում և կլիենտում** |
| `server/` | `index.js` (HTTP+WS), `game.js` (կանոններ), `bots.js`, `commands.js`, `player.js` |
| `client/js/` | `game.js` (ցիկլ), `world.js`, `avatar.js`, `weaponView.js`, `effects.js`, `hud.js`, `shop.js`, `input.js`, `net.js`, `audio.js`, `platform.js`, `config.js` |

## Գրաֆիկա, FPS, լեզուներ
- Veck.io/Pixel Gun ոճ՝ բլոկային բազմահարկ քարտեզ աստիճաններով, մանրամասն բլոկային զենքեր և հերոսներ, ցերեկային երկինք ամպերով, ստվերներ, bloom
- Գրաֆիկայի որակ՝ **Ավտո / Ցածր / Միջին / Բարձր** (`client/js/settings.js`)։ «Ավտո»-ն ձգտում է 120 FPS-ի և ինքն է իջեցնում որակը, եթե FPS-ը ցածր է։ FPS-ը երևում է վերևի աջ անկյունում։
- **20 լեզու** (`client/js/i18n.js`)՝ hy, en, ru, es, pt, fr, de, it, tr, pl, uk, nl, ar, hi, zh, ja, ko, id, vi, th։ Լեզուն ընտրվում է ավտոմատ (CrazyGames / բրաուզեր), կարելի է փոխել մենյուում։ Սերվերը ուղարկում է բանալիներ, կլիենտը՝ թարգմանում։

## Ձայներ և լիցենզիաներ
- Ձայները **CC0** են (Kenney, github.com/KenneyNL), `client/sounds/`; մանրամասները՝ `CREDITS.md`։ Տեքստուրաներն ու մոդելները գեներացվում են կոդով (`client/js/textures.js`, `models.js`), արտաքին նկարներ չկան։
- Գրադարաններ՝ three.js (MIT), ws (MIT), esbuild (MIT)։

## Ռաունդներ, քարտեզներ, բոտեր
- **Ռաունդներ.** 8 վրկ պատրաստություն → մինչև 150 վրկ խաղ (կամ առաջինը 15 սպանության) → ամփոփում + մրցանակ դրամով → **նոր քարտեզ** (10 քարտեզը հերթով)։ Թարմացումները (խանութից) զրոյանում են ռաունդի սկզբում։
- **10 քարտեզ.** Arena, Fortress, Neon City, Canyon, Frost Base, Pyramid, Warehouse, Colosseum, Sky Bridges, Candy Maze. յուրաքանչյուրն ունի իր թեման (երկինք, լույս, մշուշ)։ Կոդը՝ `shared/map.js`։
- **Բոտեր.** BFS ճանապարհ գտնում են, ունեն հմտության մակարդակ, օգտագործում են վահան/բուժում/սուրք/ռումբ/ult, գնումներ են անում։ `/bots <0-8>`, `/difficulty easy|normal|hard`։ Սիմուլյացիա՝ `node server/sim.js`։
- **8 զենք** (մանրամասն մոդելներով) և **18 ապրանք** խանութում՝ զենքեր, սարքավորում, թարմացումներ (վնաս, լիցքավորում, կարողությունների արագություն, +ՈՒԿ)։

## Մեխանիկա
- **G** — ռումբ (սկզբում 2, խանութում՝ +2), պայթում է 2.2 վրկ հետո, պատը պաշտպանում է, սեփական վնասը կիսով չափ
- WASD, ցատկ, մկնիկ; 4 զենք (ատրճանակ, ավտոմատ, որսորդական, դիպուկահար), headshot ×2
- Կարողություններ՝ **Shift** Սուրք, **E** Բուժում, **F** Վահան, **Q** Կրակե անձրև (ult, լիցքավորվում է վնասով/սպանությամբ)
- Տնտեսություն՝ դրամ վնասի/սպանության համար → **B** խանութ (զենք, զրահ, medkit, ult)
- Չատի հրամաններ՝ `/help /name /stats /suicide /shop /buy <id> /players /bots <0-8>`
- Բոտեր լրացնում են սերվերը, երբ խաղացողները քիչ են

## CrazyGames
CrazyGames-ը հյուրընկալում է միայն ստատիկ ֆայլեր, ուստի **WebSocket սերվերը պետք է առանձին տեղակայես** (VPS/Fly.io/Render, `wss://`):
```bash
npm run build -- --server wss://քո-սերվերը.com/ws
```
`dist/`-ի պարունակությունը (index.html + game.js + style.css) zip արա և վերբեռնիր CrazyGames Developer Portal-ում։
`platform.js`-ը արդեն կանչում է CrazyGames SDK-ն՝ loading, gameplayStart/Stop, midgame գովազդ (մահից հետո)։
