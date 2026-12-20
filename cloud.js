// Login, trip storage and AI through Firebase. Loaded by app.js only when config.js has a Firebase config.
import {
  initializeApp, getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signInWithCredential, signOut,
  onAuthStateChanged, connectAuthEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, getDocs, setDoc, deleteDoc, onSnapshot, connectFirestoreEmulator, serverTimestamp,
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
    putTrip: t => setDoc(doc(tripsCol(), t.id), { data: JSON.stringify(t), name: t.name || '', updatedAt: serverTimestamp() }),
    removeTrip: id => deleteDoc(doc(tripsCol(), id)),

    async aiJson(prompt, model) {
      if (!ai) ai = getAI(app, { backend: new GoogleAIBackend() });
      const m = getGenerativeModel(ai, {
        model: model || cfg.aiModel || 'gemini-2.5-flash',
        generationConfig: { responseMimeType: 'application/json', responseSchema: PLAN, temperature: 0.4 }
      });
      const res = await m.generateContent(prompt);
      const text = res.response.text();
      if (!text) throw new Error('AI কোনো উত্তর দেয়নি');
      return JSON.parse(text);
    }
  };
}
