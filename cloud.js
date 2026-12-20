// Login, trip storage and AI through Firebase. Loaded by app.js only when config.js has a Firebase config.
import {
  initializeApp, getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signInWithCredential, signOut,
  onAuthStateChanged, connectAuthEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, getDocs, setDoc, deleteDoc, onSnapshot, connectFirestoreEmulator, serverTimestamp, query, where,
  getAI, getGenerativeModel, GoogleAIBackend, Schema, initializeAppCheck, ReCaptchaV3Provider, ReCaptchaEnterpriseProvider
} from './vendor/firebase.js';

export function createCloud(cfg) {
  const app = initializeApp(cfg.firebase);
  // App Check: proves requests come from this website, so nobody can use the AI quota from elsewhere
  if (cfg.appCheckSiteKey && !cfg.emulator) {
    const Provider = cfg.appCheckEnterprise ? ReCaptchaEnterpriseProvider : ReCaptchaV3Provider;
    initializeAppCheck(app, { provider: new Provider(cfg.appCheckSiteKey), isTokenAutoRefreshEnabled: true });
  }
  const auth = getAuth(app);
  let fs;
  try {
    // Keeps a copy on the phone, so trips open and changes save even without internet; they upload later.
    fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch (e) {
    fs = initializeFirestore(app, {});
  }
  const emu = cfg.emulator;
  if (emu) {
    connectAuthEmulator(auth, emu.auth, { disableWarnings: true });
    connectFirestoreEmulator(fs, emu.firestoreHost, emu.firestorePort);
  }

  const tripsCol = () => collection(fs, 'users', auth.currentUser.uid, 'trips');
  const fromDoc = d => { try { return JSON.parse(d.data().data); } catch (e) { return null; } };

  const PLAN = Schema.object({
    properties: {
      summary: Schema.string(),
      warnings: Schema.string(),
      stops: Schema.array({
        items: Schema.object({
          properties: {
            id: Schema.string(), day: Schema.integer(), arrive: Schema.string(), stayMinutes: Schema.integer(),
            howToReach: Schema.string(), whatToDo: Schema.string(), tips: Schema.string()
          }
        })
      })
    }
  });
  let ai = null;

  return {
    get user() { return auth.currentUser; },
    onUser(cb) { return onAuthStateChanged(auth, cb); },

    async signIn() {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try {
        await signInWithPopup(auth, provider);
      } catch (e) {
        if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(e.code)) {
          await signInWithRedirect(auth, provider);
        } else throw e;
      }
    },
    // Only for the local emulator used in tests.
    testSignIn: emu ? (email, name) => signInWithCredential(auth, GoogleAuthProvider.credential(
      JSON.stringify({ sub: 'test-' + email, email, email_verified: true, name: name || email })
    )) : null,
    signOut: () => signOut(auth),

    async loadTrips() {
      const snap = await getDocs(tripsCol());
      return snap.docs.map(fromDoc).filter(Boolean);
    },
    // Changes made on other devices. Our own unsent writes are skipped.
    watchTrips(cb, onError) {
      return onSnapshot(tripsCol(), snap => {
        const changes = snap.docChanges()
          .filter(c => !c.doc.metadata.hasPendingWrites)
          .map(c => ({ type: c.type, id: c.doc.id, trip: c.type === 'removed' ? null : fromDoc(c.doc) }));
        if (changes.length) cb(changes);
      }, onError);
    },
    // Photos: one document each, a phone-sized copy plus a small thumbnail
    addPhoto: p => setDoc(doc(collection(fs, 'users', auth.currentUser.uid, 'photos'), p.id), p),
    updatePhoto: (id, patch) => setDoc(doc(collection(fs, 'users', auth.currentUser.uid, 'photos'), id), patch, { merge: true }),
    deletePhoto: id => deleteDoc(doc(collection(fs, 'users', auth.currentUser.uid, 'photos'), id)),
    watchPhotos(tripId, cb, onError) {
      const q = query(collection(fs, 'users', auth.currentUser.uid, 'photos'), where('tripId', '==', tripId));
      return onSnapshot(q, snap => cb(snap.docs.map(d => d.data())), onError);
    },
    async deleteTripPhotos(tripId) {
      const snap = await getDocs(query(collection(fs, 'users', auth.currentUser.uid, 'photos'), where('tripId', '==', tripId)));
      await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
    },
    // Permission to put original photos in the user's own Google Drive (only files this app makes)
    async connectDrive() {
      const provider = new GoogleAuthProvider();
      provider.addScope('https://www.googleapis.com/auth/drive.file');
      provider.setCustomParameters({ login_hint: auth.currentUser?.email || '' });
      const uid = auth.currentUser?.uid;
      const res = await signInWithPopup(auth, provider);
      if (uid && res.user.uid !== uid) throw new Error('অন্য অ্যাকাউন্ট বেছে নিয়েছেন। যে অ্যাকাউন্টে লগইন আছেন সেটাই বাছুন।');
      const cred = GoogleAuthProvider.credentialFromResult(res);
      if (!cred?.accessToken) throw new Error('Drive-এর অনুমতি পাওয়া গেল না');
      return { token: cred.accessToken, exp: Date.now() + 55 * 60 * 1000 };
    },
    putTrip: t => setDoc(doc(tripsCol(), t.id), { data: JSON.stringify(t), name: t.name || '', updatedAt: serverTimestamp() }),
    removeTrip: id => deleteDoc(doc(tripsCol(), id)),

    // Google retires model names over time: try the configured one, then newer fallbacks, and remember what worked
    async aiJson(prompt, model) {
      if (!ai) ai = getAI(app, { backend: new GoogleAIBackend() });
      let saved = null;
      try { saved = localStorage.getItem('trip-planner-ai-model'); } catch (e) {}
      const names = [...new Set([saved, model || cfg.aiModel, ...(cfg.aiFallbackModels || []), 'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest'].filter(Boolean))];
      let last = null;
      for (const name of names) {
        try {
          const m = getGenerativeModel(ai, {
            model: name,
            generationConfig: { responseMimeType: 'application/json', responseSchema: PLAN, temperature: 0.4 }
          });
          const res = await m.generateContent(prompt);
          const text = res.response.text();
          if (!text) throw new Error('AI কোনো উত্তর দেয়নি');
          try { localStorage.setItem('trip-planner-ai-model', name); } catch (e) {}
          return JSON.parse(text);
        } catch (e) {
          last = e;
          const msg = String(e?.message || '');
          if (!/\[404|no longer available|not found|is not supported/i.test(msg)) throw e;
          if (saved === name) { try { localStorage.removeItem('trip-planner-ai-model'); } catch (x) {} }
        }
      }
      throw last;
    }
  };
}
