"use client";

import { createContext, useContext, ReactNode, useMemo } from "react";
import { initializeFirebase } from "./init";
import type { FirebaseApp } from "firebase/app";
import type { Auth } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import { FirebaseErrorListener } from "@/components/FirebaseErrorListener";

interface FirebaseContextValue {
    firebaseApp: FirebaseApp;
    auth: Auth;
    firestore: Firestore;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export function FirebaseProvider({ 
    children,
    firebaseApp,
    auth,
    firestore
}: { 
    children: React.ReactNode,
    firebaseApp: FirebaseApp,
    auth: Auth,
    firestore: Firestore,
}) {
  const contextValue = useMemo(() => ({ firebaseApp, auth, firestore }), [firebaseApp, auth, firestore]);
  
  return (
    <FirebaseContext.Provider value={contextValue}>
      {children}
      <FirebaseErrorListener />
    </FirebaseContext.Provider>
  );
}

export function useFirebase() {
  const context = useContext(FirebaseContext);
  if (!context) {
    throw new Error('useFirebase must be used within a FirebaseProvider.');
  }
  return context;
}

export function useFirebaseApp() {
  return useFirebase().firebaseApp;
}

export function useAuth() {
  return useFirebase().auth;
}

export function useFirestore() {
  return useFirebase().firestore;
}