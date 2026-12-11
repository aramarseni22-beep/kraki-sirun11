// Պլատֆորմի ադապտեր (CrazyGames SDK). SDK-ի բացակայության դեպքում ամեն ինչ no-op է։
// CrazyGames-ի index.html-ում ավելացրու՝ <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>
const sdk = () => window.CrazyGames?.SDK;

export const Platform = {
  async init() { try { await sdk()?.init(); } catch (e) { console.warn('CG SDK init', e); } },
  loadingStart() { try { sdk()?.game.loadingStart(); } catch {} },
  loadingStop() { try { sdk()?.game.loadingStop(); } catch {} },
  gameplayStart() { try { sdk()?.game.gameplayStart(); } catch {} },
  gameplayStop() { try { sdk()?.game.gameplayStop(); } catch {} },
  happytime() { try { sdk()?.game.happytime(); } catch {} },
  // Գովազդ՝ մահից հետո (midgame); callback-ը կանչվում է ավարտից հետո
  midgameAd(done) {
    const s = sdk();
    if (!s?.ad) return done?.();
    try { s.ad.requestAd('midgame', { adStarted: () => {}, adFinished: () => done?.(), adError: () => done?.() }); } catch { done?.(); }
  },
};
