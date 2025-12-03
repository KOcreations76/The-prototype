'use client';

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from './config-data';

// Returns initialized Firebase app + SDKs
export function initializeFirebase() {
  let app;

  if (!getApps().length) {
    // If no app exists, initialize it
    try {
      // Try Firebase Hosting autoconfig first
      app = initializeApp();
    } catch (e) {
      // Fallback to our config-data.ts file
      app = initializeApp(firebaseConfig);
    }
  } else {
    app = getApp();
  }

  return {
    app,
    auth: getAuth(app),
    firestore: getFirestore(app),
  };
}


