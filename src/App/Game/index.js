import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
import useAutosave from "./CloudSave/useAutosave";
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
  return (
    <PauseMenuButton key={label} type="button" onClick={onClick}>
      {label}
    </PauseMenuButton>
  );
}

function Game({ initialProgress, autosave }) {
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
  const saveStatus = useAutosave(autosave, round, coins, score, bestScore);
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
        // The scores remain available in memory for this session.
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
            <MoreGames key="more-games" />,
            menuButton("Back", () => setMenuPage("main")),
          ],
        };

      case "leaderboard":
        return {
          title: "Local leaderboard",
          content: [
            <p key="current">Current run: {score}</p>,
            leaderboard.length > 0 ? (
              <ol key="scores">
                {leaderboard.map((savedScore, index) => (
                  <li key={index}>{savedScore}</li>
                ))}
              </ol>
            ) : (
              <p key="empty">Your score is saved when you start a new game.</p>
            ),
            menuButton("Back", () => setMenuPage("main")),
          ],
        };

      case "main":
        return {
          title: "Game paused",
          content: [
            menuButton("Continue", () => setMenuPage(null)),
            menuButton("Play again", () => setMenuPage("restart")),
            menuButton("More games", () => setMenuPage("games")),
            menuButton("Leaderboard", () => setMenuPage("leaderboard")),
            saveStatus === "saving" && (
              <p key="autosave-status" role="status">
                Zapisywanie postępu…
              </p>
            ),
            saveStatus === "error" && (
              <p key="autosave-error" role="alert">
                Nie udało się zapisać postępu. Gra spróbuje ponownie.
              </p>
            ),
            saveStatus === "conflict" && (
              <p key="autosave-conflict" role="alert">
                Zapis zmienił się w innej karcie lub na innym urządzeniu.
                Odśwież grę, aby go wczytać.
              </p>
            ),
          ],
        };

      default:
        return { title: "Game paused", content: null };
    }
  }

  const menu = renderMenu();

  return (
    <>
      <GameLayout
        ref={gameRef}
        inert={gameOver || roundAdPending ? true : undefined}
        aria-label="Sushi Conveyor"
        data-sushi-game
      >
        <GameHud
          round={round}
          coins={coins}
          bestScore={bestScore}
          runCoins={score}
          hammerActive={hammerActive}
          onHammerToggle={toggleHammer}
          onSpeedBoost={activateSpeedBoost}
          speedBoostSeconds={speedBoostSeconds}
          speedBoostBlocked={paused}
          onRewardCoins={handleRewardCoins}
          rewardAdBusy={rewardAdBusy}
          rewardAdMessage={rewardAdMessage}
          onOpenMenu={() => setMenuPage("main")}
          menuOpen={menuOpen}
        />

        <CustomerBoard>
          <MainBelt
            sushiBySlot={belt}
            beltStep={beltStep}
            loadingQueue={loadingQueue}
            moveIntervalMs={moveIntervalMs}
            hammerActive={hammerActive}
            onHammerSlotSelect={selectHammerSlot}
          />

          {orders.map(({ slot, type, quantity, portraitIndex, departing }) => (
            <Customer
              key={slot}
              slot={slot}
              portraitIndex={portraitIndex}
              type={type}
              quantity={quantity}
              departing={departing}
            />
          ))}
        </CustomerBoard>

        <Tutorial showHint={showFeederHint}>
          <CustomerProgress
            servedCustomers={servedCustomers}
            totalCustomers={totalCustomers}
          />
        </Tutorial>

        <FeederCounter>
          {feeders.map((sushiTypes, feederIndex) => (
            <Feeder
              key={feederIndex}
              sushiTypes={sushiTypes}
              showTutorialHint={
                showFeederHint && feederIndex === hintedFeederIndex
              }
              onLoad={() => loadFromFeeder(feederIndex)}
            />
          ))}
        </FeederCounter>

        {!gameOver &&
          deliveries.map(
            ({ id, type, fromSlot, cornerSlot, moveMs, travelMs }) => (
              <PlateDelivery
                key={id}
                id={id}
                gameRef={gameRef}
                type={type}
                fromSlot={fromSlot}
                cornerSlot={cornerSlot}
                moveMs={moveMs}
                travelMs={travelMs}
                paused={animationsPaused}
                onArrive={finishDelivery}
              />
            ),
          )}
      </GameLayout>

      <PauseDialog
        id="game-pause-menu"
        ref={pauseDialogRef}
        aria-labelledby="game-pause-title"
        onCancel={(event) => {
          event.preventDefault();
          setMenuPage(menuPage === "main" ? null : "main");
        }}
      >
        <PauseMenuTitle id="game-pause-title">{menu.title}</PauseMenuTitle>
        {menu.content}
      </PauseDialog>

      {gameOver && (
        <GameOver
          round={round}
          coins={coins}
          score={score}
          onContinue={handleContinue}
          onReward={handleReward}
          onTestAd={testAdsEnabled ? handleReward : undefined}
          onRestart={handleRestart}
        />
      )}
    </>
  );
}

export default function SushiConveyor() {
  if (Capacitor.isNativePlatform()) {
    return <Game />;
  }

  return <CloudSave Game={Game} />;
}
