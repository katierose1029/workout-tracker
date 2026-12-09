/* Firebase web config (Firebase console > Project settings > Your apps > Web app).
   These values are NOT secrets; Firestore security rules (firestore.rules) protect the data. */
window.FIREBASE_CONFIG = {
  apiKey: 'AIzaSyB3-XtjeIbSdoFcEc4oeASgxOqzxj1tzP4',
  authDomain: 'workout-tracker-48902.firebaseapp.com',
  projectId: 'workout-tracker-48902',
  storageBucket: 'workout-tracker-48902.firebasestorage.app',
  messagingSenderId: '376348339830',
  appId: '1:376348339830:web:cee858c59c0867388c7957',
  measurementId: 'G-9EJPT279PM'
};

/* Web Push certificate key pair (Firebase console > Project settings > Cloud Messaging > Web Push certificates).
   Public key, not a secret. Needed for background timer notifications. */
window.FIREBASE_VAPID_KEY = 'REPLACE_ME';
