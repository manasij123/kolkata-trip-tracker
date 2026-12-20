// App settings shared by every device. Everything here is public by design:
// - firebase: the web app config from Firebase console (identifies the project, it is not a password).
//   Who may log in is decided by the Firestore rules (firestore.rules) and the access/allowed list.
// - mapsKey: Google Maps browser key. Keep it restricted to https://manasij123.github.io/* in Google Cloud.
// The Gemini key is NOT here: AI plans go through Firebase AI Logic, so no Gemini key is in the code.
// Leave firebase.apiKey empty to run the app without login (trips stay only on that device).
window.APP_CONFIG = {
  firebase: {
    apiKey: 'AIzaSyD14fhf3GWplTqJq-1Q3o5xYmNptYB-g5U',
    authDomain: 'travelmanager20122026.firebaseapp.com',
    projectId: 'travelmanager20122026',
    storageBucket: 'travelmanager20122026.firebasestorage.app',
    messagingSenderId: '583458848462',
    appId: '1:583458848462:web:d4a647e2080c0b710a1a9f'
  },
  // Site key registered in Firebase App Check (public). Empty = App Check off.
  // appCheckEnterprise: true for a Fraud Defense (reCAPTCHA Enterprise) key, false for a classic reCAPTCHA v3 key.
  appCheckSiteKey: '6LcAQkwuAAAAAHO2LGimpW049u80wfa5xhLT54OG',
  appCheckEnterprise: true,
  mapsKey: 'AIzaSyDBg1yMQOiN3iR9c0r7GjUC373IfqxUWHk',
  aiModel: 'gemini-3.5-flash',
  aiFallbackModels: ['gemini-3.5-flash-lite', 'gemini-flash-latest']
};
