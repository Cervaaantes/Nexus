import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';
import type { BusinessId } from '../types/pos';

export interface FirebaseConfigShape {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export const DEFAULT_FIREBASE_CONFIG: FirebaseConfigShape = {
  apiKey: 'AIzaSyBAsy2WSfvX60FUF05WdIwNt6Gt0tKZFr0',
  authDomain: 'punto-venta-96380.firebaseapp.com',
  projectId: 'punto-venta-96380',
  storageBucket: 'punto-venta-96380.firebasestorage.app',
  messagingSenderId: '576042670818',
  appId: '1:576042670818:web:f1f7c8d1d83168af801cbb',
};

const STORAGE_KEY = 'pos_firebase_config';

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;

export function getStoredFirebaseConfig(): FirebaseConfigShape {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FirebaseConfigShape;
      if (parsed && parsed.apiKey && parsed.projectId) {
        return parsed;
      }
    }
  } catch {
    // Fallback to default config
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_FIREBASE_CONFIG));
  return DEFAULT_FIREBASE_CONFIG;
}

export function saveStoredFirebaseConfig(jsonText: string): void {
  const parsed = JSON.parse(jsonText) as FirebaseConfigShape;
  if (!parsed || !parsed.apiKey || !parsed.projectId) {
    throw new Error('La configuración JSON no contiene apiKey o projectId válidos.');
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
}

export function initFirebaseClient(): { app: FirebaseApp; db: Firestore } {
  if (cachedApp && cachedDb) {
    return { app: cachedApp, db: cachedDb };
  }

  const config = getStoredFirebaseConfig();
  const app = getApps().length > 0 ? getApps()[0] : initializeApp(config);

  let db: Firestore;
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    db = getFirestore(app);
  }

  cachedApp = app;
  cachedDb = db;
  return { app, db };
}

export async function testFirestoreServerConnection(db: Firestore): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch {
    return false;
  }
}

export function getColName(baseName: string, business: BusinessId): string {
  return business === 'comercial' ? baseName : `${baseName}_${business}`;
}
