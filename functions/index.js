/* Timer push notifications.
   The app calls scheduleTimerPush when a rest/hold timer starts (and again on +15s) and cancelTimerPush on skip.
   scheduleTimerPush records the device's FCM token in pushTimers/{uid} (server-only; client rules deny it) and
   enqueues a Cloud Task that fires when the timer ends. sendTimerPush sends the push only if that timer is
   still the current one, so rescheduling or cancelling just makes the older task a no-op. */
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onTaskDispatched } = require('firebase-functions/v2/tasks');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getFunctions } = require('firebase-admin/functions');
const { getMessaging } = require('firebase-admin/messaging');

initializeApp();
const REGION = 'us-central1';
const MAX_SECONDS = 600;
const clip = (v, n) => String(v == null ? '' : v).slice(0, n);

exports.scheduleTimerPush = onCall({ region: REGION }, async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  const { id, token, seconds, title, body } = req.data || {};
  const secs = Math.round(Number(seconds));
  if (!id || typeof id !== 'string' || id.length > 64) throw new HttpsError('invalid-argument', 'Bad timer id.');
  if (!token || typeof token !== 'string' || token.length > 4096) throw new HttpsError('invalid-argument', 'Bad token.');
  if (!(secs >= 1 && secs <= MAX_SECONDS)) throw new HttpsError('invalid-argument', 'Bad duration.');
  const uid = req.auth.uid;
  await getFirestore().doc(`pushTimers/${uid}`).set({ id, token, ts: Date.now() });
  await getFunctions()
    .taskQueue(`locations/${REGION}/functions/sendTimerPush`)
    .enqueue({ uid, id, title: clip(title, 80), body: clip(body, 160) }, { scheduleDelaySeconds: secs });
  return { ok: true };
});

exports.cancelTimerPush = onCall({ region: REGION }, async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  await getFirestore().doc(`pushTimers/${req.auth.uid}`).delete();
  return { ok: true };
});

exports.sendTimerPush = onTaskDispatched(
  { region: REGION, retryConfig: { maxAttempts: 2, minBackoffSeconds: 5 }, rateLimits: { maxConcurrentDispatches: 20 } },
  async (req) => {
    const { uid, id, title, body } = req.data || {};
    const ref = getFirestore().doc(`pushTimers/${uid}`);
    const snap = await ref.get();
    if (!snap.exists || snap.get('id') !== id) return; // cancelled or replaced
    const token = snap.get('token');
    await ref.delete();
    try {
      await getMessaging().send({
        token,
        data: { title: title || 'Timer done', body: body || '', tag: 'timer' },
        webpush: { headers: { Urgency: 'high', TTL: '120' } },
      });
    } catch (e) {
      if (!/registration-token-not-registered|invalid-argument|invalid-registration-token/.test(String(e.code || e.message))) throw e;
    }
  },
);
