import {
  createElement,
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Capacitor } from "@capacitor/core";
import CloudSave from "./CloudSave";
import Customer from "./Customer";
import CustomerProgress from "./Customer/Progress";
import Feeder from "./Feeder";
import GameHud from "./GameHud";
import GameOver from "./GameOver";
import watchAndroidRewardAd from "./GameOver/watchAndroidRewardAd";
import watchRoundAd from "./GameOver/watchRoundAd";
import { FeederCounter, GameLayout } from "./Layout/styled";
import MainBelt from "./MainBelt";
import MoreGames from "./MoreGames";
import PlateDelivery from "./PlateDelivery";
import Tutorial from "./Tutorial";
import useTutorial from "./Tutorial/useTutorial";
import {
  CustomerBoard,
  PauseDialog,
  PauseMenuButton,
  PauseMenuTitle,
} from "./styled";
import useBestScore from "./useBestScore";
import useGameAnimationPause from "./useGameAnimationPause";
import useGameState from "./useGameState";
import { hammerCost } from "./useGameState/gameReducer";

const testAdsEnabled = process.env.NODE_ENV === "development";
const bonusCoins = 100;
const leaderboardKey = "sushi-conveyor.local-leaderboard";

function readLeaderboard() {
  try {
    const scores = JSON.parse(window.localStorage.getItem(leaderboardKey));

    return Array.isArray(scores)
      ? scores
          .filter((score) => Number.isSafeInteger(score) && score > 0)
          .sort((first, second) => second - first)
          .slice(0, 5)
      : [];
  } catch {
    return [];
  }
}

function menuButton(label, onClick) {
  return createElement(
    PauseMenuButton,
    { key: label, type: "button", onClick },
    label,
  );
}

function Game({ initialProgress, renderCloudSave }) {
  const gameRef = useRef(null);
  const pauseDialogRef = useRef(null);
  const rewardAdInProgress = useRef(false);
  const rewardMessageTimer = useRef(null);

  const [hammerRound, setHammerRound] = useState(null);
  const [menuPage, setMenuPage] = useState(null);
  const [rewardAdBusy, setRewardAdBusy] = useState(false);
  const [rewardAdMessage, setRewardAdMessage] = useState("");
  const [leaderboard, setLeaderboard] = useState(() =>
    initialProgress ? [] : readLeaderboard(),
  );

  const menuOpen = menuPage !== null;
  const paused = hammerRound !== null || menuOpen || rewardAdBusy;

  const {
    round,
    coins,
    score,
    belt,
    beltStep,
    loadingQueue = [],
    moveIntervalMs,
    orders,
    feeders,
    deliveries = [],
    servedCustomers,
    totalCustomers,
    gameOver,
    roundAdPending,
    speedBoostSeconds,
    activateSpeedBoost,
    finishDelivery,
    loadFromFeeder,
    useHammerOnSlot: applyHammerToSlot,
    continueWithCoins,
    continueAfterReward,
    rewardCoins,
    restartRound,
  } = useGameState(paused, watchRoundAd, initialProgress);

  const animationsPaused = paused || roundAdPending;
  useGameAnimationPause(gameRef, animationsPaused);

  useLayoutEffect(() => {
    const dialog = pauseDialogRef.current;

    if (menuOpen && !dialog.open) {
      dialog.showModal();
    } else if (!menuOpen && dialog.open) {
      dialog.close();
    }
  }, [menuOpen]);

  useEffect(() => {
    return () => window.clearTimeout(rewardMessageTimer.current);
  }, []);

  const bestScore = useBestScore(score, initialProgress?.bestScore);
  const hintedFeederIndex = useTutorial({ belt, deliveries, feeders, orders });
  const hammerActive =
    !gameOver && hammerRound === round && coins >= hammerCost;
  const showFeederHint =
    !gameOver && loadingQueue.length === 0 && hintedFeederIndex !== -1;

  function showRewardMessage(message, durationMs) {
    window.clearTimeout(rewardMessageTimer.current);
    setRewardAdMessage(message);

    if (durationMs) {
      rewardMessageTimer.current = window.setTimeout(() => {
        setRewardAdMessage("");
      }, durationMs);
    }
  }

  async function handleRewardCoins() {
    if (rewardAdInProgress.current || roundAdPending) {
      return;
    }

    if (Capacitor.getPlatform() !== "android") {
      showRewardMessage(
        "Video rewards are available in the Android app.",
        3000,
      );
      return;
    }

    rewardAdInProgress.current = true;
    setRewardAdBusy(true);
    showRewardMessage("Loading ad…");

    try {
      const earnedReward = await watchAndroidRewardAd();

      if (earnedReward) {
        rewardCoins(bonusCoins);
        showRewardMessage(`+${bonusCoins} coins added to your wallet.`, 2000);
      } else {
        showRewardMessage("Ad closed before the reward.", 3000);
      }
    } catch (error) {
      console.error("Rewarded coin boost failed:", error);

      const code = error?.code;
      showRewardMessage(
        code == null ? "Ad unavailable." : `Ad unavailable (code ${code}).`,
        3000,
      );
    } finally {
      rewardAdInProgress.current = false;
      setRewardAdBusy(false);
    }
  }

  function toggleHammer() {
    setHammerRound(hammerActive ? null : round);
  }

  function selectHammerSlot(slotIndex) {
    if (!hammerActive || !belt[slotIndex]) {
      return;
    }

    applyHammerToSlot(slotIndex);
    setHammerRound(null);
  }

  function handleContinue() {
    setHammerRound(null);
    continueWithCoins();
  }

  function handleReward() {
    setHammerRound(null);
    continueAfterReward();
  }

  function handleRestart() {
    if (!initialProgress && score > 0) {
      const scores = [...leaderboard, score]
        .sort((first, second) => second - first)
        .slice(0, 5);

      setLeaderboard(scores);

      try {
        window.localStorage.setItem(leaderboardKey, JSON.stringify(scores));
      } catch {
        // Keep the scores available in memory if storage is unavailable.
      }
    }

    setMenuPage(null);
    setHammerRound(null);
    showRewardMessage("");
    restartRound();
  }

  function renderMenu() {
    switch (menuPage) {
      case "restart":
        return {
          title: "Start a new game?",
          content: [
            menuButton("Back", () => setMenuPage("main")),
            menuButton("Start new game", handleRestart),
          ],
        };

      case "games":
        return {
          title: "More games",
          content: [
            createElement(MoreGames, { key: "more-games" }),
            menuButton("Back", () => setMenuPage("main")),
          ],
        };

      case "leaderboard":
        return {
          title: "Local leaderboard",
          content: [
            createElement(
              "p",
              { key: "current", style: { margin: 0, textAlign: "center" } },
              `Current run: ${score}`,
            ),
            leaderboard.length > 0
              ? createElement(
                  "ol",
                  { key: "scores", style: { margin: "0.5rem 0" } },
                  leaderboard.map((savedScore, index) =>
                    createElement("li", { key: index }, savedScore),
                  ),
                )
              : createElement(
                  "p",
                  { key: "empty", style: { margin: 0, textAlign: "center" } },
                  "Your score is saved when you start a new game.",
                ),
            menuButton("Back", () => setMenuPage("main")),
          ],
        };

      default:
        return {
          title: "Game paused",
          content: [
            menuButton("Continue", () => setMenuPage(null)),
            menuButton("Play again", () => setMenuPage("restart")),
            menuButton("More games", () => setMenuPage("games")),
            menuButton("Leaderboard", () => setMenuPage("leaderboard")),
          ],
        };
    }
  }

  const menu = renderMenu();

  return createElement(
    Fragment,
    null,
    renderCloudSave?.({ round, coins, score, bestScore }),
    createElement(
      GameLayout,
      {
        ref: gameRef,
        inert: gameOver || roundAdPending ? true : undefined,
        "aria-label": "Sushi Conveyor",
        "data-sushi-game": true,
      },
      createElement(GameHud, {
        round,
        coins,
        bestScore,
        runCoins: score,
        hammerActive,
        onHammerToggle: toggleHammer,
        onSpeedBoost: activateSpeedBoost,
        speedBoostSeconds,
        speedBoostBlocked: paused,
        onRewardCoins: handleRewardCoins,
        rewardAdBusy,
        rewardAdMessage,
        onOpenMenu: () => setMenuPage("main"),
        menuOpen,
      }),
      createElement(
        CustomerBoard,
        null,
        createElement(MainBelt, {
          sushiBySlot: belt,
          beltStep,
          loadingQueue,
          moveIntervalMs,
          hammerActive,
          onHammerSlotSelect: selectHammerSlot,
        }),
        orders.map(({ slot, type, quantity, portraitIndex, departing }) =>
          createElement(Customer, {
            key: slot,
            slot,
            portraitIndex,
            type,
            quantity,
            departing,
          }),
        ),
      ),
      createElement(
        Tutorial,
        { showHint: showFeederHint },
        createElement(CustomerProgress, { servedCustomers, totalCustomers }),
      ),
      createElement(
        FeederCounter,
        null,
        feeders.map((sushiTypes, feederIndex) =>
          createElement(Feeder, {
            key: feederIndex,
            sushiTypes,
            showTutorialHint:
              showFeederHint && feederIndex === hintedFeederIndex,
            onLoad: () => loadFromFeeder(feederIndex),
          }),
        ),
      ),
      gameOver
        ? null
        : deliveries.map(
            ({ id, type, fromSlot, cornerSlot, moveMs, travelMs }) =>
              createElement(PlateDelivery, {
                key: id,
                id,
                gameRef,
                type,
                fromSlot,
                cornerSlot,
                moveMs,
                travelMs,
                paused: animationsPaused,
                onArrive: finishDelivery,
              }),
          ),
    ),
    createElement(
      PauseDialog,
      {
        id: "game-pause-menu",
        ref: pauseDialogRef,
        "aria-labelledby": "game-pause-title",
        onCancel: (event) => {
          event.preventDefault();
          setMenuPage(menuPage === "main" ? null : "main");
        },
      },
      createElement(PauseMenuTitle, { id: "game-pause-title" }, menu.title),
      menu.content,
    ),
    gameOver
      ? createElement(GameOver, {
          round,
          coins,
          score,
          onContinue: handleContinue,
          onReward: handleReward,
          onTestAd: testAdsEnabled ? handleReward : undefined,
          onRestart: handleRestart,
        })
      : null,
  );
}

export default function SushiConveyor() {
  return createElement(CloudSave, { Game });
}
