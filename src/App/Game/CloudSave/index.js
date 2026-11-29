import { useEffect, useRef, useState } from "react";
import { readSavedProgress } from "../useGameState";
import { readBestScore } from "../useBestScore";
import { loadSave, writeSave } from "./store";
import { SaveButton, SavePanel } from "./styled";
import useCloudSession from "./useCloudSession";

function AccountGame({ Game, uid }) {
  const [cloud, setCloud] = useState(null);
  const [initial, setInitial] = useState(null);
  const [status, setStatus] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  const [local] = useState(() => ({
    ...readSavedProgress(),
    bestScore: readBestScore(),
  }));
  const saving = useRef(false);
  const version = useRef(0);

  useEffect(() => {
    let active = true;

    loadSave(uid).then(
      (save) => {
        if (!active) return;

        version.current = save?.version ?? 0;
        setCloud(save);
        setStatus("choose");
      },
      () => {
        if (active) setStatus("loadError");
      },
    );

    return () => {
      active = false;
    };
  }, [attempt, uid]);

  function start(progress) {
    setInitial({
      ...progress,
      bestScore: Math.max(progress.bestScore ?? 0, cloud?.bestScore ?? 0),
    });
    setStatus("idle");
  }

  async function save(progress) {
    if (saving.current || status === "conflict") return;

    saving.current = true;
    setStatus("saving");

    try {
      const result = await writeSave(uid, version.current, progress);

      if (result) {
        version.current = result.version;
        setStatus("saved");
      } else {
        setStatus("conflict");
      }
    } catch {
      setStatus("saveError");
    } finally {
      saving.current = false;
    }
  }

  if (!initial) {
    return (
      <SavePanel>
        {status === "loading" && <p role="status">Wczytywanie zapisu…</p>}

        {status === "loadError" && (
          <>
            <p role="alert">Nie udało się wczytać zapisu konta.</p>
            <SaveButton
              type="button"
              onClick={() => {
                setStatus("loading");
                setAttempt((value) => value + 1);
              }}
            >
              Spróbuj ponownie
            </SaveButton>
          </>
        )}

        {status === "choose" && (
          <>
            <p>Wybierz postęp do wczytania.</p>

            <SaveButton
              type="button"
              onClick={() =>
                start(
                  cloud ?? {
                    round: 1,
                    coins: 0,
                    score: 0,
                    bestScore: 0,
                  },
                )
              }
            >
              {cloud ? `Z konta · poziom ${cloud.round}` : "Nowa gra na koncie"}
            </SaveButton>

            <SaveButton type="button" onClick={() => start(local)}>
              Z tego urządzenia · poziom {local.round}
            </SaveButton>
          </>
        )}
      </SavePanel>
    );
  }

  return (
    <Game
      initialProgress={initial}
      renderCloudSave={(progress) => (
        <SavePanel>
          <SaveButton
            type="button"
            disabled={status === "saving" || status === "conflict"}
            onClick={() => save(progress)}
          >
            {status === "saving" ? "Zapisywanie…" : "Zapisz na koncie"}
          </SaveButton>

          {status === "saved" && (
            <p role="status">Postęp zapisany na koncie.</p>
          )}
          {status === "saveError" && (
            <p role="alert">Zapis się nie udał. Spróbuj ponownie.</p>
          )}
          {status === "conflict" && (
            <p role="alert">
              Zapis na koncie zmienił się w innej karcie lub na innym
              urządzeniu. Odśwież grę, żeby wczytać aktualny zapis.
            </p>
          )}
        </SavePanel>
      )}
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

  return uid ? <AccountGame key={uid} Game={Game} uid={uid} /> : <Game />;
}
