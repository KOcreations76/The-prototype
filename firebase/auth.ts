'use client';

import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, type Auth } from "firebase/auth";
import { initializeFirebase } from "./init";
import { useEffect, useState } from "react";
import type { User } from 'firebase/auth';

export function useUser() {
  const [user, setUser] = useState<User | null>(null);
  const [isUserLoading, setLoading] = useState(true);
  const [auth, setAuth] = useState<Auth | null>(null);

  useEffect(() => {
    const { auth: initializedAuth } = initializeFirebase();
    setAuth(initializedAuth);
    const unsubscribe = onAuthStateChanged(initializedAuth, (u) => {
      setUser(u);
      setLoading(false);
    });
    
    return () => unsubscribe();
  }, []);

  return { user, isUserLoading, auth };
}

export function initiateEmailSignIn(auth: Auth, email: string, password: string) {
  if (!auth) {
    throw new Error("Firebase Auth is not initialized.");
  }
  return signInWithEmailAndPassword(auth, email, password);
}