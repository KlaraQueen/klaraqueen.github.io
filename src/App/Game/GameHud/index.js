import { createElement } from "react";
import styled from "styled-components";
import CoinBalance from "../CoinBalance";
import HammerButton from "../HammerButton";
import LevelIndicator from "../LevelIndicator";
import { speedBoostCost } from "../useGameState/gameReducer";
import {
  BonusBoostButton,
  HudBar,
  HudTitle,
  HudTopRow,
  MenuButton,
  RewardAdStatus,
} from "./styled";

const ControlsRow = styled(HudTopRow)`
  @media (max-width: 480px) {
    flex-wrap: wrap;
    justify-content: center;

    & > ${HudTitle} {
      flex: 0 0 100%;
      text-align: center;
    }
  }
`;

const SpeedBoostButton = styled(MenuButton)`
  gap: 1px;
  padding: 4px 7px;
  font-size: 0.85rem;
  font-weight: 800;
  white-space: nowrap;

  &:disabled {
    opacity: 0.55;
    cursor: default;
  }

  &[data-active="true"] {
    opacity: 1;
    border-color: #ffd56b;
    background: #51401b;
    color: #fff0a6;
  }
`;

const BoostDetail = styled.span`
  font-size: 0.65rem;
  font-weight: 600;
  line-height: 1.1;
`;

export default function GameHud({
  round,
  coins,
  bestScore,
  runCoins = 0,
  hammerActive = false,
  onHammerToggle,
  onSpeedBoost,
  speedBoostSeconds = 0,
  speedBoostBlocked = false,
  onRewardCoins,
  rewardAdBusy = false,
  rewardAdMessage = "",
  onOpenMenu,
  menuOpen = false,
}) {
  const speedBoostActive = speedBoostSeconds > 0;

  return createElement(
    HudBar,
    null,
    createElement(
      ControlsRow,
      null,
      createElement(HudTitle, null, "Sushi Conveyor"),
      createElement(LevelIndicator, { round }),
      onHammerToggle
        ? createElement(HammerButton, {
            coins,
            active: hammerActive,
            onToggle: onHammerToggle,
          })
        : null,
      onSpeedBoost
        ? createElement(
            SpeedBoostButton,
            {
              type: "button",
              disabled:
                speedBoostBlocked || speedBoostActive || coins < speedBoostCost,
              onClick: onSpeedBoost,
              "data-active": speedBoostActive,
              "aria-label": speedBoostActive
                ? `Triple speed active, ${speedBoostSeconds} seconds left`
                : `Triple belt speed for 10 seconds, costs ${speedBoostCost} coins`,
            },
            createElement("span", null, "⚡ 3×"),
            createElement(
              BoostDetail,
              null,
              speedBoostActive
                ? `${speedBoostSeconds} s`
                : `${speedBoostCost} 🪙`,
            ),
          )
        : null,
      onRewardCoins
        ? createElement(
            BonusBoostButton,
            {
              type: "button",
              disabled: rewardAdBusy,
              onClick: onRewardCoins,
              "aria-label": "Watch ad for 100 coins",
            },
            "🎁 +100",
          )
        : null,
      onOpenMenu
        ? createElement(
            MenuButton,
            {
              type: "button",
              onClick: onOpenMenu,
              "aria-label": "Open pause menu",
              "aria-haspopup": "dialog",
              "aria-controls": "game-pause-menu",
              "aria-expanded": menuOpen,
            },
            createElement("span", { "aria-hidden": true }, "☰"),
          )
        : null,
    ),
    createElement(CoinBalance, { coins, bestScore, runCoins }),
    createElement(RewardAdStatus, { role: "status" }, rewardAdMessage),
  );
}
