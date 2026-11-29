import { useEffect, useState } from "react";
import { loadSave } from "./store";
import { SaveButton, SavePanel } from "./styled";
import useCloudSession from "./useCloudSession";

const firstProgress = { round: 1, coins: 0, score: 0, bestScore: 0 };

function AccountGame({ Game, uid }) {
  const [session, setSession] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    loadSave(uid).then(
      (savedProgress) => {
        if (!active) return;

        setSession({
          initialProgress: savedProgress ?? firstProgress,
          autosave: {
            uid,
            version: savedProgress?.version ?? 0,
            savedProgress,
          },
        });
      },
      (error) => {
        if (!active) return;

        console.error("Odczyt zapisu gry:", error.code ?? error.message);
        setFailed(true);
      },
    );

    return () => {
      active = false;
    };
  }, [attempt, uid]);

  function retry() {
    setFailed(false);
    setAttempt((value) => value + 1);
  }

  if (failed) {
    return (
      <SavePanel>
        <p role="alert">Nie udało się wczytać zapisu z konta.</p>
        <SaveButton type="button" onClick={retry}>
          Spróbuj ponownie
        </SaveButton>
      </SavePanel>
    );
  }

  if (!session) {
    return (
      <SavePanel>
        <p role="status">Wczytywanie zapisu z konta…</p>
      </SavePanel>
    );
  }

  return (
    <Game
      initialProgress={session.initialProgress}
      autosave={session.autosave}
    />
  );
}

export default function CloudSave({ Game }) {
  const { ready, uid, failed } = useCloudSession();

  if (!ready) {
    return (
      <SavePanel>
        <p role="status">Sprawdzanie sesji…</p>
      </SavePanel>
    );
  }

  if (failed) {
    return (
      <SavePanel>
        <p role="alert">Nie udało się sprawdzić sesji. Odśwież grę.</p>
      </SavePanel>
    );
  }

  if (!uid) {
    return (
      <SavePanel>
        <p>Zaloguj się w GameVibe, aby zagrać z zapisem na koncie.</p>
        <a href="/" target="_top">
          Przejdź do GameVibe
        </a>
      </SavePanel>
    );
  }

  return <AccountGame key={uid} Game={Game} uid={uid} />;
}
