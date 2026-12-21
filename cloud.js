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
  const myEmail = () => (auth.currentUser?.email || '').toLowerCase();

  // Trips shared with friends live in groups/{tripId}: members (emails) can all read and change them
  const groupRef = id => doc(fs, 'groups', id);
  const groupsQuery = () => query(collection(fs, 'groups'), where('members', 'array-contains', myEmail()));
  const GROUP_ONLY = ['group', 'owner', 'members', 'crew'];
  const groupData = t => JSON.stringify(Object.fromEntries(Object.entries(t).filter(([k]) => !GROUP_ONLY.includes(k))));
  const fromGroup = d => {
    const x = d.data();
    try {
      const t = JSON.parse(x.data);
      return Object.assign(t, { group: d.id, owner: x.owner, members: x.members || [], crew: x.crew || [] });
    } catch (e) { return null; }
  };
  const changesOf = (snap, src, from) => snap.docChanges()
    .filter(c => !c.doc.metadata.hasPendingWrites)
    .map(c => ({ type: c.type, id: c.doc.id, src, trip: c.type === 'removed' ? null : from(c.doc) }));

  // The app writes its answer formats as plain JSON schemas; the SDK wants Schema objects
  const toSchema = j => {
    const t = String(j.type).toLowerCase();
    if (t === 'object') return Schema.object({ properties: Object.fromEntries(Object.entries(j.properties || {}).map(([k, v]) => [k, toSchema(v)])) });
    if (t === 'array') return Schema.array({ items: toSchema(j.items) });
    if (t === 'integer') return Schema.integer();
    if (t === 'number') return Schema.number();
    if (t === 'boolean') return Schema.boolean();
    return Schema.string();
  };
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
        const changes = changesOf(snap, 'u', fromDoc);
        if (changes.length) cb(changes);
      }, onError);
    },

    // ---- Trips together with friends ----
    get email() { return myEmail(); },
    async loadGroups() {
      const snap = await getDocs(groupsQuery());
      return snap.docs.map(fromGroup).filter(Boolean);
    },
    watchGroups(cb, onError) {
      return onSnapshot(groupsQuery(), snap => {
        const changes = changesOf(snap, 'g', fromGroup);
        if (changes.length) cb(changes);
      }, onError);
    },
    createGroup: t => setDoc(groupRef(t.id), { owner: t.owner, members: t.members, crew: t.crew, data: groupData(t), updatedAt: serverTimestamp() }),
    putGroupTrip: t => setDoc(groupRef(t.id), { data: groupData(t), updatedAt: serverTimestamp() }, { merge: true }),
    setGroupMembers: (id, members, crew) => setDoc(groupRef(id), { members, crew }, { merge: true }),
    async removeGroup(id) {
      const live = await getDocs(collection(groupRef(id), 'live')).catch(() => null);
      if (live) await Promise.all(live.docs.map(d => deleteDoc(d.ref).catch(() => {})));
      await deleteDoc(groupRef(id));
    },
    // Where each member is right now
    putLive: (id, p) => setDoc(doc(fs, 'groups', id, 'live', auth.currentUser.uid), {
      email: myEmail(), name: auth.currentUser.displayName || myEmail(), lat: p.lat, lng: p.lng, at: Date.now()
    }),
    watchLive: (id, cb, onError) => onSnapshot(collection(groupRef(id), 'live'), s => cb(s.docs.map(d => ({ uid: d.id, ...d.data() }))), onError),

    // ---- Share links: anyone with the link can read, only the maker can change ----
    putShare: (id, fields) => setDoc(doc(fs, 'shares', id), { ...fields, owner: auth.currentUser.uid, updatedAt: serverTimestamp() }, { merge: true }),
    removeShare: id => deleteDoc(doc(fs, 'shares', id)),
    watchShare: (id, cb, onError) => onSnapshot(doc(fs, 'shares', id), s => cb(s.exists() ? s.data() : null), onError),
    // The AI chat: one document, so it is the same on every device
    putChat: data => setDoc(doc(fs, 'users', auth.currentUser.uid, 'chats', 'main'), { data, updatedAt: serverTimestamp() }),
    watchChat: (cb, onError) => onSnapshot(doc(fs, 'users', auth.currentUser.uid, 'chats', 'main'), s => {
      if (s.metadata.hasPendingWrites) return;
      let v = null;
      try { v = s.exists() ? JSON.parse(s.data().data) : null; } catch (e) {}
      cb(v);
    }, onError),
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

    // Google retires model names over time and a model is sometimes overloaded: try the configured one (twice when busy),
    // then the fallbacks. Only a retired model is replaced for good; a busy one is tried first again next time.
    async withModel(model, run) {
      if (!ai) ai = getAI(app, { backend: new GoogleAIBackend() });
      let saved = null;
      try { saved = localStorage.getItem('trip-planner-ai-model'); } catch (e) {}
      const names = [...new Set([saved, model || cfg.aiModel, ...(cfg.aiFallbackModels || []), 'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest'].filter(Boolean))];
      const busy = m => /\[(429|500|503)|overloaded|RESOURCE_EXHAUSTED|UNAVAILABLE|try again later/i.test(m);
      let last = null, wasBusy = false;
      for (const name of names) {
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const out = await run(name);
            if (!wasBusy) { try { localStorage.setItem('trip-planner-ai-model', name); } catch (e) {} }
            return out;
          } catch (e) {
            last = e;
            const msg = String(e?.message || '');
            if (busy(msg)) {
              wasBusy = true;
              if (attempt === 0) { await new Promise(r => setTimeout(r, 1500)); continue; }
              break;
            }
            if (!/\[404|no longer available|not found|is not supported/i.test(msg)) throw e;
            if (saved === name) { try { localStorage.removeItem('trip-planner-ai-model'); } catch (x) {} }
            break;
          }
        }
      }
      if (wasBusy) throw new Error('Gemini এখন খুব ব্যস্ত, এক-দুই মিনিট পরে আবার চেষ্টা করুন।');
      throw last;
    },
    // An answer in a fixed JSON shape
    aiJson(prompt, model, schema) {
      return this.withModel(model, async name => {
        const m = getGenerativeModel(ai, { model: name, generationConfig: { responseMimeType: 'application/json', responseSchema: toSchema(schema), temperature: 0.3 } });
        const text = (await m.generateContent(prompt)).response.text();
        if (!text) throw new Error('AI কোনো উত্তর দেয়নি');
        return JSON.parse(text);
      });
    },
    // A chat reply that arrives piece by piece: onText(all text so far); stop() → true ends it early
    aiChatStream(contents, system, model, onText, stop) {
      return this.withModel(model, async name => {
        const m = getGenerativeModel(ai, { model: name, systemInstruction: system, generationConfig: { temperature: 0.6 } });
        const res = await m.generateContentStream({ contents });
        let acc = '';
        for await (const chunk of res.stream) {
          let piece = '';
          try { piece = chunk.text(); } catch (e) {}
          if (piece) { acc += piece; onText(acc); }
          if (stop?.()) break;
        }
        if (!acc) throw new Error('AI কোনো উত্তর দেয়নি');
        return acc;
      });
    },
    // A chat reply: contents = [{ role: 'user' | 'model', parts: [{ text }] }]
    aiChat(contents, system, model) {
      return this.withModel(model, async name => {
        const m = getGenerativeModel(ai, { model: name, systemInstruction: system, generationConfig: { temperature: 0.6 } });
        const text = (await m.generateContent({ contents })).response.text();
        if (!text) throw new Error('AI কোনো উত্তর দেয়নি');
        return text;
      });
    }
  };
}
