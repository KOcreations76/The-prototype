import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { initializeFirebase } from "./init";

/**
 * Returns Firebase Auth instance
 */
export function useAuth() {
  const { auth } = initializeFirebase();
  return auth;
}

/**
 * Returns the current Firebase user (or null)
 * Automatically updates on login/logout
 */
export function useUser() {
  const { auth } = initializeFirebase();
  const [user, setUser] = useState(null);

  useEffect(() => {
    return onAuthStateChanged(auth, setUser);
  }, [auth]);

  return user;
}

/**
 * Returns Firestore instance
 */
export function useFirestore() {
  const { firestore } = initializeFirebase();
  return firestore;
}

/**
 * Returns memoized Firebase objects for performance
 */
export function useMemoFirebase() {
  return useMemo(() => initializeFirebase(), []);
}

