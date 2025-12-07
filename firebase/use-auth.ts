import { useMemo } from "react";
import { getAuth } from "firebase/auth";
import { initializeFirebase } from "./init";

export function useAuth() {
  return useMemo(() => {
    const { app } = initializeFirebase();
    return getAuth(app);
  }, []);
}

