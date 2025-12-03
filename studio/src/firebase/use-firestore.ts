import { useMemo } from "react";
import { getFirestore } from "firebase/firestore";
import { initializeFirebase } from "./init";

export function useFirestore() {
  return useMemo(() => {
    const { app } = initializeFirebase();
    return getFirestore(app);
  }, []);
}
