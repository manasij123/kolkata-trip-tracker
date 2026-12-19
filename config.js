// App settings shared by every device. Everything here is public by design:
// - firebase: the web app config from Firebase console (identifies the project, it is not a password).
//   Who may log in is decided by the Firestore rules (firestore.rules) and the access/allowed list.
// - mapsKey: Google Maps browser key. Keep it restricted to https://manasij123.github.io/* in Google Cloud.
// The Gemini key is NOT here: AI plans go through Firebase AI Logic, so no Gemini key is in the code.
// Leave firebase.apiKey empty to run the app without login (trips stay only on that device).
window.APP_CONFIG = {
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: ''
  },
  mapsKey: '',
  aiModel: 'gemini-2.5-flash'
};
