import { useEffect, useRef, useState } from "react";
import { writeSave } from "./store";

export default function useAutosave(config, round, coins, score, bestScore) {
  const [status, setStatus] = useState("idle");
  const latest = useRef(null);

  useEffect(() => {
    latest.current = { round, coins, score, bestScore };
  }, [round, coins, score, bestScore]);

  useEffect(() => {
    if (!config) return undefined;

    let active = true;
    let busy = false;
    let conflict = false;
    let retryAfter = 0;
    let version = config.version;
    let lastSaved = config.savedProgress;

    async function sync() {
      const progress = latest.current;
      if (!active || busy || conflict || !progress || Date.now() < retryAfter) {
        return;
      }

      if (
        lastSaved &&
        lastSaved.round === progress.round &&
        lastSaved.coins === progress.coins &&
        lastSaved.score === progress.score &&
        lastSaved.bestScore === progress.bestScore
      ) {
        return;
      }

      busy = true;
      setStatus("saving");

      try {
        const saved = await writeSave(config.uid, version, progress);
        if (!active) return;

        if (!saved) {
          conflict = true;
          setStatus("conflict");
          return;
        }

        version = saved.version;
        lastSaved = saved;
        setStatus("idle");
      } catch (error) {
        if (active) {
          retryAfter = Date.now() + 5000;
          console.error("Automatyczny zapis gry:", error.code ?? error.message);
          setStatus("error");
        }
      } finally {
        busy = false;
      }
    }

    const timer = window.setInterval(sync, 1000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [config]);

  return status;
}
