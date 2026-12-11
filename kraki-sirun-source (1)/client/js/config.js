// Կլիենտի կարգավորում: ո՞ր սերվերին միանալ
// CrazyGames-ում խաղը ստատիկ է, ուստի WebSocket սերվերը պետք է տեղակայել առանձին (wss://...)
// Փոխիր SERVER_URL-ը կամ ավելացրու ?server=wss://քո-սերվերը URL-ում։
const param = new URLSearchParams(location.search).get('server');
export const SERVER_URL = param || window.KS_SERVER_URL ||
  `${location.protocol === 'https:' ? 'wss://' : 'ws://'}${location.host}/ws`;
