import { createElement } from "react";
import styled from "styled-components";
import games from "./games";

const WebsiteLink = styled.a`
  display: grid;
  place-items: center;
  min-height: 44px;
  margin-bottom: 0.65rem;
  border: 1px solid rgb(229 164 111 / 45%);
  border-radius: 10px;
  background: rgb(229 164 111 / 10%);
  color: #ffcf8a;
  font-weight: 800;
  text-underline-offset: 0.2em;
`;

const GameList = styled.ul`
  display: grid;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const GameCard = styled.li`
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  align-items: center;
  gap: 0.65rem;
  padding: 0.55rem;
  border: 1px solid rgb(229 164 111 / 35%);
  border-radius: 10px;
  background: rgb(255 255 255 / 5%);
`;

const GameIcon = styled.img`
  display: block;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  object-fit: cover;
`;

const EmojiIcon = styled.span`
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  background: rgb(229 164 111 / 12%);
  font-size: 1.4rem;
`;

const GameTitle = styled.h3`
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.25;
  overflow-wrap: anywhere;
`;

const PlayStoreLink = styled.a`
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: #ffcf8a;
  font-size: 0.8rem;
  text-underline-offset: 0.2em;
`;

const ComingSoon = styled.span`
  display: block;
  margin-top: 0.25rem;
  color: #cfb9a7;
  font-size: 0.8rem;
`;

export default function MoreGames() {
  return createElement(
    "section",
    null,
    createElement(
      WebsiteLink,
      {
        href: "https://gamevibe.pl",
        target: "_blank",
        rel: "noopener noreferrer",
      },
      "gamevibe.pl ↗",
    ),
    createElement(
      GameList,
      null,
      games.map(({ title, icon, emoji, playStoreUrl }) =>
        createElement(
          GameCard,
          { key: title },
          icon
            ? createElement(GameIcon, { src: icon, alt: "" })
            : createElement(EmojiIcon, { "aria-hidden": true }, emoji ?? "🎮"),
          createElement(
            "div",
            null,
            createElement(GameTitle, null, title),
            playStoreUrl
              ? createElement(
                  PlayStoreLink,
                  {
                    href: playStoreUrl,
                    target: "_blank",
                    rel: "noopener noreferrer",
                    "aria-label": `Get ${title} on Google Play`,
                  },
                  "Get it on Google Play ↗",
                )
              : createElement(ComingSoon, null, "Coming soon"),
          ),
        ),
      ),
    ),
  );
}
