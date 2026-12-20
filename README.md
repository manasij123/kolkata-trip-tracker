# Travel Manager

যেকোনো জায়গার ট্রিপ বানানোর ওয়েব অ্যাপ। লিংক: https://manasij123.github.io/kolkata-trip-tracker/

- **নতুন ট্রিপ:** নাম, শুরুর তারিখ আর কত দিনের ট্রিপ।
- **জায়গা যোগ:** নাম খুঁজে (Google Places, key না থাকলে OpenStreetMap) বা ম্যাপে ট্যাপ করে।
- **AI প্ল্যান (Gemini):** জায়গার ক্রম, দিন, সময়, কীভাবে যাবেন, কী করবেন, টিপস আর সাবধানবাণী।
- **আসল রাস্তা (Google Routes):** কোন বাস/মেট্রো/ট্রেন, কোথা থেকে উঠবেন, কোথায় নামবেন।
- **লাইভ GPS:** কোনো সবুজ জায়গার কাছে (ডিফল্ট ৩০০ মিটার) পৌঁছালে সেটি নিজে থেকেই লাল হয়ে যায়। ট্র্যাকিংয়ের সময় স্ক্রিন জেগে থাকে।
- **লগইন ও সিঙ্ক (Firebase):** Google দিয়ে লগইন করলে ট্রিপ অ্যাকাউন্টে সেভ হয়, যেকোনো ডিভাইসে একই প্ল্যান। ইন্টারনেট না থাকলেও চলে, পরে আপলোড হয়।
- **শেয়ার লিংক:** 🔗 দিয়ে ট্রিপের লিংক, বন্ধু লগইন ছাড়াই প্ল্যান, কোথায় পৌঁছানো হলো আর (চাইলে) লাইভ লোকেশন দেখবে। যেকোনো সময় লিংক বন্ধ করা যায়।
- **PDF / WhatsApp:** প্ল্যান WhatsApp-এ পাঠানো বা প্রিন্ট → "Save as PDF"।
- **বন্ধুদের সাথে ট্রিপ:** 👥 দিয়ে বন্ধুর ইমেল যোগ করলে দুজনে একই প্ল্যান দেখবে ও বদলাবে, ম্যাপে কে কোথায় দেখাবে, কেউ পিছিয়ে পড়লে জানাবে। ছবি প্রত্যেকের নিজের থাকে।
- **অ্যাপের মতো install (PWA):** 📲 বা ব্রাউজারের "Add to Home screen"; নেট না থাকলেও অ্যাপ খোলে।
- **ভয়েস নির্দেশ:** 🔊 চালু করলে "২০০ মিটার পরে বাঁ দিকে ঘুরুন" বলে দেয় (ফোনে Bangla text-to-speech ভয়েস লাগবে)।
- **English / বাংলা:** উপরের বোতাম দিয়ে ভাষা বদলানো; নিজের লেখা নাম/নোট যেমন লেখা তেমনই থাকে।
- সেটিংস থেকে ব্যাকআপ কপি করা যায়।

## সেটআপ (`config.js`)

`config.js`-এ Firebase-এর web config আর Google Maps browser key থাকে। দুটোই পাবলিক হওয়ার জন্যই তৈরি; সুরক্ষা আসে নিয়ম আর restriction থেকে:

- **কে ঢুকতে পারবে:** Firestore-এ `access/allowed` ডকুমেন্টের `emails` লিস্ট। নিয়ম আছে `firestore.rules`-এ; প্রত্যেকে শুধু নিজের `users/{uid}/trips` পড়তে-লিখতে পারে; বন্ধুদের ট্রিপ `groups/{id}`-এ (শুধু `members`-রা), শেয়ার লিংক `shares/{id}`-এ (লিংক জানলে যে কেউ পড়তে পারে, লিখতে পারে শুধু মালিক)। নিয়ম বদলালে Firebase console → Firestore → Rules-এ `firestore.rules` পেস্ট করে Publish করতে হয়।
- **AI:** Firebase AI Logic (Gemini Developer API) দিয়ে চলে, কোডে কোনো Gemini key নেই।
- **Maps key:** Website restriction `https://manasij123.github.io/*` আর API restriction (Maps JavaScript, Places (New), Routes)।
- **Firebase-এর browser key:** restriction দিলে `https://manasij123.github.io/*` আর `https://<project-id>.firebaseapp.com/*` দুটোই রাখতে হবে।

`config.js`-এ `firebase.apiKey` ফাঁকা থাকলে অ্যাপ আগের মতো লগইন ছাড়া চলে, তখন key ⚙️ সেটিংসে বসাতে হয় আর ট্রিপ শুধু ওই ব্রাউজারে থাকে।

`vendor/leaflet.*` হলো Leaflet 1.9.4 (লাইসেন্স: `vendor/LEAFLET-LICENSE`)। `vendor/firebase.js` হলো Firebase JS SDK 13.5.1-এর bundle (Apache 2.0, `vendor/FIREBASE-NOTICE.txt`)। Google key না থাকলে ম্যাপ: © OpenStreetMap contributors।
