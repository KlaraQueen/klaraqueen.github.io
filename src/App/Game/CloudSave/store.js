import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  doc,
  getDocFromServer,
  getFirestore,
  runTransaction,
} from "firebase/firestore";
import firebaseConfig from "./firebaseConfig";

const gameId = "sushi-conveyor";

function getGameApp() {
  return getApps().some((app) => app.name === "[DEFAULT]")
    ? getApp()
    : initializeApp(firebaseConfig);
}

export function getGameAuth() {
  return getAuth(getGameApp());
}

function saveRef(uid) {
  return doc(getFirestore(getGameApp()), "playerSaves", uid, "games", gameId);
}

export async function loadSave(uid) {
  const snapshot = await getDocFromServer(saveRef(uid));
  return snapshot.exists() ? snapshot.data() : null;
}

export function writeSave(uid, expectedVersion, progress) {
  const reference = saveRef(uid);

  return runTransaction(reference.firestore, async (transaction) => {
    const snapshot = await transaction.get(reference);
    const current = snapshot.data();

    if ((current?.version ?? 0) !== expectedVersion) {
      return null;
    }

    const next = {
      round: progress.round,
      coins: progress.coins,
      score: progress.score,
      bestScore: Math.max(progress.bestScore, current?.bestScore ?? 0),
      version: expectedVersion + 1,
    };

    transaction.set(reference, next);
    return next;
  });
}
