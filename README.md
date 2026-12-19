# ভ্রমণ সঙ্গী: ট্রিপ প্ল্যানার ও লাইভ ট্র্যাকার

যেকোনো জায়গার ট্রিপ বানানোর ওয়েব অ্যাপ। লিংক: https://manasij123.github.io/kolkata-trip-tracker/

- **নতুন ট্রিপ:** নাম, শুরুর তারিখ আর কত দিনের ট্রিপ।
- **জায়গা যোগ:** নাম খুঁজে (Google Places, key না থাকলে OpenStreetMap) বা ম্যাপে ট্যাপ করে।
- **AI প্ল্যান (Gemini):** জায়গার ক্রম, দিন, সময়, কীভাবে যাবেন, কী করবেন, টিপস আর সাবধানবাণী।
- **আসল রাস্তা (Google Routes):** কোন বাস/মেট্রো/ট্রেন, কোথা থেকে উঠবেন, কোথায় নামবেন।
- **লাইভ GPS:** কোনো সবুজ জায়গার কাছে (ডিফল্ট ৩০০ মিটার) পৌঁছালে সেটি নিজে থেকেই লাল হয়ে যায়। ট্র্যাকিংয়ের সময় স্ক্রিন জেগে থাকে।
- **লগইন ও সিঙ্ক (Firebase):** Google দিয়ে লগইন করলে ট্রিপ অ্যাকাউন্টে সেভ হয়, যেকোনো ডিভাইসে একই প্ল্যান। ইন্টারনেট না থাকলেও চলে, পরে আপলোড হয়।
- সেটিংস থেকে ব্যাকআপ কপি করা যায়।

## সেটআপ (`config.js`)

`config.js`-এ Firebase-এর web config আর Google Maps browser key থাকে। দুটোই পাবলিক হওয়ার জন্যই তৈরি; সুরক্ষা আসে নিয়ম আর restriction থেকে:

- **কে ঢুকতে পারবে:** Firestore-এ `access/allowed` ডকুমেন্টের `emails` লিস্ট। নিয়ম আছে `firestore.rules`-এ; প্রত্যেকে শুধু নিজের `users/{uid}/trips` পড়তে-লিখতে পারে।
- **AI:** Firebase AI Logic (Gemini Developer API) দিয়ে চলে, কোডে কোনো Gemini key নেই।
- **Maps key:** Website restriction `https://manasij123.github.io/*` আর API restriction (Maps JavaScript, Places (New), Routes)।
- **Firebase-এর browser key:** restriction দিলে `https://manasij123.github.io/*` আর `https://<project-id>.firebaseapp.com/*` দুটোই রাখতে হবে।

`config.js`-এ `firebase.apiKey` ফাঁকা থাকলে অ্যাপ আগের মতো লগইন ছাড়া চলে, তখন key ⚙️ সেটিংসে বসাতে হয় আর ট্রিপ শুধু ওই ব্রাউজারে থাকে।

`vendor/leaflet.*` হলো Leaflet 1.9.4 (লাইসেন্স: `vendor/LEAFLET-LICENSE`)। `vendor/firebase.js` হলো Firebase JS SDK 13.5.1-এর bundle (Apache 2.0, `vendor/FIREBASE-NOTICE.txt`)। Google key না থাকলে ম্যাপ: © OpenStreetMap contributors।
