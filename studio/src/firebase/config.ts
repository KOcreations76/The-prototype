"use client";

import { firebaseConfig } from './config-data';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export function initializeFirebase() {
  if (!getApps().length) {
    let app;
    try {
      app = initializeApp();
    } catch (e) {
      app = initializeApp(firebaseConfig);
    }
    return getSdks(app);
  }
  return getSdks(getApp());
}

function getSdks(app) {
  return {
    firebaseApp: app,
    auth: getAuth(app),
    firestore: getFirestore(app)
  };
}

export { firebaseConfig };



