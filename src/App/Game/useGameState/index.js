import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { hasLevel } from "../Level";
import { readCoinWallet, saveCoinWallet } from "./coinWallet";
import createRoundState from "./createRoundState";
import gameReducer from "./gameReducer";

const normalMoveIntervalMs = 540;
const fastMoveIntervalMs = 180;
const speedBoostMultiplier = 3;
const savedGameProgressStorageKey = "sushi-conveyor.saved-game-progress";

export function readSavedProgress() {
  try {
    const savedProgress = window.localStorage.getItem(
      savedGameProgressStorageKey,
    );

    if (!savedProgress) {
      return { round: 1, coins: readCoinWallet(), score: 0 };
    }

    const parsed = JSON.parse(savedProgress);
    const round = Number(parsed.round);
    const coins = Number(parsed.coins);
    const score = Number(parsed.score);

    return {
      round: Number.isSafeInteger(round) && round >= 1 ? round : 1,
      coins: Number.isFinite(coins) && coins >= 0 ? coins : readCoinWallet(),
      score: Number.isFinite(score) && score >= 0 ? score : 0,
    };
  } catch {
    return { round: 1, coins: readCoinWallet(), score: 0 };
  }
}

function saveProgress(round, coins, score) {
  try {
    window.localStorage.setItem(
      savedGameProgressStorageKey,
      JSON.stringify({ round, coins, score }),
    );
  } catch {
    // The current round can continue without local storage.
  }
}

function createSavedGameState(initialProgress) {
  const { round, coins, score } = initialProgress ?? readSavedProgress();
  return createRoundState(hasLevel(round) ? round : 1, coins, score);
}

export default function useGameState(
  paused = false,
  watchRoundAd,
  initialProgress,
) {
  const [state, dispatch] = useReducer(
    gameReducer,
    initialProgress,
    createSavedGameState,
  );
  const [roundAdPending, setRoundAdPending] = useState(false);
  const [speedBoostSeconds, setSpeedBoostSeconds] = useState(0);
  const pauseStartedAt = useRef(null);
  const totalPausedMs = useRef(0);
  const transitionAd = useRef(null);

  const {
    round,
    coins,
    score,
    orders,
    waitingOrders,
    totalCustomers,
    feeders,
    speedBoostUntil = 0,
  } = state;

  const gameOver = Boolean(state.gameOver);
  const clockPaused = paused || gameOver || roundAdPending;
  const activeCustomers = orders.filter(({ quantity }) => quantity > 0).length;
  const servedCustomers =
    totalCustomers - activeCustomers - waitingOrders.length;
  const roundComplete =
    servedCustomers === totalCustomers &&
    orders.every(({ departing }) => !departing);

  const baseIntervalMs = feeders.every((queue) => queue.length === 0)
    ? fastMoveIntervalMs
    : normalMoveIntervalMs;
  const moveIntervalMs = speedBoostUntil
    ? Math.round(baseIntervalMs / speedBoostMultiplier)
    : baseIntervalMs;

  useLayoutEffect(() => {
    if (clockPaused) {
      pauseStartedAt.current ??= performance.now();
    } else if (pauseStartedAt.current !== null) {
      totalPausedMs.current += performance.now() - pauseStartedAt.current;
      pauseStartedAt.current = null;
    }
  }, [clockPaused]);

  const readGameTime = useCallback(() => {
    const now = pauseStartedAt.current ?? performance.now();
    return now - totalPausedMs.current;
  }, []);

  useLayoutEffect(() => {
    if (!speedBoostUntil) {
      setSpeedBoostSeconds(0);
      return;
    }

    let timerId;

    function updateCountdown() {
      const now = readGameTime();
      const remainingMs = Math.max(0, speedBoostUntil - now);
      const seconds = Math.ceil(remainingMs / 1000);
      setSpeedBoostSeconds(seconds);

      if (clockPaused) return;

      if (remainingMs === 0) {
        dispatch({ type: "endSpeedBoost", now });
        return;
      }

      timerId = window.setTimeout(
        updateCountdown,
        remainingMs - (seconds - 1) * 1000,
      );
    }

    updateCountdown();

    return () => window.clearTimeout(timerId);
  }, [clockPaused, readGameTime, speedBoostUntil]);

  useEffect(() => {
    if (!initialProgress) saveCoinWallet(coins);
  }, [coins, initialProgress]);

  useEffect(() => {
    if (!initialProgress) saveProgress(round, coins, score);
  }, [coins, initialProgress, round, score]);

  useEffect(() => {
    if (clockPaused || roundComplete) return;

    const timerId = window.setInterval(() => {
      dispatch({
        type: "move",
        elapsedMs: moveIntervalMs,
        now: readGameTime(),
      });
    }, moveIntervalMs);

    return () => window.clearInterval(timerId);
  }, [clockPaused, moveIntervalMs, readGameTime, roundComplete, round]);

  useEffect(() => {
    const nextRound = round + 1;

    if (paused || gameOver || !roundComplete || !hasLevel(nextRound)) return;

    function startNextRound() {
      dispatch({
        type: "nextRound",
        initialState: createRoundState(nextRound),
      });
    }

    if (round % 3 !== 0 || !watchRoundAd) {
      startNextRound();
      return;
    }

    if (transitionAd.current?.round !== round) {
      transitionAd.current = {
        round,
        result: Promise.resolve().then(watchRoundAd),
      };
    }

    let cancelled = false;
    setRoundAdPending(true);

    transitionAd.current.result
      .catch((error) => console.warn("Round ad unavailable:", error))
      .then(() => {
        if (!cancelled) {
          startNextRound();
          setRoundAdPending(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [gameOver, paused, round, roundComplete, watchRoundAd]);

  const finishDelivery = useCallback(
    (deliveryId) => {
      dispatch({
        type: "deliveryArrived",
        deliveryId,
        now: readGameTime(),
      });
    },
    [readGameTime],
  );

  function loadFromFeeder(feederIndex) {
    if (!clockPaused && !roundComplete) {
      dispatch({ type: "load", feederIndex });
    }
  }

  function activateSpeedBoost() {
    if (!clockPaused && !roundComplete) {
      dispatch({ type: "startSpeedBoost", now: readGameTime() });
    }
  }

  function useHammerOnSlot(slotIndex) {
    dispatch({ type: "useHammer", slotIndex });
  }

  function continueWithCoins() {
    dispatch({ type: "recoverWithCoins" });
  }

  function continueAfterReward() {
    dispatch({ type: "recoverAfterReward" });
  }

  function rewardCoins(amount) {
    dispatch({ type: "grantRewardCoins", amount });
  }

  function restartRound() {
    transitionAd.current = null;
    setRoundAdPending(false);
    dispatch({ type: "restart", initialState: createRoundState(1) });
  }

  return {
    ...state,
    gameOver,
    servedCustomers,
    moveIntervalMs,
    roundAdPending,
    speedBoostSeconds,
    activateSpeedBoost,
    finishDelivery,
    loadFromFeeder,
    useHammerOnSlot,
    continueWithCoins,
    continueAfterReward,
    rewardCoins,
    restartRound,
  };
}
