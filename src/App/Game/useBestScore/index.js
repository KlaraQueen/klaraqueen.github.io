import { useEffect, useState } from "react";

const storageKey = "sushi-conveyor.best-score";

export function readBestScore() {
  try {
    const score = Number(window.localStorage.getItem(storageKey));

    return Number.isSafeInteger(score) && score >= 0 ? score : 0;
  } catch {
    return 0;
  }
}

export default function useBestScore(score, cloudBestScore) {
  const useLocalStorage = cloudBestScore === undefined;
  const [savedBest, setSavedBest] = useState(
    () => cloudBestScore ?? readBestScore(),
  );
  const bestScore = Math.max(savedBest, score);

  useEffect(() => {
    if (bestScore <= savedBest) return;

    setSavedBest(bestScore);

    if (useLocalStorage) {
      try {
        window.localStorage.setItem(storageKey, String(bestScore));
      } catch {
        // Rekord pozostaje dostępny w bieżącej sesji.
      }
    }
  }, [bestScore, savedBest, useLocalStorage]);

  return bestScore;
}
