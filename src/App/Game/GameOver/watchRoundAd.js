import { Capacitor } from "@capacitor/core";
import { AdMob, InterstitialAdPluginEvents } from "@capacitor-community/admob";

const adId = process.env.REACT_APP_ADMOB_INTERSTITIAL_AD_ID?.trim();
const loadTimeoutMs = 2500;

async function prepareAd() {
  await AdMob.initialize();
  await AdMob.prepareInterstitial({ adId });
  return true;
}

export default async function watchRoundAd() {
  if (!adId || Capacitor.getPlatform() !== "android") {
    return;
  }

  let timeoutId;
  const listeners = [];

  try {
    const prepared = await Promise.race([
      prepareAd(),
      new Promise((resolve) => {
        timeoutId = window.setTimeout(() => resolve(false), loadTimeoutMs);
      }),
    ]);

    if (!prepared) {
      return;
    }

    let finishAd;
    const dismissed = new Promise((resolve) => {
      finishAd = resolve;
    });

    listeners.push(
      await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, finishAd),
    );
    listeners.push(
      await AdMob.addListener(
        InterstitialAdPluginEvents.FailedToShow,
        finishAd,
      ),
    );

    await Promise.race([
      AdMob.showInterstitial().then(() => dismissed),
      dismissed,
    ]);
  } finally {
    window.clearTimeout(timeoutId);
    await Promise.allSettled(listeners.map((listener) => listener.remove()));
  }
}
