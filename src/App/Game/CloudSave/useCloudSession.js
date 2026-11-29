import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { onAuthStateChanged } from "firebase/auth";
import { getGameAuth } from "./store";

export default function useCloudSession() {
  const native = Capacitor.isNativePlatform();
  const [session, setSession] = useState({
    ready: native,
    uid: null,
    failed: false,
  });

  useEffect(() => {
    if (native) return undefined;

    try {
      return onAuthStateChanged(
        getGameAuth(),
        (user) =>
          setSession({
            ready: true,
            uid: user?.uid ?? null,
            failed: false,
          }),
        () => setSession({ ready: true, uid: null, failed: true }),
      );
    } catch {
      setSession({ ready: true, uid: null, failed: true });
      return undefined;
    }
  }, [native]);

  return session;
}
