import advanceBelt from "../advanceBelt";
import completeDelivery from "../completeDelivery";
import recoverBelt from "../recoverBelt";
import returnPlatesToFeeders from "../returnPlatesToFeeders";

export const hammerCost = 100;
export const speedBoostCost = 10;

const speedBoostDurationMs = 10_000;
const loadingSlot = 15;
const loadingQueueCapacity = 2;

const initialLoadingState = {
  loadingQueue: [],
};

export default function gameReducer(state, action) {
  if (action.type === "restart") {
    return {
      ...action.initialState,
      ...initialLoadingState,
      coins: state.coins,
      score: 0,
      speedBoostUntil: 0,
    };
  }

  if (action.type === "recoverWithCoins") {
    return recoverBelt(state, loadingSlot);
  }

  if (action.type === "recoverAfterReward") {
    return recoverBelt(state, loadingSlot, { rewarded: true });
  }

  if (action.type === "grantRewardCoins") {
    return {
      ...state,
      coins: state.coins + Number(action.amount || 0),
    };
  }

  if (state.gameOver) {
    return state;
  }

  switch (action.type) {
    case "move":
      return advanceBelt(state, action.elapsedMs, action.now, loadingSlot);

    case "deliveryArrived":
      return completeDelivery(state, action.deliveryId, action.now);

    case "startSpeedBoost":
      if (state.coins < speedBoostCost || state.speedBoostUntil > action.now) {
        return state;
      }

      return {
        ...state,
        coins: state.coins - speedBoostCost,
        speedBoostUntil: action.now + speedBoostDurationMs,
      };

    case "endSpeedBoost":
      if (!state.speedBoostUntil || state.speedBoostUntil > action.now) {
        return state;
      }

      return { ...state, speedBoostUntil: 0 };

    case "load": {
      const { feederIndex } = action;
      const feederQueue = state.feeders[feederIndex];
      const loadingQueue = state.loadingQueue ?? [];

      if (!feederQueue?.length || loadingQueue.length >= loadingQueueCapacity) {
        return state;
      }

      const [firstSushi, ...remainingSushi] = feederQueue;
      const feeders = [...state.feeders];
      feeders[feederIndex] = remainingSushi;

      return {
        ...state,
        feeders,
        loadingQueue: [...loadingQueue, firstSushi],
      };
    }

    case "useHammer": {
      if (state.coins < hammerCost) {
        return state;
      }

      const updatedState = returnPlatesToFeeders(state, [action.slotIndex]);

      if (updatedState === state) {
        return state;
      }

      return { ...updatedState, coins: state.coins - hammerCost };
    }

    case "nextRound":
      if (action.initialState.round !== state.round + 1) {
        return state;
      }

      return {
        ...action.initialState,
        ...initialLoadingState,
        coins: state.coins,
        score: state.score,
        speedBoostUntil: state.speedBoostUntil ?? 0,
      };

    default:
      return state;
  }
}
