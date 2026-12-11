import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

/**
 * Firebase Admin SDK (server only). Credentials come from environment
 * variables — never from source code and never from the browser.
 *
 *   FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY
 *   (or GOOGLE_APPLICATION_CREDENTIALS / FIRESTORE_EMULATOR_HOST for local dev)
 */
export function firebaseAdminStatus() {
  const projectId = process.env.FIREBASE_PROJECT_ID ?? "";
  return {
    projectIdPresent: Boolean(projectId),
    clientEmailPresent: Boolean(process.env.FIREBASE_CLIENT_EMAIL),
    privateKeyPresent: Boolean(process.env.FIREBASE_PRIVATE_KEY),
    storageBucketPresent: Boolean(storageBucketName()),
    emulator: Boolean(process.env.FIRESTORE_EMULATOR_HOST),
    configured:
      Boolean(process.env.FIRESTORE_EMULATOR_HOST && projectId) ||
      Boolean(
        projectId &&
          process.env.FIREBASE_CLIENT_EMAIL &&
          process.env.FIREBASE_PRIVATE_KEY,
      ) ||
      Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS),
  };
}

export function storageBucketName() {
  return (
    process.env.FIREBASE_STORAGE_BUCKET ||
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    ""
  );
}

export function normalizePrivateKey(key: string) {
  return key.replace(/\\n/g, "\n");
}

export function adminApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;
  const status = firebaseAdminStatus();
  if (!status.configured) {
    throw new Error(
      "Firebase Admin is not configured. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY (see .env.example).",
    );
  }
  const bucket = storageBucketName() || undefined;
  if (
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY &&
    process.env.FIREBASE_PROJECT_ID
  ) {
    return initializeApp({
      credential: cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY),
      }),
      projectId: process.env.FIREBASE_PROJECT_ID,
      storageBucket: bucket,
    });
  }
  // Emulator or application-default credentials.
  return initializeApp({
    projectId: process.env.FIREBASE_PROJECT_ID,
    storageBucket: bucket,
  });
}

let settingsApplied = false;
export function firestore() {
  const db = getFirestore(adminApp());
  if (!settingsApplied) {
    try {
      db.settings({ ignoreUndefinedProperties: true });
    } catch {
      /* settings already applied by another module instance */
    }
    settingsApplied = true;
  }
  return db;
}

export const adminAuth = () => getAuth(adminApp());
export const adminBucket = () => getStorage(adminApp()).bucket();
