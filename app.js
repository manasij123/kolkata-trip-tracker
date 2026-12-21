'use strict';
{
  // ---------- Small helpers ----------
  const $ = s => document.querySelector(s);
  // App language: Bangla (default) or English, chosen with the header button
  const LANG = (() => { try { return JSON.parse(localStorage.getItem('trip-planner-settings-v1'))?.lang === 'en' ? 'en' : 'bn'; } catch (e) { return 'bn'; } })();
  const LOCALE = LANG === 'en' ? 'en-IN' : 'bn-IN';
  let trText = x => x;           // turns Bangla UI text into English when English is chosen (set up near the end)
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bn = n => LANG === 'en' ? String(n) : String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const secs = s => parseInt(s, 10) || 0;
  const mins = sec => { const m = Math.max(1, Math.round(sec / 60)); return m < 60 ? `${bn(m)} মিনিট` : `${bn(Math.floor(m / 60))} ঘণ্টা ${m % 60 ? bn(m % 60) + ' মিনিট' : ''}`; };
  const fmtDate = s => s ? new Date(s + 'T00:00').toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'তারিখ ঠিক হয়নি';
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  function distM(a, b) {
    const R = 6371000, r = d => d * Math.PI / 180;
    const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }
  const distText = m => m < 1000 ? `${bn(Math.round(m))} মিটার` : `${bn((m / 1000).toFixed(1))} কিমি`;

  function gmapsUrl(to, from, mode) {
    const tm = { WALK: 'walking', DRIVE: 'driving' }[mode || settings.travelMode] || 'transit';
    let u = `https://www.google.com/maps/dir/?api=1&travelmode=${tm}&destination=` + encodeURIComponent(`${to.lat},${to.lng}`);
    if (from) u += '&origin=' + encodeURIComponent(`${from.lat},${from.lng}`);
    return u;
  }

  // ---------- Starting data: the two Kolkata trips planned earlier ----------
  function seedTrips() {
    const s = (name, address, lat, lng, done, plan) => ({ id: uid(), name, address, lat, lng, done, plan });
    return [
      {
        id: 'kolkata1', name: 'কলকাতা ট্যুর ১', startDate: '2026-12-16', days: 1, status: 'done', createdAt: Date.now(),
        plan: { summary: 'দমদম (পূর্ব সিঁথি) থেকে সকাল ৭:১৫-এ বেরিয়ে ব্লু লাইন মেট্রো ধরে উত্তর থেকে দক্ষিণে ঘোরা।', warnings: '' },
        stops: [
          s('দক্ষিণেশ্বর কালী মন্দির', 'দক্ষিণেশ্বর, কলকাতা', 22.6548, 88.3577, true, { day: 1, arrive: '07:45', stayMinutes: 105, howToReach: 'দমদম থেকে উত্তরমুখী ব্লু লাইন মেট্রোতে শেষ স্টেশন দক্ষিণেশ্বর।', whatToDo: 'মা ভবতারিণীর দর্শন ও গঙ্গার ঘাট।', tips: 'মন্দির সকাল ৬:৩০–১২:৩০ খোলা।' }),
          s('শোভাবাজার রাজবাড়ি', 'রাজা নবকৃষ্ণ স্ট্রিট, কলকাতা', 22.5961, 88.3653, true, { day: 1, arrive: '10:00', stayMinutes: 75, howToReach: 'দক্ষিণমুখী মেট্রোতে শোভাবাজার সুতানুটি, তারপর ৫–৭ মিনিট হাঁটা।', whatToDo: 'ঠাকুরদালান, নাটমন্দির ও পুরনো স্থাপত্য।', tips: '' }),
          s('জোড়াসাঁকো ঠাকুরবাড়ি', 'রবীন্দ্র সরণি, কলকাতা', 22.5851, 88.3592, true, { day: 1, arrive: '11:30', stayMinutes: 90, howToReach: 'গিরিশ পার্ক মেট্রো থেকে রবীন্দ্র সরণি ধরে ৫ মিনিট হাঁটা।', whatToDo: 'কবিগুরুর জন্মভিটা ও মিউজিয়াম।', tips: 'সোমবার বন্ধ। ভেতরে জুতো খুলে ঢুকতে হয়, ছবি তোলা নিষেধ।' }),
          s('প্রিন্সেপ ঘাট', 'স্ট্র্যান্ড রোড, কলকাতা', 22.5567, 88.3324, true, { day: 1, arrive: '16:45', stayMinutes: 120, howToReach: 'এসপ্ল্যানেড বা ময়দান মেট্রো থেকে অটো, বাস বা ক্যাব।', whatToDo: 'সূর্যাস্ত, বিদ্যাসাগর সেতুর আলো ও সন্ধ্যার চা।', tips: '' })
        ]
      },
      {
        id: 'kolkata2', name: 'কলকাতা ট্যুর ২', startDate: '', days: 1, status: 'planning', createdAt: Date.now(),
        plan: { summary: 'দমদম থেকে সকাল ৯:৩০-এ বেরিয়ে ব্লু লাইন মেট্রোতে কলেজ স্ট্রিট থেকে দক্ষিণ কলকাতা।', warnings: 'ভারতীয় জাদুঘর সোমবার বন্ধ।' },
        stops: [
          s('কলেজ স্ট্রিট ও কফি হাউস', 'কলেজ স্ট্রিট, কলকাতা', 22.5761, 88.3639, false, { day: 1, arrive: '10:00', stayMinutes: 90, howToReach: 'দমদম থেকে ব্লু লাইন মেট্রোতে মহাত্মা গান্ধী রোড, তারপর ৭–৮ মিনিট হাঁটা।', whatToDo: 'বইপাড়া, প্রেসিডেন্সি ক্যাম্পাস, কফি হাউসে জলখাবার।', tips: '' }),
          s('ভারতীয় জাদুঘর', 'পার্ক স্ট্রিট, কলকাতা', 22.5579, 88.3511, false, { day: 1, arrive: '11:45', stayMinutes: 105, howToReach: 'MG Road থেকে মেট্রোতে পার্ক স্ট্রিট।', whatToDo: 'মমি গ্যালারি, প্রত্নতত্ত্ব ও ভাস্কর্য।', tips: 'সোমবার বন্ধ। লাঞ্চ পার্ক স্ট্রিটে।' }),
          s('সেন্ট পলস ক্যাথেড্রাল ও নন্দন', 'ক্যাথেড্রাল রোড, কলকাতা', 22.5419, 88.3471, false, { day: 1, arrive: '14:30', stayMinutes: 90, howToReach: 'পার্ক স্ট্রিট থেকে ১ স্টপ রবীন্দ্র সদন।', whatToDo: 'গথিক চার্চ, নন্দন ও অ্যাকাডেমি অফ ফাইন আর্টস।', tips: '' }),
          s('কালীঘাট মন্দির', 'কালীঘাট, কলকাতা', 22.5198, 88.3426, false, { day: 1, arrive: '16:45', stayMinutes: 75, howToReach: 'রবীন্দ্র সদন থেকে মেট্রোতে কালীঘাট, তারপর ৫–৭ মিনিট হাঁটা।', whatToDo: 'মন্দির দর্শন।', tips: '' })
        ]
      }
    ];
  }

  // ---------- State ----------
  const DATA_KEY = 'trip-planner-v1', SET_KEY = 'trip-planner-settings-v1';
  const settings = Object.assign({ mapsKey: '', geminiKey: '', model: 'gemini-flash-latest', radius: 300, travelMode: 'AUTO', voice: false, lang: 'bn' }, read(SET_KEY) || {});
  // Shared app config (config.js): with a Firebase config you log in and trips live in your account.
  const CFG = window.APP_CONFIG || {};
  const CLOUD_ON = !!(CFG.firebase && CFG.firebase.apiKey);
  const mapsKey = () => CFG.mapsKey || settings.mapsKey;
  const aiReady = () => CLOUD_ON || !!settings.geminiKey;
  let cloud = null, ready = !CLOUD_ON, cacheKey = DATA_KEY, synced = new Map(), syncTimer = null, unwatch = null, unwatchGroups = null;
  let deferredUser = null, userDeferred = false;   // a share link opened first: login waits until you leave it
  let db = CLOUD_ON ? { trips: [] } : read(DATA_KEY);
  if (!db || !Array.isArray(db.trips)) db = { trips: seedTrips() };
  const stampBase = new Map();    // last saved copy of each trip with friends, to see what changed on this phone
  let userCache = { at: 0, list: [] }, shareTrip = null;   // your own words (names, notes) are never translated
  const save = () => {
    userCache.at = 0;
    for (const t of db.trips) if (t.group) stamp(t);
    write(cacheKey, db);
    if (cloud?.user && ready) { clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 700); }
  };
  let tripId = null;            // trip on screen
  let liveTripId = null;        // trip being tracked
  let watchId = null, demoTimer = null, wakeLock = null;
  let lastPos = null, followMe = false, tapAdd = false, nextShownId = null, nextRouted = false;
  let fixStartPending = false, planTimer = null;
  const routeCache = {};
  const trip = () => db.trips.find(t => t.id === tripId);
  const liveTrip = () => db.trips.find(t => t.id === liveTripId);
  const nextStop = t => t?.stops.find(s => !s.done);

  // ---------- Toast ----------
  let toastTimer;
  function toast(msg, tone = '') {
    const el = $('#toast');
    el.textContent = msg;
    el.className = 'toast ' + tone;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 5000);
  }

  // ---------- Intro video and loading circle ----------
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function endSplash() {
    const s = $('#splash');
    if (s.hidden || s.classList.contains('out')) return;
    s.classList.add('out');
    try { sessionStorage.setItem('introSeen', '1'); } catch (e) {}
    setTimeout(() => { s.hidden = true; $('#splashVideo').pause(); }, 500);
  }
  function startSplash() {
    const s = $('#splash'), v = $('#splashVideo');
    let seen = false;
    try { seen = sessionStorage.getItem('introSeen') === '1'; } catch (e) {}
    if (seen || reduceMotion) { s.hidden = true; return; }
    v.addEventListener('ended', endSplash);
    $('#splashSkip').addEventListener('click', endSplash);
    const p = v.play();
    if (p) p.catch(endSplash);      // autoplay refused: go straight to the app
    setTimeout(endSplash, 12000);   // never keep anyone waiting if the video stalls
  }

  let loaderCount = 0;
  function showLoader(text, sub) {
    $('#loaderText').textContent = text || 'লোড হচ্ছে…';
    $('#loaderSub').textContent = sub || '';
    $('#loader').hidden = false;
    loaderCount++;
    if (!reduceMotion) { const v = $('#loaderVideo'); v.preload = 'auto'; v.play().catch(() => {}); }
  }
  function hideLoader() {
    loaderCount = Math.max(0, loaderCount - 1);
    if (loaderCount) return;
    $('#loader').hidden = true;
    $('#loaderVideo').pause();
  }

  // ---------- Map (Google if a key is set, otherwise OpenStreetMap) ----------
  function loadGoogle() {
    return new Promise((resolve, reject) => {
      if (window.google?.maps?.importLibrary) return resolve();
      window.__gmReady = () => resolve();
      window.gm_authFailure = () => toast('Google Maps key কাজ করছে না। সেটিংসে key আর তার restriction দেখুন।', 'bad');
      const sc = document.createElement('script');
      sc.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(mapsKey())}&v=weekly&loading=async&language=${LANG}&region=IN&callback=__gmReady`;
      sc.async = true;
      sc.onerror = () => reject(new Error('Google Maps লোড হয়নি'));
      document.head.appendChild(sc);
      setTimeout(() => reject(new Error('timeout')), 15000);
    });
  }

  function makePinClass(OverlayView) {
    return class extends OverlayView {
      constructor(pos, html, onClick) {
        super();
        this.pos = pos;
        this.div = document.createElement('div');
        this.div.className = 'gpin';
        this.div.innerHTML = html;
        if (onClick) this.div.addEventListener('click', onClick);
      }
      onAdd() {
        OverlayView.preventMapHitsAndGesturesFrom(this.div);
        this.getPanes().overlayMouseTarget.appendChild(this.div);
      }
      draw() {
        const p = this.getProjection()?.fromLatLngToDivPixel(this.pos);
        if (p) { this.div.style.left = p.x + 'px'; this.div.style.top = p.y + 'px'; }
      }
      onRemove() { this.div.remove(); }
      move(pos) { this.pos = pos; this.draw(); }
    };
  }

  const MapView = {
    kind: null, map: null, G: null, pins: [], me: null, line: null, routeLine: null,
    async init() {
      if (this.map || this.kind === 'none') return;
      const el = $('#map');
      if (mapsKey()) {
        showLoader('ম্যাপ লোড হচ্ছে…');
        try {
          await loadGoogle();
          const { Map, Polyline, OverlayView } = await google.maps.importLibrary('maps');
          const { LatLng, LatLngBounds } = await google.maps.importLibrary('core');
          this.G = { Polyline, LatLng, LatLngBounds, Pin: makePinClass(OverlayView) };
          this.map = new Map(el, { center: { lat: 22.57, lng: 88.36 }, zoom: 12, mapTypeControl: true, streetViewControl: true, fullscreenControl: true, clickableIcons: false, gestureHandling: 'greedy' });
          this.map.addListener('click', e => onMapTap(e.latLng.lat(), e.latLng.lng()));
          this.kind = 'g';
          return;
        } catch (e) {
          toast('Google Maps লোড হয়নি, OpenStreetMap দেখানো হচ্ছে। সেটিংসে key দেখুন।', 'bad');
        } finally {
          hideLoader();
        }
      }
      if (typeof L === 'undefined') { el.innerHTML = '<p class="muted" style="padding:16px">ম্যাপ লোড হয়নি।</p>'; this.kind = 'none'; return; }
      this.map = L.map(el).setView([22.57, 88.36], 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors', maxZoom: 19 }).addTo(this.map);
      this.map.on('click', e => onMapTap(e.latlng.lat, e.latlng.lng));
      this.kind = 'l';
    },
    pin(lat, lng, html, onClick, size) {
      if (this.kind === 'g') { const p = new this.G.Pin(new this.G.LatLng(lat, lng), html, onClick); p.setMap(this.map); return p; }
      const m = L.marker([lat, lng], { icon: L.divIcon({ className: 'pin-l', html, iconSize: size || (html.includes('start-pin') ? [64, 26] : [30, 30]) }) }).addTo(this.map);
      if (onClick) m.on('click', onClick);
      return m;
    },
    drop(o) { if (o) this.kind === 'g' ? o.setMap(null) : o.remove(); },
    polyline(pts, style) {
      if (this.kind === 'g') return new this.G.Polyline({ map: this.map, path: pts, strokeColor: style.color, strokeOpacity: style.dash ? 0 : 0.85, strokeWeight: style.weight, icons: style.dash ? [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.7, scale: 3 }, offset: '0', repeat: '14px' }] : [] });
      return L.polyline(pts.map(p => [p.lat, p.lng]), { color: style.color, weight: style.weight, dashArray: style.dash ? '6 8' : null, opacity: 0.85 }).addTo(this.map);
    },
    // Friends (trip together) or the person who shared the link
    setOthers(list) {
      if (!this.map) return;
      (this.others || []).forEach(p => this.drop(p));
      this.others = (list || []).map(o => this.pin(o.lat, o.lng,
        `<div class="buddy${o.stale ? ' stale' : ''}"><b>${esc((o.label || '?').slice(0, 1).toUpperCase())}</b><span>${esc(o.label || '')}</span></div>`, null, [34, 34]));
    },
    // Orange line: where you actually went
    setTrack(pts) {
      if (!this.map) return;
      this.drop(this.trackLine);
      this.trackLine = pts?.length > 1 ? this.polyline(pts.map(p => ({ lat: p[0], lng: p[1] })), { color: '#f26b1d', weight: 4 }) : null;
    },
    setStops(stops, start) {
      if (!this.map) return;
      this.pins.forEach(p => this.drop(p));
      this.drop(this.line);
      this.drop(this.startPin);
      this.startPin = start ? this.pin(start.lat, start.lng, `<div class="start-pin">🏠 শুরু</div>`) : null;
      const nx = stops.find(s => !s.done);
      this.pins = stops.map((s, i) => this.pin(s.lat, s.lng, `<div class="pin ${s.done ? 'done' : 'todo'}${s === nx ? ' next' : ''}">${bn(i + 1)}</div>`, () => focusStop(s.id)));
      const pts = (start ? [start] : []).concat(stops).map(s => ({ lat: s.lat, lng: s.lng }));
      this.line = pts.length > 1 ? this.polyline(pts, { color: '#5b6873', weight: 3, dash: true }) : null;
    },
    setMe(lat, lng, heading) {
      if (!this.map) return;
      if (!this.me) this.me = this.pin(lat, lng, '<div class="me"><i></i></div>');
      else if (this.kind === 'g') this.me.move(new this.G.LatLng(lat, lng));
      else this.me.setLatLng([lat, lng]);
      const el = (this.kind === 'g' ? this.me.div : this.me.getElement?.())?.querySelector('.me');
      if (el && heading != null) { el.classList.add('dir'); el.style.setProperty('--hd', heading + 'deg'); }
    },
    // Blue = road still to go, grey = road already walked
    setRoute(pts, donePts) {
      if (!this.map) return;
      this.drop(this.routeLine); this.drop(this.doneLine);
      this.doneLine = donePts?.length > 1 ? this.polyline(donePts, { color: '#8a94a6', weight: 6 }) : null;
      this.routeLine = pts?.length ? this.polyline(pts, { color: '#1a56db', weight: 6 }) : null;
    },
    updateRoute(pts, donePts) {
      if (!this.map || !this.routeLine) return this.setRoute(pts, donePts);
      if (this.kind === 'g') {
        this.routeLine.setPath(pts);
        if (this.doneLine) this.doneLine.setPath(donePts); else if (donePts.length > 1) this.doneLine = this.polyline(donePts, { color: '#8a94a6', weight: 6 });
      } else {
        this.routeLine.setLatLngs(pts.map(p => [p.lat, p.lng]));
        if (this.doneLine) this.doneLine.setLatLngs(donePts.map(p => [p.lat, p.lng])); else if (donePts.length > 1) this.doneLine = this.polyline(donePts, { color: '#8a94a6', weight: 6 });
      }
    },
    onDrag(cb) {
      if (!this.map) return;
      if (this.kind === 'g') this.map.addListener('dragstart', cb); else this.map.on('dragstart', cb);
    },
    panTo(lat, lng, zoom) {
      if (!this.map) return;
      if (this.kind === 'g') { this.map.panTo({ lat, lng }); if (zoom) this.map.setZoom(zoom); }
      else this.map.setView([lat, lng], zoom || this.map.getZoom());
    },
    fit(list) {
      const points = list.map(p => ({ lat: p.lat, lng: p.lng }));
      if (!this.map || !points.length) return;
      if (points.length === 1) return this.panTo(points[0].lat, points[0].lng, 15);
      if (this.kind === 'g') { const b = new this.G.LatLngBounds(); points.forEach(p => b.extend(p)); this.map.fitBounds(b, 40); }
      else this.map.fitBounds(points.map(p => [p.lat, p.lng]), { padding: [30, 30] });
    },
    center() {
      if (!this.map) return null;
      const c = this.map.getCenter();
      return this.kind === 'g' ? { lat: c.lat(), lng: c.lng() } : { lat: c.lat, lng: c.lng };
    },
    resize() { if (this.kind === 'l') this.map.invalidateSize(); }
  };

  // ---------- Place search ----------
  // opt.hours: also bring Google's opening hours; opt.radius: search around `near` within that many metres
  async function searchPlaces(q, near, opt = {}) {
    if (MapView.kind === 'g' || (!MapView.kind && mapsKey())) {
      try {
        await loadGoogle();
        const { Place } = await google.maps.importLibrary('places');
        const fields = ['displayName', 'formattedAddress', 'location'];
        if (opt.hours) fields.push('regularOpeningHours');
        const req = { textQuery: q, fields, maxResultCount: opt.max || 6, language: 'bn' };
        const t = trip(), c = near || (t?.stops.length ? t.stops[0] : null);
        if (c) req.locationBias = opt.radius ? { center: { lat: c.lat, lng: c.lng }, radius: opt.radius } : { lat: c.lat, lng: c.lng };
        const { places } = await Place.searchByText(req);
        return (places || []).map(p => ({ name: p.displayName, address: p.formattedAddress, lat: p.location.lat(), lng: p.location.lng(), gh: opt.hours ? ghOf(p.regularOpeningHours) : undefined }));
      } catch (e) { if (MapView.kind === 'g') throw e; }
    }
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=bn,en&q=' + encodeURIComponent(q));
    if (!r.ok) throw new Error('search ' + r.status);
    const j = await r.json();
    return j.map(x => ({ name: x.name || x.display_name.split(',')[0], address: x.display_name, lat: +x.lat, lng: +x.lon }));
  }

  // Google's weekly opening hours, kept small: week = Monday..Sunday lines, periods = [open [day,h,m], close [day,h,m]] (day 0 = Sunday)
  function ghOf(h) {
    if (!h?.weekdayDescriptions?.length) return null;
    return {
      week: h.weekdayDescriptions.slice(0, 7),
      periods: (h.periods || []).map(x => ({ o: [x.open?.day, x.open?.hour, x.open?.minute], c: x.close ? [x.close.day, x.close.hour, x.close.minute] : null })),
      at: Date.now()
    };
  }
  // Is the place open on the day (and at the time) you plan to be there?
  function hoursCheck(t, s) {
    const g = s.gh;
    if (!g?.week?.length) return null;
    const d = t.startDate ? dayDate(t, Math.max(1, +s.plan?.day || 1)) : null;
    if (!d) return { week: g.week };
    const wd = d.getDay(), line = g.week[(wd + 6) % 7] || '', ps = g.periods || [];
    if (!ps.length || (ps.length === 1 && !ps[0].c)) return { week: g.week, line };
    const todays = ps.filter(p => p.o[0] === wd);
    if (!todays.length) return { week: g.week, line, closed: true };
    const m = /^(\d{1,2}):(\d{2})/.exec(s.plan?.arrive || '');
    if (!m) return { week: g.week, line };
    const at = +m[1] * 60 + +m[2];
    const open = todays.some(p => {
      const o = p.o[1] * 60 + p.o[2], c = !p.c ? 1440 : (p.c[0] === wd ? p.c[1] * 60 + p.c[2] : 1440 + p.c[1] * 60 + p.c[2]);
      return at >= o && at < c;
    });
    return { week: g.week, line, late: !open };
  }
  const hoursWarn = (hc, p) => hc?.closed ? '⚠️ এই দিন বন্ধ!' : hc?.late ? `⚠️ ${p.arrive}-এ খোলা নাও থাকতে পারে` : '';

  // ---------- Direct locations: coordinates, Google Maps links, plus codes ----------
  const OLC = '23456789CFGHJMPQRVWX';
  const OLC_RES = [20, 1, 0.05, 0.0025, 0.000125];
  const validLL = (lat, lng) => Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

  // Centre of a full plus code such as 7MJCG8RW+W6
  function olcDecode(code) {
    code = code.replace('+', '').replace(/0+$/, '').toUpperCase();
    let lat = -90, lng = -180, h = 0, w = 0;
    const pairs = Math.min(code.length, 10);
    for (let i = 0; i < pairs; i += 2) {
      const r = OLC_RES[i / 2];
      lat += OLC.indexOf(code[i]) * r;
      lng += OLC.indexOf(code[i + 1]) * r;
      h = w = r;
    }
    for (let i = 10; i < code.length; i++) {
      const d = OLC.indexOf(code[i]);
      h /= 5; w /= 4;
      lat += Math.floor(d / 4) * h;
      lng += (d % 4) * w;
    }
    return { lat: lat + h / 2, lng: lng + w / 2 };
  }

  // First n characters of the plus code of a point
  function olcPrefix(lat, lng, n) {
    lat = Math.min(89.99999, Math.max(-90, lat)) + 90;
    lng = (((lng + 180) % 360) + 360) % 360;
    let out = '';
    for (let k = 0; k < n / 2; k++) {
      const r = OLC_RES[k], a = Math.floor(lat / r), b = Math.floor(lng / r);
      out += OLC[a] + OLC[b];
      lat -= a * r; lng -= b * r;
    }
    return out;
  }

  // A short plus code (G8RW+W6) becomes a full one using a nearby reference point
  function olcRecover(short, ref) {
    short = short.toUpperCase();
    const padLen = 8 - short.indexOf('+');
    if (padLen <= 0) return olcDecode(short);
    const res = Math.pow(20, 2 - padLen / 2), half = res / 2;
    const c = olcDecode(olcPrefix(ref.lat, ref.lng, padLen) + short);
    if (ref.lat + half < c.lat && c.lat - res >= -90) c.lat -= res;
    else if (ref.lat - half > c.lat && c.lat + res <= 90) c.lat += res;
    if (ref.lng + half < c.lng) c.lng -= res;
    else if (ref.lng - half > c.lng) c.lng += res;
    return c;
  }

  async function resolveDirect(q) {
    // Google Maps long links: !3dLAT!4dLNG is the place itself, @LAT,LNG is the map centre
    let m = q.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) ||
            q.match(/[?&](?:q|query|destination|ll)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i) ||
            q.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) ||
            q.match(/(?:^|[^\d.])(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/);
    if (m && validLL(+m[1], +m[2])) {
      const lat = +m[1], lng = +m[2];
      return { name: '', address: `${lat.toFixed(6)}, ${lng.toFixed(6)}`, lat, lng, needsName: true, kind: 'coords' };
    }
    const pc = q.match(/(?:^|\s)([23456789CFGHJMPQRVWX]{2,8}\+[23456789CFGHJMPQRVWX]{0,3})(?=$|[\s,])/i);
    if (!pc) return null;
    const code = pc[1].toUpperCase();
    let p;
    if (code.indexOf('+') === 8) p = olcDecode(code);
    else {
      // Reference point: the place name written after the code, else this trip's places, else where you are or the map
      const locality = q.slice(pc.index + pc[0].length).replace(/^[\s,]+/, '').trim();
      let ref = null;
      if (locality) { try { ref = (await searchPlaces(locality))[0] || null; } catch (e) {} }
      const t = trip();
      ref = ref || t?.stops[0] || lastPos || MapView.center();
      if (!ref) return null;
      p = olcRecover(code, ref);
    }
    return { name: '', address: `${code} · ${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`, lat: p.lat, lng: p.lng, needsName: true, kind: 'pluscode' };
  }

  // ---------- Google Routes (real directions) ----------
  const ROUTE_FIELDS = [
    'routes.duration', 'routes.distanceMeters', 'routes.polyline.encodedPolyline',
    'routes.legs.steps.travelMode', 'routes.legs.steps.staticDuration', 'routes.legs.steps.transitDetails',
    'routes.legs.steps.distanceMeters', 'routes.legs.steps.polyline.encodedPolyline', 'routes.legs.steps.navigationInstruction',
    'routes.travelAdvisory.transitFare'
  ].join(',');
  // Bus/train/metro fare when Google knows it
  const fareText = r => {
    const f = r?.travelAdvisory?.transitFare;
    if (!f?.currencyCode) return '';
    const v = (+f.units || 0) + (+f.nanos || 0) / 1e9;
    try { return new Intl.NumberFormat(LOCALE, { style: 'currency', currency: f.currencyCode, maximumFractionDigits: v % 1 ? 2 : 0 }).format(v); } catch (e) { return ''; }
  };

  // One way of travelling; null when Google has no route that way
  async function computeRoute(from, to, mode) {
    const key = `${mode}:${from.lat.toFixed(4)},${from.lng.toFixed(4)}>${to.lat.toFixed(4)},${to.lng.toFixed(4)}`;
    if (key in routeCache) return routeCache[key];
    const r = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': mapsKey(), 'X-Goog-FieldMask': ROUTE_FIELDS },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: from.lat, longitude: from.lng } } },
        destination: { location: { latLng: { latitude: to.lat, longitude: to.lng } } },
        travelMode: mode, languageCode: LANG, units: 'METRIC', computeAlternativeRoutes: mode === 'TRANSIT'
      })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error?.message || 'Routes API ' + r.status);
    let routes = j.routes || [];
    // A "transit" answer that is only walking is not a bus/train option
    if (mode === 'TRANSIT') routes = routes.filter(rt => (rt.legs?.[0]?.steps || []).some(st => st.travelMode === 'TRANSIT'));
    return (routeCache[key] = routes.length ? { mode, route: routes[0], routes } : null);
  }

  const MODE_INFO = { WALK: ['🚶', 'হেঁটে'], TRANSIT: ['🚌', 'বাস/ট্রেন/মেট্রো'], DRIVE: ['🛺', 'অটো/টোটো/ক্যাব'] };
  const driveLabel = m => m < 3000 ? 'রিকশা/টোটো/অটো' : 'অটো/ক্যাব';

  // Every sensible way to get there, and the one we suggest
  async function routeOptions(from, to) {
    const straight = distM(from, to);
    const want = [];
    if (straight < 6000) want.push('WALK');
    if (straight > 600) want.push('TRANSIT', 'DRIVE');
    const got = await Promise.all(want.map(m => computeRoute(from, to, m).catch(e => ({ error: e }))));
    const opts = {};
    let err = null;
    want.forEach((m, i) => { if (got[i]?.error) err = got[i].error; else if (got[i]) opts[m] = got[i]; });
    if (!Object.keys(opts).length && err) throw err;
    const time = m => opts[m] ? secs(opts[m].route.duration) : Infinity;
    const w = time('WALK'), tr = time('TRANSIT'), d = time('DRIVE');
    let rec = null, why = '';
    if (w <= 20 * 60) { rec = 'WALK'; why = `হেঁটে মাত্র ${mins(w)}। যানজট এড়িয়ে হেঁটেই চলে যান।`; }
    else if (w <= 35 * 60 && tr >= w - 8 * 60 && d >= w - 12 * 60) { rec = 'WALK'; why = `হেঁটে ${mins(w)}, যানবাহনেও প্রায় একই সময় লাগবে। হেঁটে যাওয়াই ভালো।`; }
    else if (tr < Infinity && tr <= d * 2 + 10 * 60) { rec = 'TRANSIT'; why = `দূরত্ব বেশি (${distText(straight)})। বাস/ট্রেন/মেট্রোতে কম খরচে যাওয়া যাবে।`; }
    else if (d < Infinity) {
      rec = 'DRIVE';
      why = (opts.DRIVE.route.distanceMeters || 0) < 3000 ? 'হাঁটার পক্ষে একটু দূর, বাস/মেট্রোও সুবিধার নয়। রিকশা/টোটো/অটো নিন।' : 'বাস/মেট্রোর সুবিধা কম। অটো বা ক্যাব নিন।';
    }
    else rec = Object.keys(opts)[0] || null;
    return { opts, rec, why };
  }
  const pickMode = o => (settings.travelMode !== 'AUTO' && o.opts[settings.travelMode]) ? settings.travelMode : o.rec;

  function decodePolyline(str) {
    let i = 0, lat = 0, lng = 0;
    const out = [];
    while (i < str.length) {
      for (const k of [0, 1]) {
        let b, shift = 0, res = 0;
        do { b = str.charCodeAt(i++) - 63; res |= (b & 31) << shift; shift += 5; } while (b >= 32);
        const d = (res & 1) ? ~(res >> 1) : (res >> 1);
        if (k === 0) lat += d; else lng += d;
      }
      out.push({ lat: lat / 1e5, lng: lng / 1e5 });
    }
    return out;
  }

  function vehicle(type) {
    const v = {
      SUBWAY: ['🚇', 'মেট্রো'], METRO_RAIL: ['🚇', 'মেট্রো'], MONORAIL: ['🚝', 'মনোরেল'],
      BUS: ['🚌', 'বাস'], INTERCITY_BUS: ['🚌', 'বাস'], TROLLEYBUS: ['🚌', 'বাস'], SHARE_TAXI: ['🚐', 'শেয়ার ট্যাক্সি'],
      RAIL: ['🚆', 'ট্রেন'], HEAVY_RAIL: ['🚆', 'ট্রেন'], COMMUTER_TRAIN: ['🚆', 'লোকাল ট্রেন'], HIGH_SPEED_TRAIN: ['🚄', 'ট্রেন'], LONG_DISTANCE_TRAIN: ['🚆', 'ট্রেন'],
      TRAM: ['🚋', 'ট্রাম'], LIGHT_RAIL: ['🚋', 'লাইট রেল'], FERRY: ['⛴', 'ফেরি'], CABLE_CAR: ['🚡', 'রোপওয়ে'], GONDOLA_LIFT: ['🚡', 'রোপওয়ে']
    }[type] || ['🚍', 'যান'];
    return { icon: v[0], label: v[1] };
  }

  function stepsOf(route) {
    const rows = [], used = [];
    let walk = 0;
    const flush = () => { if (walk > 30) rows.push(`<li>🚶 হাঁটুন ~${mins(walk)}</li>`); walk = 0; };
    for (const st of route.legs?.[0]?.steps || []) {
      const t = st.transitDetails;
      if (st.travelMode === 'TRANSIT' && t) {
        flush();
        const v = vehicle(t.transitLine?.vehicle?.type);
        const line = t.transitLine?.nameShort || t.transitLine?.name || '';
        const dep = t.stopDetails?.departureStop?.name || '';
        const arr = t.stopDetails?.arrivalStop?.name || '';
        const time = t.localizedValues?.departureTime?.time?.text || '';
        if (used[used.length - 1] !== v.icon + v.label) used.push(v.icon + v.label);
        rows.push(`<li>${v.icon} <b>${esc(v.label)} ${esc(line)}</b>${t.headsign ? ` (${esc(t.headsign)} অভিমুখী)` : ''}<br><span class="muted">উঠুন: ${esc(dep)}${time ? ` · ${esc(time)}` : ''} → নামুন: ${esc(arr)}${t.stopCount ? ` · ${bn(t.stopCount)}টি স্টপ` : ''}</span></li>`);
      } else walk += secs(st.staticDuration);
    }
    flush();
    return { list: `<ol class="steps">${rows.join('')}</ol>`, summary: used.length ? used.map(esc).join(' → ') : '🚶 হাঁটা' };
  }

  function routeHtml(res) {
    if (!res) return '<p class="muted">Google-এ এই রাস্তার তথ্য পাওয়া গেল না। Google Maps বাটনে দেখুন।</p>';
    const { mode, route } = res;
    const total = r => `${mins(secs(r.duration))} · ${distText(r.distanceMeters || 0)}`;
    if (mode === 'DRIVE') return `<p class="route-head">🛺 ${driveLabel(route.distanceMeters || 0)} · মোট ${total(route)}</p><p class="muted">সময়টা গাড়ির হিসাবে; রিকশা/টোটোতে একটু বেশি লাগতে পারে।</p>`;
    if (mode === 'WALK') return `<p class="route-head">🚶 হেঁটে · মোট ${total(route)}</p>`;
    return (res.routes || [route]).slice(0, 3).map((r, i) => {
      const st = stepsOf(r);
      return `<details class="opt" ${i === 0 ? 'open' : ''}><summary><b>${i === 0 ? 'সবচেয়ে ভালো' : 'বিকল্প ' + bn(i + 1)}:</b> ${st.summary} · ${total(r)}</summary>${st.list}</details>`;
    }).join('');
  }

  function optionsHtml(o, chosen) {
    const btns = ['WALK', 'TRANSIT', 'DRIVE'].filter(m => o.opts[m]).map(m => {
      const r = o.opts[m].route, [icon, label] = MODE_INFO[m];
      return `<button type="button" class="mode ${m === chosen ? 'on' : ''}" data-mode="${m}">${icon} ${m === 'DRIVE' ? driveLabel(r.distanceMeters || 0) : label}${m === o.rec ? ' ✅' : ''}<small>${mins(secs(r.duration))} · ${distText(r.distanceMeters || 0)}${m === 'TRANSIT' && fareText(r) ? ` · ভাড়া ${fareText(r)}` : ''}</small></button>`;
    }).join('');
    const [ri, rl] = MODE_INFO[o.rec] || ['', ''];
    return `${o.rec ? `<p class="rec">✅ পরামর্শ: <b>${ri} ${o.rec === 'DRIVE' ? driveLabel(o.opts.DRIVE.route.distanceMeters || 0) : rl}</b>। ${esc(o.why)}</p>` : ''}
      <div class="modes" role="group" aria-label="কীভাবে যাবেন">${btns}</div>
      ${chosen !== o.rec ? '<p class="muted" style="margin:0">আপনার বাছাই করা উপায় দেখানো হচ্ছে। ✅ চিহ্ন দেওয়াটা চাপলে আবার পরামর্শ মেনে চলবে।</p>' : ''}`;
  }

  // ---------- Following the route: which step am I on, walking or riding? ----------
  let nav = null, offCount = 0, lastReroute = 0, follow = false, saidDest = null;
  const near50 = m => Math.max(50, Math.round(m / 50) * 50);
  let track = [], moving = { state: '', kmh: 0 };
  function makeNav(res, to) {
    const pts = [], marks = [];
    for (const st of res.route.legs?.[0]?.steps || []) {
      const p = st.polyline?.encodedPolyline ? decodePolyline(st.polyline.encodedPolyline) : [];
      if (!p.length) continue;
      marks.push({ st, a: pts.length ? pts.length - 1 : 0 });
      pts.push(...(pts.length ? p.slice(1) : p));
      marks[marks.length - 1].b = pts.length - 1;
    }
    if (pts.length < 2) {
      const enc = res.route.polyline?.encodedPolyline;
      const all = enc ? decodePolyline(enc) : [];
      if (all.length < 2) return null;
      pts.length = 0; pts.push(...all);
      marks.length = 0; marks.push({ st: { travelMode: res.mode }, a: 0, b: all.length - 1 });
    }
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + distM(pts[i - 1], pts[i]));
    const steps = marks.map(({ st, a, b }) => ({
      mode: st.travelMode || res.mode, instr: st.navigationInstruction?.instructions || '', t: st.transitDetails || null,
      startAlong: cum[a], endAlong: cum[b]
    }));
    return { pts, cum, steps, cur: -1, total: cum[cum.length - 1] || 1, dur: secs(res.route.duration), mode: res.mode, toId: to.id };
  }
  // Nearest point of the route to p: how far off the road and how far along it
  function snap(p) {
    const k = Math.cos(p.lat * Math.PI / 180) * 111320, m = 110540;
    let best = { off: Infinity, i: 0, f: 0 };
    for (let i = 0; i < nav.pts.length - 1; i++) {
      const a = nav.pts[i], b = nav.pts[i + 1];
      const ax = (a.lng - p.lng) * k, ay = (a.lat - p.lat) * m, bx = (b.lng - p.lng) * k, by = (b.lat - p.lat) * m;
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
      const f = L2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L2)) : 0;
      const off = Math.hypot(ax + f * dx, ay + f * dy);
      if (off < best.off) best = { off, i, f };
    }
    const a = nav.pts[best.i], b = nav.pts[best.i + 1];
    best.pt = { lat: a.lat + (b.lat - a.lat) * best.f, lng: a.lng + (b.lng - a.lng) * best.f };
    best.along = nav.cum[best.i] + (nav.cum[best.i + 1] - nav.cum[best.i]) * best.f;
    return best;
  }
  // Walking or riding? Average speed over the last ~15 seconds
  function updateMoving(p, gpsSpeed) {
    track.push({ lat: p.lat, lng: p.lng, t: p.t });
    while (track.length > 2 && p.t - track[0].t > 15000) track.shift();
    let v = null;
    if (track.length > 1 && p.t - track[0].t > 3000) {
      let d = 0;
      for (let i = 1; i < track.length; i++) d += distM(track[i - 1], track[i]);
      v = d / ((p.t - track[0].t) / 1000);
    }
    if (gpsSpeed != null && gpsSpeed >= 0 && !isNaN(gpsSpeed)) v = v == null ? gpsSpeed : (v + gpsSpeed) / 2;
    if (v == null) return;
    const state = v < 0.5 ? 'still' : v < 2.5 ? 'walk' : v > 4.5 ? 'vehicle' : (moving.state || 'walk');
    moving = { state, kmh: Math.round(v * 3.6) };
  }
  const movingText = () => ({ still: '⏸ দাঁড়িয়ে আছেন', walk: '🚶 হাঁটছেন', vehicle: `🚌 যানবাহনে আছেন (~${bn(moving.kmh)} কিমি/ঘণ্টা)` })[moving.state] || '';
  const tLine = t => { const v = vehicle(t?.transitLine?.vehicle?.type); return { ...v, line: t?.transitLine?.nameShort || t?.transitLine?.name || '', dep: t?.stopDetails?.departureStop?.name || 'স্টপ', arr: t?.stopDetails?.arrivalStop?.name || 'নামার স্টপ' }; };
  function navStep(pos, acc) {
    if (!nav) return;
    const sn = snap(pos);
    let si = nav.steps.findIndex(st => sn.along < st.endAlong - 1);
    if (si < 0) si = nav.steps.length - 1;
    const step = nav.steps[si];
    const limit = step.mode === 'TRANSIT' ? 200 : moving.state === 'vehicle' ? 150 : Math.max(45, Math.min(120, (acc || 20) * 1.5));
    const line = $('#navLine');
    if (sn.off > limit) {
      offCount++;
      if (offCount >= 2 && Date.now() - lastReroute > 15000) {
        lastReroute = Date.now(); offCount = 0;
        if (line) line.innerHTML = '⚠️ রাস্তা থেকে সরে গেছেন, এখান থেকে নতুন রাস্তা খোঁজা হচ্ছে…';
        toast('রাস্তা থেকে সরে গেছেন, নতুন রাস্তা দেখানো হচ্ছে।');
        say('রাস্তা থেকে সরে গেছেন, নতুন রাস্তা দেখানো হচ্ছে।');
        if (navigator.vibrate) navigator.vibrate(150);
        renderNext(true);
      } else if (line) line.innerHTML = `⚠️ নীল রাস্তা থেকে ${distText(sn.off)} দূরে আছেন<div class="nav-sub">${movingText()}</div>`;
      return;
    }
    offCount = 0;
    MapView.updateRoute([sn.pt, ...nav.pts.slice(sn.i + 1)], [...nav.pts.slice(0, sn.i + 1), sn.pt]);
    const toEnd = Math.max(0, step.endAlong - sn.along), left = Math.max(0, nav.total - sn.along);
    const next = nav.steps[si + 1];

    // Switching between walking and riding
    if (si !== nav.cur) {
      const prev = nav.steps[nav.cur];
      if (nav.cur >= 0 && prev?.mode === 'TRANSIT' && step.mode !== 'TRANSIT') {
        toast(`🚶 নেমে পড়ুন! এবার হেঁটে ${distText(toEnd)}${next ? '' : ', গন্তব্যে পৌঁছে যাবেন'}।`, 'good');
        say(`নেমে পড়ুন! এবার হেঁটে ${distText(near50(toEnd))}।`);
        if (navigator.vibrate) navigator.vibrate([300, 120, 300]);
      } else if (nav.cur >= 0 && step.mode === 'TRANSIT') {
        const v = tLine(step.t);
        toast(`${v.icon} এবার ${v.label} ${v.line} ধরুন, ${v.arr}-এ নামবেন।`, 'good');
        say(`এবার ${v.label} ${v.line} ধরুন, ${v.arr}-এ নামবেন।`);
        if (navigator.vibrate) navigator.vibrate(200);
      }
      nav.cur = si;
    }
    if (step.mode === 'TRANSIT' && toEnd < 600 && !step.warned) {
      step.warned = true;
      toast(`🔔 সামনেই ${tLine(step.t).arr}। নামার জন্য তৈরি হন।`, 'good');
      say(`সামনেই ${tLine(step.t).arr}। নামার জন্য তৈরি হন।`);
      if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 400]);
    }

    // Spoken turns: once ~200 m before, once at the turn
    if (step.mode !== 'TRANSIT' && next?.instr) {
      if (toEnd <= 220 && toEnd > 80 && !step.v1 && step.endAlong - step.startAlong > 260) { step.v1 = true; say(`${distText(near50(toEnd))} পরে, ${next.instr}`); }
      if (toEnd <= 40 && !step.v2) { step.v1 = step.v2 = true; say(next.instr); }
    }
    if (!next && left <= 120 && !nav.vEnd) { nav.vEnd = true; say('গন্তব্য একদম কাছে।'); }

    let now;
    if (step.mode === 'TRANSIT') {
      const v = tLine(step.t);
      now = `${v.icon} <b>${esc(v.label)} ${esc(v.line)}</b> · নামবেন: <b>${esc(v.arr)}</b> · ${distText(toEnd)} বাকি`;
    } else if (next?.mode === 'TRANSIT') {
      const v = tLine(next.t);
      now = `🚶 হেঁটে যান: <b>${esc(v.dep)}</b> · ${distText(toEnd)} · তারপর ${v.icon} ${esc(v.label)} ${esc(v.line)}`;
    } else if (next?.instr) {
      now = `↱ ${distText(toEnd)} পরে: <b>${esc(next.instr)}</b>`;
    } else if (!next) {
      now = `🏁 গন্তব্য: ${distText(left)} বাকি`;
    } else now = `${step.mode === 'WALK' ? '🚶' : '🛺'} এগিয়ে চলুন · ${distText(toEnd)}`;
    if (line) line.innerHTML = `<div class="nav-now">${now}</div><div class="nav-sub">${movingText() ? movingText() + ' · ' : ''}মোট বাকি ${distText(left)}${nav.dur ? ` · আনুমানিক ${mins(nav.dur * left / nav.total)}` : ''}</div>`;
  }

  function drawChoice(box, o, to) {
    const m = pickMode(o), res = o.opts[m] || null;
    box.innerHTML = optionsHtml(o, m) + routeHtml(res);
    if (box.id === 'nextRoute') {
      nav = res ? makeNav(res, to) : null;
      const a = $('#nextGmaps'); if (a) a.href = gmapsUrl(to, null, m);
    }
    MapView.setRoute(res ? (box.id === 'nextRoute' && nav ? nav.pts : decodePolyline(res.route.polyline?.encodedPolyline || '')) : null);
    if (box.id === 'nextRoute' && nav && liveTripId === tripId && saidDest !== to.id) {
      saidDest = to.id;
      say(`পরের গন্তব্য ${to.name}, ${distText(near50(nav.total))} দূরে। ${MODE_INFO[m]?.[1] || ''} যাবেন।`);
    }
    if (box.id === 'nextRoute' && nav && lastPos && liveTripId === tripId) navStep(lastPos);
  }

  async function showRoute(from, to, box, reroute) {
    if (!mapsKey()) {
      box.innerHTML = '<p class="muted">বাস/মেট্রোর রাস্তা অ্যাপেই দেখতে সেটিংসে Google Maps key দিন। এখন Google Maps বাটন ব্যবহার করুন।</p>';
      return;
    }
    const prev = box._o;
    box.innerHTML = '<p class="muted">সব উপায়ে রাস্তা খোঁজা হচ্ছে…</p>';
    try {
      let o;
      if (reroute && prev && prev.toId === to.id) {
        // Off the road: ask again only for the way you are travelling
        const m = pickMode(prev), r = await computeRoute(from, to, m);
        o = { ...prev, opts: { ...prev.opts } };
        if (r) o.opts[m] = r;
      } else o = await routeOptions(from, to);
      o.toId = to.id;
      box._o = o; box._to = to;
      drawChoice(box, o, to);
    } catch (e) {
      box.innerHTML = `<p class="muted">রাস্তা আনা গেল না (${esc(e.message)})। Maps key-তে Routes API চালু আছে কিনা দেখুন।</p>`;
    }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('.route [data-mode]');
    if (!b) return;
    const box = b.closest('.route');
    if (!box._o) return;
    settings.travelMode = b.dataset.mode === box._o.rec ? 'AUTO' : b.dataset.mode;
    write(SET_KEY, settings);
    if (nav) nav.cur = -1;
    drawChoice(box, box._o, box._to);
  });

  // ---------- Gemini AI plan ----------
  const PLAN_SCHEMA = {
    type: 'OBJECT',
    properties: {
      summary: { type: 'STRING' },
      warnings: { type: 'STRING' },
      startName: { type: 'STRING' },
      tips: { type: 'ARRAY', items: { type: 'STRING' } },
      days: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            day: { type: 'INTEGER' }, theme: { type: 'STRING' }, lunchAt: { type: 'STRING' }, lunchWhere: { type: 'STRING' },
            backAt: { type: 'STRING' }, backHow: { type: 'STRING' }
          },
          required: ['day', 'theme', 'lunchAt', 'lunchWhere', 'backAt', 'backHow']
        }
      },
      stops: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            id: { type: 'STRING' }, day: { type: 'INTEGER' }, arrive: { type: 'STRING' }, stayMinutes: { type: 'INTEGER' },
            howToReach: { type: 'STRING' }, whatToDo: { type: 'STRING' }, tips: { type: 'STRING' }, hours: { type: 'STRING' }
          },
          required: ['id', 'day', 'arrive', 'stayMinutes', 'howToReach', 'whatToDo', 'tips', 'hours']
        }
      }
    },
    required: ['summary', 'warnings', 'startName', 'tips', 'days', 'stops']
  };

  async function aiPlan(t, origin) {
    const date = t.startDate ? new Date(t.startDate + 'T00:00') : null;
    const prompt = [
      `You are an expert local travel planner for India and the world. Write every text value in ${LANG === 'en' ? 'simple English' : 'simple Bengali (Bangla script)'}.`,
      `Trip name: ${t.name}`,
      `Start date: ${date ? `${t.startDate} (${date.toLocaleDateString('en-IN', { weekday: 'long' })})` : 'not fixed yet'}`,
      `Number of days: ${t.days || 1}`,
      `Traveller's starting point: ${origin ? `current location lat ${origin.lat.toFixed(5)}, lng ${origin.lng.toFixed(5)}` : 'unknown; start from the first place'}`,
      'Places (id | name | address | lat,lng):',
      ...t.stops.map(s => `${s.id} | ${s.name} | ${s.address || ''} | ${s.lat.toFixed(5)},${s.lng.toFixed(5)}`),
      '',
      'Make the best plan to visit ALL places: order them to avoid going back and forth, split them across the days, respect usual opening hours and weekly closed days on the start date.',
      'Return stops in visiting order, every id exactly once (copy ids exactly). For each stop give: day (1..N), arrive (24h HH:MM), stayMinutes,',
      'howToReach (from the previous stop, or from the starting point for the first stop of each day: practical public transport such as metro, local train, bus, auto, cab with rough fare in local currency),',
      'whatToDo (1-2 sentences: what the place is known for and the main things to see/do), tips (tickets, dress code, nearby food, safety),',
      'hours (usual opening hours and weekly closed day, e.g. "Tue–Sun 10:00–18:00 (closed Monday)"; if not sure write that it should be checked locally).',
      'summary: 2-4 sentences with when to leave the starting point. warnings: closures or problems on that date, otherwise an empty string.',
      'startName: short name of the starting point (nearest station or area), or the first place if unknown.',
      'days: one entry per day: theme (one sentence: the main attractions of that day), lunchAt (24h HH:MM) and lunchWhere (area for lunch; empty strings if the day is too short for lunch),',
      'backAt (24h HH:MM when to start back) and backHow (how to get back to the starting point).',
      'tips: 3-5 short practical tips for the whole trip (transport, closed days, shoes, rules at temples/museums).',
      'Be honest: if unsure about a timing or fare, say it is approximate.'
    ].join('\n');
    return aiJson(prompt, PLAN_SCHEMA);
  }

  // One Gemini call: through Firebase AI Logic when logged in, otherwise with the key from settings
  async function geminiRest(body, retry = true) {
    try { return await geminiOnce(body); } catch (e) {
      if (!retry || !/\b(429|500|503)\b|overloaded|RESOURCE_EXHAUSTED|UNAVAILABLE|try again later/i.test(e.message)) throw e;
      await sleep(1500);
      try { return await geminiOnce(body); } catch (e2) { throw new Error('Gemini এখন খুব ব্যস্ত, এক-দুই মিনিট পরে আবার চেষ্টা করুন।'); }
    }
  }
  async function geminiOnce(body) {
    const model = (settings.model || 'gemini-flash-latest').trim();
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': settings.geminiKey },
      body: JSON.stringify(body)
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`[${r.status}] ` + (j.error?.message || 'Gemini'));
    const text = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
    if (!text) throw new Error('AI কোনো উত্তর দেয়নি');
    return text;
  }
  async function aiJson(prompt, schema) {
    if (CLOUD_ON) return cloud.aiJson(prompt, CFG.aiModel, schema);
    return JSON.parse(await geminiRest({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.3 } }));
  }
  function aiChatReply(contents, system) {
    if (CLOUD_ON) return cloud.aiChat(contents, system, CFG.aiModel);
    return geminiRest({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.6 } });
  }

  function applyPlan(t, plan) {
    const byId = new Map(t.stops.map(s => [s.id, s]));
    const ordered = [];
    for (const p of plan.stops || []) {
      const s = byId.get(String(p.id).trim());
      if (!s) continue;
      byId.delete(s.id);
      s.plan = { day: p.day, arrive: p.arrive, stayMinutes: p.stayMinutes, howToReach: p.howToReach, whatToDo: p.whatToDo, tips: p.tips, hours: p.hours || '' };
      ordered.push(s);
    }
    t.stops = ordered.concat([...byId.values()]);
    t.plan = {
      summary: plan.summary || '', warnings: plan.warnings || '', startName: plan.startName || '',
      tips: (plan.tips || []).filter(Boolean),
      days: (plan.days || []).map(d => ({ day: d.day, theme: d.theme || '', lunchAt: d.lunchAt || '', lunchWhere: d.lunchWhere || '', backAt: d.backAt || '', backHow: d.backHow || '' })),
      at: Date.now(), order: t.stops.map(s => s.id).join(',')
    };
    t.autoOrder = false;
  }

  // ---------- Plan by chatting with AI, then turn the final plan into a trip ----------
  // Several chats, like a chat app: store = { chats: [{ id, title, msgs: [{ role: 'user' | 'ai', text, at }], at }], cur, at }
  const CHAT_KEY = 'trip-planner-chat-v1';
  const newChat = () => ({ id: uid(), title: '', msgs: [], at: Date.now() });
  function chatStore(v) {
    if (v && Array.isArray(v.chats)) {
      const chats = v.chats.filter(c => c && Array.isArray(c.msgs));
      if (!chats.length) chats.push(newChat());
      return { chats, cur: chats.some(c => c.id === v.cur) ? v.cur : chats[0].id, at: v.at || 0 };
    }
    const c = newChat();
    if (v && Array.isArray(v.msgs) && v.msgs.length) { c.msgs = v.msgs; c.title = titleOf(c); c.at = v.at || Date.now(); }   // the earlier single chat
    return { chats: [c], cur: c.id, at: v?.at || 0 };
  }
  const titleOf = c => (c.msgs.find(m => m.role === 'user')?.text || '').replace(/\s+/g, ' ').trim().slice(0, 48);
  let store = chatStore(read(CHAT_KEY)), chat = store.chats.find(c => c.id === store.cur);
  let chatBusy = false, chatStop = false, chatLive = null, chatErr = '', chatPushTimer = null, unwatchChat = null;

  // Saved on this phone, and in the account when logged in, so every device has the same chats
  function saveChat() {
    chat.at = store.at = Date.now();
    if (!chat.title) chat.title = titleOf(chat);
    store.cur = chat.id;
    write(CHAT_KEY, store);
    if (!cloud?.user) return;
    clearTimeout(chatPushTimer);
    chatPushTimer = setTimeout(pushChat, 800);
  }
  function pushChat() {
    if (!cloud?.user) return;
    const c = { cur: store.cur, at: store.at || Date.now(), chats: [...store.chats].sort((a, b) => b.at - a.at).slice(0, 30).map(x => ({ ...x, msgs: x.msgs.slice(-60) })) };
    let data = JSON.stringify(c);
    while (data.length > 800000 && c.chats.length > 1) { c.chats.pop(); data = JSON.stringify(c); }   // a document holds at most 1 MB
    cloud.putChat(data).catch(e => console.warn(e));
  }
  function watchChatCloud(on) {
    if (unwatchChat) { unwatchChat(); unwatchChat = null; }
    clearTimeout(chatPushTimer);
    if (!on) return;
    unwatchChat = cloud.watchChat(remote => {
      const r = remote ? chatStore(remote) : null;
      if (!r || r.at < (store.at || 0)) { if (titleOf(chat) || store.chats.length > 1 || r) pushChat(); return; }
      if (r.at === store.at || chatBusy) return;
      const cur = chat.id;
      store = r;
      chat = store.chats.find(c => c.id === cur) || store.chats.find(c => c.id === store.cur);
      write(CHAT_KEY, store);
      if (!$('#chatView').hidden) renderChat();
    }, e => console.warn(e));
  }
  function resetChats() { store = chatStore(null); chat = store.chats[0]; }

  // Small Markdown: headings, bold/italic, lists, tables (the AI's plan tables)
  function md(src) {
    const inline = x => esc(x).replace(/&lt;br\s*\/?&gt;/gi, '<br>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(>])\*(?![\s*])(.+?)\*(?!\*)/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>');
    const cells = r => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
    const isSep = r => /^[\s|:\-]+$/.test(r) && r.includes('-');
    const lines = String(src || '').replace(/\r/g, '').split('\n'), out = [];
    const UL = /^\s*[-*•]\s+/, OL = /^\s*[\d০-৯]+[.)]\s+/;
    for (let i = 0; i < lines.length;) {
      const l = lines[i];
      let m;
      if (/^\s*\|/.test(l)) {
        const rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
        const [h, ...rest] = rows.filter(r => !isSep(r));
        out.push(`<div class="md-table"><table><thead><tr>${cells(h).map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rest.map(r => `<tr>${cells(r).map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      } else if ((m = /^(#{1,6})\s+(.*)/.exec(l))) {
        const n = Math.min(5, m[1].length + 2);
        out.push(`<h${n}>${inline(m[2].replace(/#+\s*$/, ''))}</h${n}>`); i++;
      } else if (UL.test(l) && !/^\s*(\*\*\*|---)\s*$/.test(l)) {
        const it = [];
        while (i < lines.length && UL.test(lines[i])) it.push(lines[i++].replace(UL, ''));
        out.push(`<ul>${it.map(x => `<li>${inline(x)}</li>`).join('')}</ul>`);
      } else if (OL.test(l)) {
        const it = [];
        while (i < lines.length && OL.test(lines[i])) it.push(lines[i++].replace(OL, ''));
        out.push(`<ol>${it.map(x => `<li>${inline(x)}</li>`).join('')}</ol>`);
      } else if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) { out.push('<hr>'); i++; }
      else if (!l.trim()) i++;
      else {
        const para = [l];
        i++;
        while (i < lines.length && lines[i].trim() && !/^\s*(\||#{1,6}\s|[-*•]\s|[\d০-৯]+[.)]\s)/.test(lines[i])) para.push(lines[i++]);
        out.push(`<p>${para.map(inline).join('<br>')}</p>`);
      }
    }
    return out.join('');
  }

  function chatSystem() {
    const now = new Date(), en = LANG === 'en';
    const cols = en ? 'Time | Place | Address and how to get there | Opening hours and details' : 'সময় | জায়গার নাম | ঠিকানা ও যাওয়ার উপায় | খোলার সময় ও বিবরণ';
    return [
      `You are a friendly expert travel planner and local guide, chatting inside the trip app "Travel Manager". Reply in ${en ? 'simple English' : 'simple Bengali (Bangla script)'} unless the traveller clearly writes in another language.`,
      `Today is ${now.toISOString().slice(0, 10)} (${now.toLocaleDateString('en-IN', { weekday: 'long' })}).${lastPos ? ` The traveller is now near lat ${lastPos.lat.toFixed(4)}, lng ${lastPos.lng.toFixed(4)}.` : ''}`,
      'Help the traveller decide a trip through conversation. If important facts are missing (where, dates, number of days, starting point, interests, places already seen), ask at most 2-3 short questions, or make sensible assumptions and say so.',
      `When you give a plan, make it detailed like a printed travel document: a title with the dates; the starting point; a short intro; then for each day a heading with the day number, weekday and date, one line of main attractions, and a Markdown table with the columns: ${cols}. In the table give the address, the route (metro/train/bus/auto/cab with stations and rough fare), the opening hours with weekly closed day, and 1-2 lines about the place. Add lunch and the return journey as rows. Check weekly closed days for those dates. End with a short list of important tips.`,
      'Use only real, existing places with their real addresses. If you are not sure about a timing, fare or opening hours, say it should be checked locally.',
      'When the traveller asks for a change, give the complete updated plan again (not only the changed part), so your latest plan is always complete.',
      `When the plan looks final, mention once that the button "${en ? 'Add this plan to the planner' : 'এই প্ল্যানটা প্ল্যানারে যোগ করুন'}" under your reply turns it into a trip with a map, live GPS and navigation.`,
      'Format with Markdown headings, bold, lists and tables only. No images or links.'
    ].join('\n');
  }

  const isPlan = m => m.role === 'ai' && (/^\s*\|.*\|\s*$/m.test(m.text) || (m.text.match(/^\s*([-*•]|[\d০-৯]+[.)])\s+/gm) || []).length >= 4);
  const plainText = t => String(t).replace(/^#+\s*/gm, '').replace(/\*\*|__|`/g, '').replace(/^\s*\|?[\s:|-]+\|?\s*$/gm, '').replace(/\|/g, ' · ').replace(/<br\s*\/?>/gi, ' ');

  function renderChat() {
    const msgs = chat.msgs, has = msgs.length > 0 || chatBusy;
    const name = (myName() || '').split(/[\s@]/)[0];
    $('#chatHello').textContent = name ? `নমস্কার, ${name}` : 'নমস্কার';
    $('#chatEmpty').hidden = has;
    const lastAi = msgs.map(m => m.role).lastIndexOf('ai');
    const planAt = msgs.map(isPlan).lastIndexOf(true);
    $('#chatLog').innerHTML = msgs.map((m, i) => {
      if (m.role !== 'ai') return `<div class="gm user" data-i="${i}"><div class="bub">${esc(m.text).replace(/\n/g, '<br>')}</div></div>`;
      const made = m.tripId && db.trips.some(t => t.id === m.tripId);
      return `<div class="gm ai" data-i="${i}"><img class="av" src="icons/icon-64.png" alt=""><div class="gbody">${md(m.text)}
        <div class="acts">
          <button type="button" class="gc-ic sm" data-copy="${i}" title="কপি করুন" aria-label="কপি করুন">${ICON.copy}</button>
          ${i === lastAi && !chatBusy ? `<button type="button" class="gc-ic sm" data-again="${i}" title="আবার লিখুন" aria-label="আবার লিখুন">${ICON.again}</button>` : ''}
          <button type="button" class="gc-ic sm" data-read="${i}" title="শুনুন" aria-label="শুনুন">${ICON.speak}</button>
        </div>
        ${made ? `<a class="gc-add done" href="#trip-${esc(m.tripId)}">🧳 প্ল্যানারে যোগ হয়েছে · ট্রিপ খুলুন</a>`
          : i === planAt && !chatBusy ? `<button type="button" class="gc-add" data-plan="${i}">✅ এই প্ল্যানটা প্ল্যানারে যোগ করুন</button>` : ''}
      </div></div>`;
    }).join('') + (chatBusy ? `<div class="gm ai live"><img class="av spin" src="icons/icon-64.png" alt=""><div class="gbody" id="chatLiveBody">${chatLive ? md(chatLive) : '<div class="think"><i></i><i></i><i></i></div>'}</div></div>` : '')
      + (chatErr && !chatBusy ? `<div class="gm err">⚠️ ${esc(chatErr)} <button type="button" class="btn small" data-retry>🔄 আবার চেষ্টা করুন</button></div>` : '');
    renderChatList();
    syncChatInput();
  }
  function renderChatList() {
    const list = [...store.chats].filter(c => c.msgs.length || c.id === chat.id).sort((a, b) => b.at - a.at);
    $('#chatList').innerHTML = list.map(c => `<div class="gc-row ${c.id === chat.id ? 'on' : ''}"><button type="button" class="gc-open" data-chat="${esc(c.id)}">${esc(c.title || titleOf(c) || (LANG === 'en' ? 'New chat' : 'নতুন চ্যাট'))}</button>${c.msgs.length ? `<button type="button" class="gc-ic sm" data-chat-del="${esc(c.id)}" aria-label="মুছুন">${ICON.del}</button>` : ''}</div>`).join('');
  }
  function syncChatInput() {
    const typed = !!$('#chatInput').value.trim();
    $('#chatSend').hidden = !typed && !chatBusy;
    $('#chatMic').hidden = typed || chatBusy || !SR;
    $('#chatSend').innerHTML = chatBusy ? ICON.stop : ICON.send;
    $('#chatSend').setAttribute('aria-label', chatBusy ? 'থামান' : 'পাঠান');
  }
  const chatScroller = () => $('#chatScroll');
  function scrollToMsg(el) { if (el) chatScroller().scrollTo({ top: el.offsetTop - 12, behavior: reduceMotion ? 'auto' : 'smooth' }); }

  async function chatSend(text) {
    if (chatBusy) return;
    if (!aiReady()) { toast('AI-এর জন্য সেটিংসে Gemini key দিন।', 'bad'); return openSettings(); }
    if (text) chat.msgs.push({ role: 'user', text, at: Date.now() });
    if (!chat.msgs.length || chat.msgs[chat.msgs.length - 1].role !== 'user') return;
    saveChat();
    chatBusy = true; chatStop = false; chatLive = ''; chatErr = '';
    const mine = chat;
    renderChat();
    scrollToMsg([...$('#chatLog').querySelectorAll('.gm.user')].pop());
    let reply = '';
    try {
      let msgs = mine.msgs.slice(-30);
      while (msgs.length && msgs[0].role === 'ai') msgs = msgs.slice(1);
      const contents = msgs.map(m => ({ role: m.role === 'ai' ? 'model' : 'user', parts: [{ text: m.text }] }));
      let pending = false;
      const onText = acc => {
        reply = acc;
        if (mine !== chat || pending) return;
        pending = true;
        requestAnimationFrame(() => { pending = false; chatLive = reply; const b = $('#chatLiveBody'); if (b) b.innerHTML = md(reply); });
      };
      reply = await aiChatStream(contents, chatSystem(), onText, () => chatStop);
    } catch (e) {
      if (!reply) chatErr = `AI উত্তর দিতে পারল না (${e.message})`;
    }
    if (reply.trim()) { mine.msgs.push({ role: 'ai', text: reply.trim() + (chatStop ? '\n\n_(থামানো হয়েছে)_' : ''), at: Date.now() }); if (mine === chat) saveChat(); else { mine.at = store.at = Date.now(); write(CHAT_KEY, store); pushChat(); } }
    chatBusy = false; chatLive = null;
    if (!$('#chatView').hidden) renderChat();
  }

  // Stream when possible; the key-in-settings way falls back to one whole answer
  async function aiChatStream(contents, system, onText, stop) {
    if (CLOUD_ON) return cloud.aiChatStream(contents, system, CFG.aiModel, onText, stop);
    const t = await aiChatReply(contents, system);
    onText(t);
    return t;
  }

  const CHAT_TRIP_SCHEMA = {
    type: 'OBJECT',
    properties: {
      name: { type: 'STRING' }, startDate: { type: 'STRING' }, days: { type: 'INTEGER' }, startName: { type: 'STRING' },
      summary: { type: 'STRING' }, warnings: { type: 'STRING' }, tips: { type: 'ARRAY', items: { type: 'STRING' } },
      dayPlans: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: { day: { type: 'INTEGER' }, theme: { type: 'STRING' }, lunchAt: { type: 'STRING' }, lunchWhere: { type: 'STRING' }, backAt: { type: 'STRING' }, backHow: { type: 'STRING' } },
          required: ['day', 'theme', 'lunchAt', 'lunchWhere', 'backAt', 'backHow']
        }
      },
      stops: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            name: { type: 'STRING' }, address: { type: 'STRING' }, searchQuery: { type: 'STRING' }, lat: { type: 'NUMBER' }, lng: { type: 'NUMBER' },
            day: { type: 'INTEGER' }, arrive: { type: 'STRING' }, stayMinutes: { type: 'INTEGER' },
            howToReach: { type: 'STRING' }, whatToDo: { type: 'STRING' }, hours: { type: 'STRING' }, tips: { type: 'STRING' }
          },
          required: ['name', 'address', 'searchQuery', 'lat', 'lng', 'day', 'arrive', 'stayMinutes', 'howToReach', 'whatToDo', 'hours', 'tips']
        }
      }
    },
    required: ['name', 'startDate', 'days', 'startName', 'summary', 'warnings', 'tips', 'dayPlans', 'stops']
  };

  // The map point for a place: tries a few searches and takes the result closest to where the AI thinks it is.
  // Nothing found: the AI's own guess (marked approx), or null
  async function placeFor(queries, near) {
    const slow = !(MapView.kind === 'g' || (!MapView.kind && mapsKey()));
    for (const q of queries) {
      let list = [];
      try { list = await searchPlaces(q, near, { hours: true, max: 5 }); } catch (e) { console.warn(e); }
      if (slow) await sleep(1100);   // OpenStreetMap search allows one request a second
      if (!list.length) continue;
      if (!near) return list[0];
      const [best, d] = list.map(p => [p, distM(p, near)]).sort((a, b) => a[1] - b[1])[0];
      if (d < 8000) return best;
      if (distM(list[0], near) < 40000) return list[0];
    }
    return near ? { lat: near.lat, lng: near.lng, approx: true } : null;
  }

  // upTo: index of the AI reply whose plan is wanted (the chat up to there is read)
  async function chatToTrip(upTo, btn) {
    if (chatBusy || !chat.msgs.some(m => m.role === 'ai')) return;
    if (!aiReady()) { toast('AI-এর জন্য সেটিংসে Gemini key দিন।', 'bad'); return openSettings(); }
    if (btn) btn.disabled = true;
    showLoader('🤖 চ্যাটের প্ল্যান থেকে ট্রিপ বানাচ্ছে…', 'জায়গা, সময়, রাস্তা, খোলার সময় সব তুলে নিচ্ছে');
    try {
      const today = new Date().toISOString().slice(0, 10);
      const talk = chat.msgs.slice(0, upTo + 1).slice(-40).map(m => `${m.role === 'ai' ? 'PLANNER' : 'TRAVELLER'}: ${m.text}`).join('\n\n');
      const x = await aiJson([
        'Below is a chat between a traveller and a travel planner. Take the FINAL plan they agreed on (normally the latest complete plan, with any later changes the traveller asked for) and copy it into JSON for a trip app.',
        "Keep the planner's own wording, places, order, times, routes, opening hours and descriptions. Do not invent or drop places. Keep the text in the plan's language.",
        `Today is ${today}. name: short trip title with the dates. startDate: YYYY-MM-DD of day 1 (if the year is missing take the next such date from today; empty string if there is no date). days: number of days.`,
        'stops: only places to visit, in visiting order (NOT lunch, rest or the return journey). For each: name (as in the plan), address, searchQuery (place name with area and city, in English, good for a map search), lat and lng (your best estimate),',
        'day (1..N), arrive (24h HH:MM), stayMinutes (from the timings), howToReach (the route), whatToDo (the description), hours (opening hours / closed day), tips (other notes for that place, else empty).',
        'dayPlans: one per day: theme (the main-attractions line), lunchAt (24h HH:MM) and lunchWhere, backAt (24h HH:MM) and backHow (the return journey). Empty strings when missing.',
        'summary: the intro (2-4 sentences, with the start time). warnings: important cautions (closures, things to check), else empty. tips: the general tips list. startName: the starting point.',
        '', 'CHAT:', talk
      ].join('\n'), CHAT_TRIP_SCHEMA);
      const items = (x.stops || []).filter(p => p && p.name);
      if (!items.length) throw new Error('প্ল্যানে কোনো জায়গা পাওয়া গেল না');
      const stops = [], missed = [];
      let lastFound = null;
      for (const [i, p] of items.entries()) {
        $('#loaderSub').textContent = `ম্যাপে জায়গা খুঁজছে ${bn(i + 1)}/${bn(items.length)}: ${p.name}`;
        const guess = Number.isFinite(+p.lat) && Number.isFinite(+p.lng) && (+p.lat || +p.lng) && validLL(+p.lat, +p.lng) ? { lat: +p.lat, lng: +p.lng } : null;
        const qs = [...new Set([p.searchQuery, [p.name, p.address].filter(Boolean).join(', '), p.name].map(x => (x || '').trim()).filter(Boolean))];
        const plan = { day: Math.max(1, +p.day || 1), arrive: p.arrive || '', stayMinutes: Math.max(0, +p.stayMinutes || 0), howToReach: p.howToReach || '', whatToDo: p.whatToDo || '', tips: p.tips || '', hours: p.hours || '' };
        const f = await placeFor(qs, guess || lastFound);
        if (!f || (f.approx && !guess)) { missed.push({ name: p.name.trim(), address: p.address || '', query: qs[0], plan }); continue; }
        const s = { id: uid(), name: p.name.trim(), address: (p.address || f.address || '').trim(), lat: f.lat, lng: f.lng, done: false, plan };
        if (f.gh) s.gh = f.gh;
        if (f.approx) { s.approx = true; s.query = qs[0]; } else lastFound = f;
        stops.push(s);
      }
      if (!stops.length) throw new Error('ম্যাপে কোনো জায়গা পাওয়া গেল না');
      const t = {
        id: uid(), status: 'planning', createdAt: Date.now(), autoOrder: false,
        name: (x.name || '').trim().slice(0, 120) || 'নতুন ট্রিপ',
        startDate: /^\d{4}-\d{2}-\d{2}$/.test(x.startDate || '') ? x.startDate : '',
        days: Math.min(30, Math.max(1, +x.days || 1, ...stops.map(s => s.plan.day))),
        stops,
        plan: {
          summary: x.summary || '', warnings: x.warnings || '', startName: x.startName || '', tips: (x.tips || []).filter(Boolean),
          days: (x.dayPlans || []).map(d => ({ day: d.day, theme: d.theme || '', lunchAt: d.lunchAt || '', lunchWhere: d.lunchWhere || '', backAt: d.backAt || '', backHow: d.backHow || '' })),
          at: Date.now(), order: stops.map(s => s.id).join(','), fromChat: true
        }
      };
      if (missed.length) t.missing = missed;
      const guessed = stops.filter(s => s.approx).length;
      db.trips.push(t);
      save();
      chat.msgs[upTo].tripId = t.id;
      saveChat();
      location.hash = 'trip-' + t.id;
      const closed = stops.filter(s => hoursCheck(t, s)?.closed).length;
      toast([`ট্রিপ তৈরি হয়েছে: ${bn(stops.length)}টি জায়গা, সব details সহ।`,
        missed.length || guessed ? `${bn(missed.length + guessed)}টি জায়গা ম্যাপে ঠিক পাওয়া যায়নি, "ঠিক করুন" দেখুন।` : '',
        closed ? `⚠️ Google অনুযায়ী ${bn(closed)}টি জায়গা ওই দিন বন্ধ।` : ''].filter(Boolean).join(' '), missed.length || guessed || closed ? 'bad' : 'good');
    } catch (e) {
      toast(`ট্রিপ বানানো গেল না (${e.message})। আবার চেষ্টা করুন।`, 'bad');
    } finally {
      hideLoader();
      if (btn) btn.disabled = false;
    }
  }

  // ---------- Voice typing (the phone's speech recognition) ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  function micToggle() {
    if (rec) { rec.stop(); return; }
    if (!SR) return toast('এই ব্রাউজারে বলে লেখা যায় না।', 'bad');
    rec = new SR();
    rec.lang = LANG === 'en' ? 'en-IN' : 'bn-IN';
    rec.interimResults = true;
    rec.continuous = false;
    const before = $('#chatInput').value.trim();
    rec.onresult = e => {
      const said = [...e.results].map(r => r[0].transcript).join('');
      $('#chatInput').value = (before ? before + ' ' : '') + said;
      growInput();
    };
    rec.onerror = e => { if (e.error !== 'aborted' && e.error !== 'no-speech') toast('মাইক চালু হলো না (' + e.error + ')।', 'bad'); };
    rec.onend = () => { rec = null; $('#chatMic').classList.remove('rec'); $('#chatForm').classList.remove('rec'); syncChatInput(); };
    $('#chatMic').classList.add('rec');
    $('#chatForm').classList.add('rec');
    try { rec.start(); } catch (e) { rec = null; }
  }
  function growInput() { const el = $('#chatInput'); el.style.height = ''; el.style.height = Math.min(180, el.scrollHeight) + 'px'; syncChatInput(); }

  const ICON = {
    send: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M3.4 20.4 21 12 3.4 3.6 3.4 10.1 15 12 3.4 13.9z"/></svg>',
    stop: '<svg viewBox="0 0 24 24" width="20" height="20"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>',
    mic: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11z"/></svg>',
    copy: '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11z"/></svg>',
    again: '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.75 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4z"/></svg>',
    speak: '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>',
    del: '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6zM19 4h-3.5l-1-1h-5l-1 1H5v2h14z"/></svg>'
  };
  $('#chatMic').innerHTML = ICON.mic;

  function openChatDrawer(on) {
    $('#chatDrawer').classList.toggle('open', on);
    $('#chatShade').hidden = !on;
  }
  function startNewChat() {
    if (chatBusy) return;
    if (chat.msgs.length) {
      const empty = store.chats.find(c => !c.msgs.length);
      chat = empty || newChat();
      if (!empty) store.chats.push(chat);
      saveChat();
    }
    chatErr = '';
    openChatDrawer(false);
    renderChat();
    $('#chatInput').focus();
  }

  $('#chatOpenBtn').addEventListener('click', () => { location.hash = 'chat'; });
  $('#chatBack').addEventListener('click', () => { location.hash = ''; });
  $('#chatMenu').addEventListener('click', () => openChatDrawer(!$('#chatDrawer').classList.contains('open')));
  $('#chatShade').addEventListener('click', () => openChatDrawer(false));
  $('#chatNew').addEventListener('click', startNewChat);
  $('#chatNew2').addEventListener('click', startNewChat);
  $('#chatList').addEventListener('click', e => {
    const o = e.target.closest('[data-chat]'), d = e.target.closest('[data-chat-del]');
    if (o && !chatBusy) {
      chat = store.chats.find(c => c.id === o.dataset.chat) || chat;
      store.cur = chat.id; write(CHAT_KEY, store);
      chatErr = '';
      openChatDrawer(false);
      renderChat();
      chatScroller().scrollTop = 0;
    }
    if (d && !chatBusy) {
      const c = store.chats.find(x => x.id === d.dataset.chatDel);
      if (!c || !confirm(`"${c.title || 'এই চ্যাট'}" মুছে ফেলবেন? (এর থেকে বানানো ট্রিপ থেকে যাবে)`)) return;
      store.chats = store.chats.filter(x => x !== c);
      if (chat === c) chat = [...store.chats].sort((a, b) => b.at - a.at)[0] || (store.chats.push(newChat()), store.chats[0]);
      saveChat();
      renderChat();
    }
  });
  $('#chatForm').addEventListener('submit', e => {
    e.preventDefault();
    if (chatBusy) { chatStop = true; return; }
    if (rec) rec.stop();
    const text = $('#chatInput').value.trim();
    if (!text) return;
    $('#chatInput').value = '';
    growInput();
    chatSend(text);
  });
  $('#chatInput').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); $('#chatForm').requestSubmit(); }
  });
  $('#chatInput').addEventListener('input', growInput);
  $('#chatMic').addEventListener('click', micToggle);
  $('#chatEmpty').addEventListener('click', e => {
    const b = e.target.closest('[data-ask]');
    if (b) { $('#chatInput').value = LANG === 'en' ? b.innerText.trim().replace(/^\W+/u, '').replace(/\s*\n+\s*/g, ': ') : b.dataset.ask; growInput(); $('#chatInput').focus(); }
  });
  $('#chatLog').addEventListener('click', async e => {
    const c = e.target.closest('[data-copy]'), a = e.target.closest('[data-again]'), r = e.target.closest('[data-read]'), p = e.target.closest('[data-plan]');
    if (e.target.closest('[data-retry]')) return chatSend();
    if (c) {
      try { await navigator.clipboard.writeText(chat.msgs[+c.dataset.copy].text); toast('কপি হয়েছে।', 'good'); } catch (x) { toast('কপি করা গেল না।', 'bad'); }
    }
    if (a && !chatBusy) { chat.msgs.splice(+a.dataset.again); chatSend(); }
    if (r) {
      if (synth?.speaking) { synth.cancel(); return; }
      say(plainText(chat.msgs[+r.dataset.read].text), true);
    }
    if (p) chatToTrip(+p.dataset.plan, p);
  });

  // ---------- Order places from the start point (shortest path, no going back and forth) ----------
  function bestOrder(t, from) {
    const done = t.stops.filter(s => s.done), left = t.stops.filter(s => !s.done);
    if (!from || !left.length) return false;
    const pool = [...left], pts = [from];
    let cur = from;
    while (pool.length) {
      let bi = 0, bd = Infinity;
      pool.forEach((s, i) => { const d = distM(cur, s); if (d < bd) { bd = d; bi = i; } });
      cur = pool.splice(bi, 1)[0];
      pts.push(cur);
    }
    // 2-opt: undo crossings in the path; the start point stays first
    for (let pass = 0, better = true; better && pass < 60; pass++) {
      better = false;
      for (let i = 1; i < pts.length - 1; i++) {
        for (let k = i + 1; k < pts.length; k++) {
          const a = pts[i - 1], b = pts[i], c = pts[k], d = pts[k + 1];
          const before = distM(a, b) + (d ? distM(c, d) : 0);
          const after = distM(a, c) + (d ? distM(b, d) : 0);
          if (after < before - 1) { pts.splice(i, k - i + 1, ...pts.slice(i, k + 1).reverse()); better = true; }
        }
      }
    }
    const next = done.concat(pts.slice(1));
    const changed = next.some((s, i) => s !== t.stops[i]);
    if (changed) t.stops = next;
    return changed;
  }

  // Before the trip starts, the start point follows where you are and the order follows it
  async function refreshStart() {
    const t = trip();
    if (!t || t.start?.fixed || liveTripId === t.id || t.status === 'done') return;
    let p;
    try { p = await getPos(15000); } catch (e) { if (trip() === t) renderHead(e.code === 1 ? 'denied' : 'nopos'); return; }
    if (trip() !== t || t.start?.fixed) return;
    t.start = { lat: p.lat, lng: p.lng, at: Date.now(), fixed: false };
    const changed = t.autoOrder !== false && bestOrder(t, t.start);
    save();
    if (changed) { toast('আপনার লোকেশন অনুযায়ী জায়গাগুলোর ক্রম বদলানো হলো।'); nextShownId = null; renderTrip(); }
    else { renderHead(); MapView.setStops(t.stops, t.start); if (needNextRoute(t)) renderNext(); }
  }

  function startPlanWatch() {
    clearInterval(planTimer);
    refreshStart();
    planTimer = setInterval(() => { if (document.visibilityState === 'visible') refreshStart(); }, 60000);
  }

  // ---------- GPS ----------
  function getPos(maxAge = 60000) {
    if (lastPos && Date.now() - lastPos.t < maxAge) return Promise.resolve(lastPos);
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error('GPS নেই'));
      navigator.geolocation.getCurrentPosition(
        p => { lastPos = { lat: p.coords.latitude, lng: p.coords.longitude, t: Date.now() }; resolve(lastPos); },
        e => reject(e), { enableHighAccuracy: true, timeout: 10000, maximumAge: Math.min(maxAge, 30000) });
    });
  }

  async function keepScreenOn(on) {
    try {
      if (on && 'wakeLock' in navigator && document.visibilityState === 'visible') wakeLock = await navigator.wakeLock.request('screen');
      if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => { if (liveTripId && document.visibilityState === 'visible') keepScreenOn(true); });

  function onPos(lat, lng, isDemo, acc, heading, speed) {
    lastPos = { lat, lng, t: Date.now() };
    if (!isDemo) updateMoving(lastPos, speed);
    MapView.setMe(lat, lng, heading);
    if (followMe) { MapView.panTo(lat, lng, 17); followMe = false; }
    else if (follow && liveTripId === tripId) MapView.panTo(lat, lng);
    const t = liveTrip();
    if (!t) return;
    let changed = false;
    if (!isDemo && (acc == null || acc <= 60)) recordTrack(t, lastPos);
    if (!isDemo) { pushLivePos(t); pushSharePos(t); }
    if (fixStartPending && !isDemo) {
      fixStartPending = false;
      t.start = { lat, lng, at: Date.now(), fixed: true };
      if (t.autoOrder !== false) bestOrder(t, t.start);
      changed = true;
      toast('এখানকার লোকেশনটা শুরুর জায়গা হিসেবে সেভ হলো।', 'good');
    }
    for (const s of t.stops) {
      if (!s.done && distM(lastPos, s) <= (+settings.radius || 300)) {
        s.done = true;
        s.doneAt = Date.now();
        changed = true;
        toast(`🎉 ${isDemo ? '[ডেমো] ' : ''}"${s.name}"-এ পৌঁছে গেছেন! পয়েন্টটি লাল হয়ে গেল।`, 'good');
        say(`${s.name}-এ পৌঁছে গেছেন!`);
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      }
    }
    const nx = nextStop(t);
    if (changed) {
      if (!nx) { t.status = 'done'; toast('🎉 ট্রিপ সম্পূর্ণ! সব জায়গায় পৌঁছে গেছেন।', 'good'); say('ট্রিপ সম্পূর্ণ! সব জায়গায় পৌঁছে গেছেন।'); stopLive(); }
      save();
      if (tripId === t.id) renderTrip(); else if (!tripId) renderHome();
    }
    $('#liveStatus').textContent = nx
      ? `${isDemo ? 'ডেমো চলছে' : 'লাইভ GPS চালু'} · পরের গন্তব্য "${nx.name}" ${distText(distM(lastPos, nx))} দূরে`
      : 'সব জায়গা ঘোরা হয়ে গেছে';
    if (tripId === t.id) {
      if (needNextRoute(t)) renderNext();
      else if (nav && nav.toId === nx?.id) navStep(lastPos, acc);
      if (t.group) { renderCrew(); checkCrew(); }
    }
  }

  // Keep a point every 25 m (at most 3000), and save every few points
  let trackUnsaved = 0, trackSavedAt = 0;
  function recordTrack(t, p) {
    t.track = t.track || [];
    const last = t.track[t.track.length - 1];
    if (last && distM({ lat: last[0], lng: last[1] }, p) < 25) return;
    t.track.push([+p.lat.toFixed(5), +p.lng.toFixed(5), Math.round(p.t / 1000)]);
    if (t.track.length > 3000) t.track = t.track.filter((_, i) => i % 2 === 0);
    if (tripId === t.id) MapView.setTrack(t.track);
    if (++trackUnsaved >= 5 || Date.now() - trackSavedAt > 60000) { trackUnsaved = 0; trackSavedAt = Date.now(); save(); }
  }
  const trackLen = tr => { let d = 0; for (let i = 1; i < (tr || []).length; i++) d += distM({ lat: tr[i - 1][0], lng: tr[i - 1][1] }, { lat: tr[i][0], lng: tr[i][1] }); return d; };

  function startLive(resumeTrip) {
    const t = resumeTrip || trip();
    if (!t?.stops.length) return toast('আগে কয়েকটা জায়গা যোগ করুন।', 'bad');
    if (!nextStop(t)) return toast('এই ট্রিপের সব জায়গা আগেই লাল (ঘোরা) হয়ে গেছে।', 'bad');
    if (!navigator.geolocation) return toast('এই ব্রাউজারে GPS নেই।', 'bad');
    stopLive();
    liveTripId = t.id;
    t.status = 'active';
    t.paused = false;
    t.liveAt = Date.now();
    fixStartPending = !t.start?.fixed;
    save();
    followMe = true; follow = true; offCount = 0; track = []; moving = { state: '', kmh: 0 };
    $('#liveStatus').textContent = 'GPS লোকেশন খোঁজা হচ্ছে…';
    watchId = navigator.geolocation.watchPosition(
      p => onPos(p.coords.latitude, p.coords.longitude, false, p.coords.accuracy,
        p.coords.speed > 0.7 && p.coords.heading != null && !isNaN(p.coords.heading) ? p.coords.heading : null, p.coords.speed),
      e => {
        // Standing still: the phone sends no new point and the browser calls it a timeout. Not a problem.
        if (e.code !== 1 && lastPos && Date.now() - lastPos.t < 120000) return;
        toast(e.code === 1 ? 'লোকেশনের অনুমতি দিন (ব্রাউজার সেটিংসে Location → Allow)।' : 'GPS সিগন্যাল পাওয়া যাচ্ছে না, খোলা জায়গায় যান।', 'bad');
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    keepScreenOn(true);
    nextShownId = null;
    if (tripId === t.id) renderTrip(); else if (!tripId) renderHome();
  }

  // A started trip keeps tracking whenever the app is opened again, until you stop it or it is finished
  async function resumeLive() {
    if (liveTripId || !navigator.geolocation) return;
    const t = db.trips.filter(x => x.status === 'active' && !x.paused && x.stops.some(s => !s.done))
      .sort((a, b) => (b.liveAt || 0) - (a.liveAt || 0))[0];
    if (!t) return;
    try {
      // Only when location was already allowed; never surprise someone with a permission prompt
      const st = await navigator.permissions?.query({ name: 'geolocation' });
      if (st && st.state !== 'granted') return;
    } catch (e) {}
    if (liveTripId) return;
    startLive(t);
    toast(`"${t.name}" ট্রিপ চলছে, লাইভ GPS আবার চালু হলো।`, 'good');
  }

  function startDemo() {
    const t = trip();
    const left = t?.stops.filter(s => !s.done) || [];
    if (!left.length) return toast('কোনো সবুজ জায়গা বাকি নেই।', 'bad');
    stopLive();
    liveTripId = t.id;
    let i = 0;
    toast('ডেমো: আপনার অবস্থান একে একে প্রতিটা সবুজ জায়গায় যাবে।', 'good');
    const step = () => {
      if (i >= left.length || liveTripId !== t.id) return stopLive();
      const s = left[i++];
      onPos(s.lat + 0.0004, s.lng + 0.0004, true);
      MapView.panTo(s.lat, s.lng, 14);
    };
    step();
    demoTimer = setInterval(step, 2500);
    renderLiveButtons();
  }

  function stopLive() {
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    if (demoTimer) clearInterval(demoTimer);
    watchId = null; demoTimer = null; liveTripId = null; fixStartPending = false; follow = false;
    keepScreenOn(false);
    $('#liveStatus').textContent = 'GPS বন্ধ আছে';
    renderLiveButtons();
  }

  // ---------- Rendering ----------
  function renderHome() {
    const noKeys = !mapsKey() || !aiReady();
    $('#keyHint').hidden = !noKeys;
    $('#keyHint').innerHTML = `<b>Key এখনো দেওয়া হয়নি।</b> ${!mapsKey() ? 'Google Maps key ছাড়াও OpenStreetMap ম্যাপ আর জায়গা খোঁজা চলবে, কিন্তু বাস/মেট্রোর রাস্তা অ্যাপে দেখাবে না।' : ''} ${!aiReady() ? 'AI প্ল্যানের জন্য Gemini key লাগবে।' : ''} <a href="#" data-open-settings>সেটিংস খুলুন</a>`;
    const trips = [...db.trips].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    $('#tripList').innerHTML = trips.length ? trips.map(t => {
      const done = t.stops.filter(s => s.done).length, n = t.stops.length;
      const st = { planning: ['প্ল্যান চলছে', ''], active: [t.paused ? 'থেমে আছে' : 'চলছে', 'active'], done: ['সম্পূর্ণ', 'done'] }[t.status] || ['প্ল্যান চলছে', ''];
      return `<article class="trip-card" data-trip="${esc(t.id)}">
        <div class="row"><h3>${esc(t.name)}</h3><span class="chip ${st[1]}">${st[0]}</span></div>
        <p class="muted" style="margin:0">${esc(fmtDate(t.startDate))} · ${bn(t.days || 1)} দিন · ${bn(n)}টি জায়গা${t.group ? ` · 👥 ${bn(t.members.length)} জন` : ''}${t.share ? ' · 🔗' : ''}</p>
        <div class="bar"><span style="width:${n ? Math.round(done / n * 100) : 0}%"></span></div>
        <p class="muted" style="margin:0">${t.stops.slice(0, 4).map(s => esc(s.name)).join(' → ')}${n > 4 ? ' …' : ''}</p>
      </article>`;
    }).join('') : '<p class="muted">এখনো কোনো ট্রিপ নেই। "নতুন ট্রিপ বানান" চাপুন।</p>';
  }

  function renderHead(posProblem) {
    const t = trip();
    const done = t.stops.filter(s => s.done).length, n = t.stops.length;
    const st = t.start;
    const ago = st ? Math.round((Date.now() - st.at) / 60000) : 0;
    let startLine;
    if (st?.fixed) startLine = `🏠 শুরুর জায়গা সেভ হয়েছে (${esc(new Date(st.at).toLocaleString(LOCALE, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }))}) <button type="button" class="btn small" data-start-auto>↺ আবার অটো করুন</button>`;
    else if (t.status === 'done') startLine = '';
    else if (posProblem === 'denied') startLine = '🏠 শুরুর জায়গা: লোকেশনের অনুমতি দিন, তাহলে আপনার এখনকার জায়গা থেকে ক্রম সাজানো হবে।';
    else if (posProblem === 'nopos' && !st) startLine = '🏠 শুরুর জায়গা: লোকেশন পাওয়া যাচ্ছে না।';
    else if (st) startLine = `🏠 শুরুর জায়গা: আপনার এখনকার লোকেশন (অটো, ${ago < 1 ? 'এইমাত্র' : bn(ago) + ' মিনিট আগে'} দেখা)। "ট্রিপ শুরু করুন" চাপলে সেই জায়গাটা সেভ হবে।`;
    else startLine = '🏠 শুরুর জায়গা: আপনার লোকেশন খোঁজা হচ্ছে…';
    const auto = t.autoOrder !== false;
    const autoBtn = t.status === 'done' ? '' : `<button type="button" class="btn small ${auto ? 'green' : ''}" data-auto-order>${auto ? '🧭 অটো সাজানো: চালু' : '🧭 অটো সাজানো: বন্ধ (চালু করুন)'}</button>`;
    $('#tripHead').innerHTML = `
      <div class="row"><a href="#">← সব ট্রিপ</a>
        <div class="wrap"><button type="button" class="btn small" data-edit-trip>✏️ বদলান</button><button type="button" class="btn small" data-del-trip>🗑 মুছুন</button></div></div>
      <h1>${esc(t.name)}</h1>
      <p class="muted" style="margin:0">${esc(fmtDate(t.startDate))} · ${bn(t.days || 1)} দিন · ${bn(done)}/${bn(n)} জায়গা ঘোরা হয়েছে</p>
      <div class="bar"><span style="width:${n ? Math.round(done / n * 100) : 0}%"></span></div>
      <div class="wrap">
        <button type="button" class="btn small primary" data-share-trip>📤 শেয়ার / PDF${t.share ? ' · 🔗 লিংক চালু' : ''}</button>
        ${CLOUD_ON ? `<button type="button" class="btn small ${t.group ? 'green' : ''}" data-crew>👥 ${t.group ? `${bn(t.members.length)} জন একসাথে` : 'বন্ধুকে যোগ করুন'}</button>` : ''}
      </div>
      ${startLine ? `<p class="muted" style="margin:0">${startLine}</p>` : ''}
      ${autoBtn ? `<div class="wrap">${autoBtn}<span class="muted">${auto ? 'কাছের জায়গা আগে, এক পথে সাজানো থাকবে।' : 'আপনার/AI-এর সাজানো ক্রম রাখা আছে।'}</span></div>` : ''}`;
  }

  const dayInfo = (t, n) => (t.plan?.days || []).find(d => +d.day === +n) || {};
  const tipsHtml = p => p?.tips?.length ? `<p><b>💡 জরুরি টিপস:</b></p><ul class="tips">${p.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';

  function renderPlan() {
    const p = trip().plan;
    if (!p?.summary) return;
    const ids = trip().stops.map(s => s.id).join(',');
    const drift = p.order && p.order !== ids ? '<p><b>ℹ️ ক্রম বদলেছে:</b> AI-এর লেখা সময়গুলো এখনকার ক্রমের সঙ্গে নাও মিলতে পারে। দরকার হলে আবার AI প্ল্যান বানান।</p>' : '';
    const t0 = trip(), shut = t0.stops.filter(s => !s.done && (hoursCheck(t0, s)?.closed || hoursCheck(t0, s)?.late));
    const shutHtml = shut.length ? `<p class="warn-line"><b>⚠️ Google-এর খোলার সময় অনুযায়ী:</b> ${shut.map(s => `${esc(s.name)} (${esc(hoursWarn(hoursCheck(t0, s), s.plan || {}).replace('⚠️ ', ''))})`).join(', ')}</p>` : '';
    $('#planBox').innerHTML = `<p>${esc(p.summary)}</p>${shutHtml}${drift}${p.warnings ? `<p><b>⚠️ সাবধান:</b> ${esc(p.warnings)}</p>` : ''}${tipsHtml(p)}<p class="muted">AI-এর লেখা সময় ও ভাড়া আনুমানিক। আসল বাস/মেট্রো/ট্রেন প্রতিটা জায়গার "রাস্তা দেখুন" বাটনে Google থেকে দেখে নিন।</p>`;
  }

  function renderStops() {
    const t = trip();
    const nx = nextStop(t);
    let lastDay = null;
    $('#stops').innerHTML = t.stops.length ? t.stops.map((s, i) => {
      const p = s.plan || {}, hc = hoursCheck(t, s);
      const prev = i > 0 ? t.stops[i - 1] : null;
      const linkFrom = prev || (t.start?.fixed ? t.start : null);
      let dayHead = '';
      if ((t.days || 1) > 1 && p.day && p.day !== lastDay) {
        lastDay = p.day;
        const th = dayInfo(t, p.day).theme;
        dayHead = `<div class="day-title">দিন ${bn(p.day)}${th ? `<p class="muted">${esc(th)}</p>` : ''}</div>`;
      }
      return `${dayHead}<article class="stop ${s.done ? 'done' : ''}" id="stop-${esc(s.id)}">
        <div class="stop-top">
          <span class="num">${bn(i + 1)}</span>
          <div class="stop-title"><h3>${esc(s.name)}</h3>${s.address ? `<p class="muted" style="margin:0">${esc(s.address)}</p>` : ''}</div>
          <span class="badge">${s.done ? 'পৌঁছে গেছি' : (s === nx ? 'পরের গন্তব্য' : 'বাকি')}</span>
        </div>
        ${p.arrive || p.whatToDo ? `<div class="plan">
          ${p.arrive ? `<span class="chip">🕘 ${esc(p.arrive)}${p.stayMinutes ? ` · ${bn(p.stayMinutes)} মিনিট থাকুন` : ''}</span>` : ''}
          ${p.howToReach ? `<p><b>কীভাবে যাবেন:</b> ${esc(p.howToReach)}</p>` : ''}
          ${p.whatToDo ? `<p><b>কী করবেন:</b> ${esc(p.whatToDo)}</p>` : ''}
          ${hc ? '' : p.hours ? `<p><b>খোলার সময়:</b> ${esc(p.hours)}</p>` : ''}
          ${p.tips ? `<p><b>টিপস:</b> ${esc(p.tips)}</p>` : ''}
        </div>` : ''}
        ${hc ? `<details class="gh ${hc.closed || hc.late ? 'warn' : ''}"><summary>🕒 <b>খোলার সময় (Google):</b> ${esc(hc.line || 'সপ্তাহের সময় দেখুন')}${hoursWarn(hc, p) ? ` <b>${esc(hoursWarn(hc, p))}</b>` : ''}</summary>${hc.week.map(x => `<div>${esc(x)}</div>`).join('')}</details>` : ''}
        ${s.approx ? `<p class="approx">📍 ম্যাপে এই নামে ঠিক জায়গাটা পাওয়া যায়নি, পিনটা AI-এর আন্দাজে বসানো। <button type="button" class="btn small" data-act="fix" data-id="${esc(s.id)}">🔍 ঠিক করুন</button></p>` : ''}
        ${s.note ? `<p class="note">📝 ${esc(s.note)}</p>` : ''}
        ${CLOUD_ON ? thumbsHtml(s.id) : ''}
        <div class="route" id="route-${esc(s.id)}"></div>
        <div class="wrap">
          ${CLOUD_ON ? `<button type="button" class="btn small accent" data-act="photo" data-id="${esc(s.id)}">📷 ছবি তুলুন</button>` : ''}
          <button type="button" class="btn small" data-act="note" data-id="${esc(s.id)}">📝 ${s.note ? 'নোট বদলান' : 'নোট'}</button>
          <button type="button" class="btn small primary" data-act="route" data-id="${esc(s.id)}">🚇 ${prev ? 'আগের জায়গা থেকে রাস্তা' : 'শুরুর জায়গা থেকে রাস্তা'}</button>
          <a class="btn small" href="${gmapsUrl(s, linkFrom)}" target="_blank" rel="noopener">🧭 Google Maps</a>
          <button type="button" class="btn small ${s.done ? '' : 'red'}" data-act="done" data-id="${esc(s.id)}">${s.done ? '↺ আবার বাকি করুন' : '✓ পৌঁছে গেছি'}</button>
          <button type="button" class="btn small" data-act="up" data-id="${esc(s.id)}" aria-label="উপরে নিন">↑</button>
          <button type="button" class="btn small" data-act="down" data-id="${esc(s.id)}" aria-label="নিচে নিন">↓</button>
          <button type="button" class="btn small" data-act="del" data-id="${esc(s.id)}" aria-label="মুছুন">✕</button>
        </div>
      </article>`;
    }).join('') : '<p class="muted">এখনো কোনো জায়গা নেই। উপরে নাম খুঁজে বা ম্যাপে ট্যাপ করে যোগ করুন।</p>';
  }

  // Re-ask Google only when the next place changes or you have moved a fair way
  let nextFrom = null, nextAt = 0;
  function needNextRoute(t) {
    const nx = nextStop(t);
    if (!nx || !lastPos) return false;
    if (nx.id !== nextShownId || !nextRouted) return true;
    if (liveTripId === t.id && nav && nav.toId === nx.id) return false;   // live: re-route only when you leave the road
    return !!nextFrom && distM(nextFrom, lastPos) > 500 && Date.now() - nextAt > 50000;
  }

  function renderNext(reroute) {
    const t = trip();
    const box = $('#nextBox');
    const nx = nextStop(t);
    const live = liveTripId === t.id;
    const planning = !live && !t.start?.fixed && t.status !== 'done';
    if (!nx || (!live && !planning)) { box.hidden = true; nextShownId = null; return; }
    if (reroute !== true || nextShownId !== nx.id) reroute = false;
    nextShownId = nx.id;
    box.hidden = false;
    const keep = reroute ? $('#nextRoute')?._o : null;
    box.innerHTML = `<h2>${live ? 'পরের গন্তব্য' : 'এখান থেকে প্রথম গন্তব্য'}: ${esc(nx.name)}</h2>
      ${live ? '' : '<p class="muted" style="margin:0">আপনি যেখানে আছেন সেখান থেকে Google-এর আসল রাস্তা। আপনি সরে গেলে (৫০০ মিটারের বেশি) রাস্তা নিজে থেকেই আবার খোঁজা হবে।</p>'}
      ${live ? '<p id="navLine" class="nav-line">🧭 আপনার লোকেশন দেখা হচ্ছে…</p>' : ''}
      <div class="route" id="nextRoute"></div>
      <div class="wrap"><a id="nextGmaps" class="btn green" href="${gmapsUrl(nx)}" target="_blank" rel="noopener">🧭 Google Maps-এ রাস্তা</a>
        ${live && CLOUD_ON ? '<button type="button" class="btn accent" data-photo-here>📷 ছবি তুলুন</button>' : ''}
        ${live ? `<button type="button" class="btn small" data-follow>${follow ? '🎯 আপনাকে অনুসরণ করছে' : '🎯 আমাকে অনুসরণ করুন'}</button>` : ''}
        ${live && window.speechSynthesis ? `<button type="button" class="btn small ${settings.voice ? 'green' : ''}" data-voice>${settings.voice ? '🔊 ভয়েস চালু' : '🔇 ভয়েস বন্ধ'}</button>` : ''}</div>`;
    nav = null;
    if (keep) $('#nextRoute')._o = keep;
    nextRouted = !!lastPos;
    if (lastPos) { nextFrom = { lat: lastPos.lat, lng: lastPos.lng }; nextAt = Date.now(); showRoute(lastPos, nx, $('#nextRoute'), reroute); }
    else $('#nextRoute').innerHTML = '<p class="muted">আপনার লোকেশন পেলেই এখান থেকে রাস্তা দেখাবে।</p>';
  }

  $('#nextBox').addEventListener('click', e => {
    const vb = e.target.closest('[data-voice]');
    if (vb) {
      settings.voice = !settings.voice;
      write(SET_KEY, settings);
      vb.className = 'btn small ' + (settings.voice ? 'green' : '');
      vb.textContent = settings.voice ? '🔊 ভয়েস চালু' : '🔇 ভয়েস বন্ধ';
      if (settings.voice) {
        say('ভয়েস চালু হলো। মোড় আসার আগে বলে দেব।', true);
        setTimeout(() => { if (!voiceFor(LANG === 'en' ? 'en-IN' : 'bn-IN') && speechSynthesis.getVoices().length) toast('ফোনে বাংলা ভয়েস পাওয়া যায়নি। ফোনের Settings → Text-to-speech → Google-এ বাংলা ভয়েস ডাউনলোড করুন।', 'bad'); }, 1500);
      } else speechSynthesis.cancel();
    }
    if (e.target.closest('[data-follow]') && lastPos) {
      follow = true;
      MapView.panTo(lastPos.lat, lastPos.lng, 17);
      e.target.closest('[data-follow]').textContent = '🎯 আপনাকে অনুসরণ করছে';
    }
  });

  function renderLiveButtons() {
    const on = !!liveTripId && liveTripId === tripId;
    $('#liveBtn').textContent = on && watchId !== null ? '⏹ ট্র্যাকিং বন্ধ করুন' : '▶ ট্রিপ শুরু করুন (লাইভ GPS)';
    $('#liveBtn').className = 'btn ' + (on && watchId !== null ? 'red' : 'primary');
    $('#demoBtn').textContent = on && demoTimer ? '⏹ ডেমো বন্ধ' : '▶ ডেমো';
  }

  function renderTrip() {
    renderHead();
    renderMissing();
    $('#hoursBtn').hidden = !mapsKey() || !trip().stops.some(s => !s.done);
    renderPlan();
    renderStops();
    renderAlbum();
    renderExpenses();
    renderStory();
    const t = trip(), nx = nextStop(t);
    const showing = !$('#nextBox').hidden && nx && nx.id === nextShownId && nextRouted;
    const wanted = nx && (liveTripId === t.id || (!t.start?.fixed && t.status !== 'done'));
    if (!showing || !wanted || needNextRoute(t)) renderNext();
    renderLiveButtons();
    MapView.setStops(trip().stops, trip().start);
    MapView.setTrack(trip().track);
  }

  function focusStop(id) {
    const el = document.getElementById((shareOpen ? 'sstop-' : 'stop-') + id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('focus');
    setTimeout(() => el.classList.remove('focus'), 1800);
  }

  // ---------- Views ----------
  async function route() {
    const sm = location.hash.match(/^#share-([\w-]+)$/);
    if (sm) return openShare(sm[1]);
    if (shareOpen) closeShare();
    if (userDeferred) { userDeferred = false; return handleUser(deferredUser); }
    if (!ready) return;
    const isChat = location.hash === '#chat';
    $('#chatView').hidden = !isChat;
    document.body.classList.toggle('chat-open', isChat);
    if (!isChat) openChatDrawer(false);
    if (isChat) {
      $('#home').hidden = true; $('#trip').hidden = true;
      tripId = null; clearInterval(planTimer); watchCrew(null);
      renderChat(); window.scrollTo(0, 0); resumeLive();
      return;
    }
    const m = location.hash.match(/^#trip-([\w-]+)$/);
    const t = m && db.trips.find(x => x.id === m[1]);
    $('#home').hidden = !!t;
    $('#trip').hidden = !t;
    if (!t) { tripId = null; clearInterval(planTimer); watchCrew(null); renderHome(); resumeLive(); return; }
    if (tripId !== t.id) endFix();
    tripId = t.id;
    watchTripPhotos(t.id);
    watchCrew(t);
    $('#planBox').innerHTML = '<p class="muted">জায়গাগুলো যোগ করে AI বাটনে চাপুন। AI জায়গার ক্রম, সময়, কোথায় কী দেখবেন আর কী সাবধানে থাকবেন সব সাজিয়ে দেবে।</p>';
    $('#searchResults').innerHTML = '';
    await MapView.init();
    if (!MapView.dragHooked) {
      MapView.dragHooked = true;
      MapView.onDrag(() => {
        if (!follow) return;
        follow = false;
        const b = $('[data-follow]'); if (b) b.textContent = '🎯 আমাকে অনুসরণ করুন';
      });
    }
    MapView.resize();
    MapView.setRoute(null);
    renderTrip();
    MapView.fit(t.stops.length ? t.stops : (lastPos ? [lastPos] : []));
    window.scrollTo(0, 0);
    startPlanWatch();
    resumeLive();
  }
  window.addEventListener('hashchange', route);

  // ---------- Adding places ----------
  function addStop(p) {
    if (p.needsName) {
      const name = (prompt('এই জায়গার নাম লিখুন (যেমন: নন্দন)') || '').trim();
      p = { ...p, name: name || 'পিন করা জায়গা' };
    }
    const t = trip();
    t.stops.push({ id: uid(), name: p.name, address: p.address || '', lat: p.lat, lng: p.lng, done: false });
    if (t.status === 'done') t.status = 'planning';
    if (t.autoOrder !== false && t.start && liveTripId !== t.id) bestOrder(t, t.start);
    save();
    renderTrip();
    MapView.panTo(p.lat, p.lng);
    toast(`"${p.name}" যোগ হলো।`, 'good');
  }

  function onMapTap(lat, lng) {
    if (!tapAdd) return;
    const name = (prompt('এই জায়গার নাম লিখুন') || '').trim();
    if (!name) return;
    addStop({ name, address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`, lat, lng });
    setTapAdd(false);
  }

  function setTapAdd(on) {
    tapAdd = on;
    $('#tapHint').hidden = !on;
    $('#tapAddBtn').textContent = on ? '✕ ট্যাপ করে যোগ বন্ধ' : '📍 ম্যাপে ট্যাপ করে যোগ';
  }

  // Fixing a place from an AI plan: the search result you pick takes that place's spot, keeping its plan
  let fixing = null;
  function startFix(f) {
    fixing = f;
    $('#fixHint').hidden = false;
    $('#fixName').textContent = f.name;
    $('#searchInput').value = f.q;
    $('#searchInput').closest('.panel').scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
    $('#searchForm').requestSubmit();
  }
  function endFix() { fixing = null; $('#fixHint').hidden = true; }
  $('#fixCancel').addEventListener('click', endFix);
  function applyFix(r) {
    const t = trip(), f = fixing;
    endFix();
    if (f.stopId) {
      const s = t.stops.find(x => x.id === f.stopId);
      if (!s) return;
      Object.assign(s, { lat: r.lat, lng: r.lng, address: r.address || s.address });
      delete s.approx;
      if (r.gh) s.gh = r.gh;
    } else {
      const m = (t.missing || [])[f.missingIdx];
      if (!m) return;
      t.missing.splice(f.missingIdx, 1);
      if (!t.missing.length) delete t.missing;
      const s = { id: uid(), name: m.name, address: r.address || m.address || '', lat: r.lat, lng: r.lng, done: false, plan: m.plan };
      if (r.gh) s.gh = r.gh;
      // goes in by day and time, among the places of the plan
      const key = x => (+x.plan?.day || 99) * 1440 + (/^(\d{1,2}):(\d{2})/.test(x.plan?.arrive || '') ? +RegExp.$1 * 60 + +RegExp.$2 : 1439);
      const at = t.stops.findIndex(x => !x.done && key(x) > key(s));
      if (at < 0) t.stops.push(s); else t.stops.splice(at, 0, s);
      if (t.plan) t.plan.order = t.stops.map(x => x.id).join(',');
    }
    if (t.status === 'done') t.status = 'planning';
    save();
    renderTrip();
    MapView.panTo(r.lat, r.lng);
    toast(`"${f.name}" ম্যাপে ঠিক জায়গায় বসানো হলো, প্ল্যানের সব details আছে।`, 'good');
  }
  function renderMissing() {
    const t = trip(), box = $('#missingBox');
    const list = t?.missing || [];
    box.hidden = !list.length;
    box.innerHTML = list.length ? `<b>⚠️ প্ল্যানের এই জায়গাগুলো ম্যাপে পাওয়া যায়নি।</b> খুঁজে বসালে প্ল্যানের সময় আর details সহ ঠিক জায়গায় ঢুকে যাবে:
      <div class="wrap">${list.map((m, i) => `<span class="miss"><span>${esc(m.name)}</span><button type="button" class="btn small" data-miss="${i}">🔍 খুঁজুন</button><button type="button" class="btn small" data-miss-drop="${i}" aria-label="বাদ দিন">✕</button></span>`).join('')}</div>` : '';
  }
  $('#missingBox').addEventListener('click', e => {
    const t = trip();
    const a = e.target.closest('[data-miss]'), d = e.target.closest('[data-miss-drop]');
    if (a) { const m = t.missing[+a.dataset.miss]; startFix({ missingIdx: +a.dataset.miss, name: m.name, q: m.query || m.name }); }
    if (d) {
      t.missing.splice(+d.dataset.missDrop, 1);
      if (!t.missing.length) delete t.missing;
      endFix(); save(); renderMissing();
    }
  });

  let lastResults = [];
  $('#searchForm').addEventListener('submit', async e => {
    e.preventDefault();
    const q = $('#searchInput').value.trim();
    if (!q) return;
    const box = $('#searchResults');
    box.innerHTML = '<p class="muted">খোঁজা হচ্ছে…</p>';
    try {
      const direct = await resolveDirect(q);
      if (!direct && /(maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(q)) {
        box.innerHTML = '<p class="muted">Google Maps-এর ছোট লিংক (maps.app.goo.gl) থেকে ব্রাউজার লোকেশন বের করতে পারে না। Google Maps-এ Share কার্ডে যে সংখ্যা (যেমন 22.542089, 88.345614) বা প্লাস কোড (যেমন G8RW+R64 Kolkata) লেখা থাকে, সেটা এখানে পেস্ট করুন।</p>';
        return;
      }
      lastResults = direct ? [direct] : await searchPlaces(q, fixing?.stopId ? trip().stops.find(x => x.id === fixing.stopId) : null, { hours: !!fixing });
      userCache.at = 0;
      box.innerHTML = lastResults.length ? lastResults.map((r, i) => `<div class="result"><div><b>${esc(r.name || (r.kind === 'pluscode' ? '📍 প্লাস কোডের জায়গা' : '📍 এই লোকেশন'))}</b><span class="muted">${esc(r.address || '')}</span></div><button type="button" class="btn small green" data-add="${i}">➕ যোগ</button></div>`).join('')
        : '<p class="muted">কিছু পাওয়া গেল না। অন্য নামে বা শহরের নাম জুড়ে খুঁজুন।</p>';
    } catch (err) {
      box.innerHTML = `<p class="muted">খোঁজা গেল না (${esc(err.message)})। ${MapView.kind === 'g' ? 'key-তে Places API (New) চালু আছে কিনা দেখুন।' : 'ইন্টারনেট দেখুন।'}</p>`;
    }
  });
  $('#searchResults').addEventListener('click', e => {
    const b = e.target.closest('[data-add]');
    if (!b) return;
    const r = lastResults[+b.dataset.add];
    if (fixing && !r.needsName) applyFix(r); else addStop(r);
    b.closest('.result').remove();
  });
  $('#tapAddBtn').addEventListener('click', () => setTapAdd(!tapAdd));

  // ---------- Stop card buttons ----------
  $('#stops').addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const t = trip();
    const i = t.stops.findIndex(s => s.id === b.dataset.id);
    if (i < 0) return;
    const s = t.stops[i];
    const act = b.dataset.act;
    if (act === 'photo') return takePhoto(s.id);
    if (act === 'fix') return startFix({ stopId: s.id, name: s.name, q: s.query || s.name });
    if (act === 'note') {
      const v = prompt(`"${s.name}" নিয়ে কিছু লিখে রাখুন (যেমন: এখানকার চা দারুণ)`, s.note || '');
      if (v === null) return;
      s.note = v.trim().slice(0, 1000);
      save(); renderStops(); renderStory();
      return;
    }
    if (act === 'route') {
      const box = document.getElementById('route-' + s.id);
      let from = t.stops[i - 1] || t.start;
      if (!from) {
        box.innerHTML = '<p class="muted">আপনার লোকেশন নেওয়া হচ্ছে…</p>';
        try { from = await getPos(); } catch (err) { box.innerHTML = '<p class="muted">লোকেশন পাওয়া গেল না। লোকেশনের অনুমতি দিন, বা Google Maps বাটন ব্যবহার করুন।</p>'; return; }
      }
      return showRoute(from, s, box);
    }
    if (act === 'done') { s.done = !s.done; s.doneAt = s.done ? Date.now() : null; t.status = t.stops.every(x => x.done) ? 'done' : (liveTripId === t.id ? 'active' : 'planning'); }
    if ((act === 'up' || act === 'down') && t.autoOrder !== false) { t.autoOrder = false; toast('নিজে সাজালেন, তাই অটো সাজানো বন্ধ হলো। উপরের বাটনে আবার চালু করা যায়।'); }
    if (act === 'up' && i > 0) [t.stops[i - 1], t.stops[i]] = [t.stops[i], t.stops[i - 1]];
    if (act === 'down' && i < t.stops.length - 1) [t.stops[i + 1], t.stops[i]] = [t.stops[i], t.stops[i + 1]];
    if (act === 'del') { if (!confirm(`"${s.name}" মুছে দেবেন?`)) return; t.stops.splice(i, 1); }
    save();
    nextShownId = null;
    renderTrip();
  });

  // ---------- AI button ----------
  $('#aiBtn').addEventListener('click', async () => {
    const t = trip();
    if (!aiReady()) { toast('AI প্ল্যানের জন্য সেটিংসে Gemini key দিন।', 'bad'); return openSettings(); }
    if (!t.stops.length) return toast('আগে জায়গাগুলো যোগ করুন।', 'bad');
    const btn = $('#aiBtn');
    btn.disabled = true;
    btn.textContent = '🤖 AI প্ল্যান বানাচ্ছে…';
    $('#planBox').innerHTML = '<p class="muted">আপনার লোকেশন নিয়ে AI প্ল্যান বানাচ্ছে, ১৫–৩০ সেকেন্ড লাগতে পারে…</p>';
    showLoader('🤖 AI আপনার প্ল্যান বানাচ্ছে…', `${bn(t.stops.length)}টি জায়গা · ১৫–৩০ সেকেন্ড লাগতে পারে`);
    let origin = null;
    if (t.start?.fixed) origin = t.start;
    else { try { origin = await getPos(); } catch (e) { origin = t.start || null; } }
    try {
      applyPlan(t, await aiPlan(t, origin));
      save();
      renderTrip();
      MapView.fit(t.stops);
      toast('AI প্ল্যান তৈরি হয়েছে, জায়গাগুলো সেই ক্রমে সাজানো হলো।', 'good');
    } catch (err) {
      $('#planBox').innerHTML = `<p class="muted">AI প্ল্যান বানানো গেল না (${esc(err.message)})। ${CLOUD_ON ? 'একটু পরে আবার চেষ্টা করুন। বারবার হলে Firebase-এ AI Logic চালু আছে কিনা দেখুন।' : 'Gemini key আর তার restriction দেখুন।'}</p>`;
    } finally {
      hideLoader();
      btn.disabled = false;
      btn.textContent = '🤖 AI দিয়ে প্ল্যান বানান';
    }
  });

  // ---------- Real opening hours from Google for every place of the trip ----------
  $('#hoursBtn').addEventListener('click', async () => {
    const t = trip();
    if (!mapsKey()) return toast('এর জন্য Google Maps key লাগবে।', 'bad');
    const todo = t.stops.filter(s => !s.done);
    if (!todo.length) return;
    const btn = $('#hoursBtn');
    btn.disabled = true;
    showLoader('🕒 Google থেকে খোলার সময় আনছে…', '');
    let got = 0;
    try {
      for (const [i, s] of todo.entries()) {
        $('#loaderSub').textContent = `${bn(i + 1)}/${bn(todo.length)}: ${s.name}`;
        let list = [];
        try { list = await searchPlaces(s.name, s, { hours: true, max: 3, radius: 1500 }); } catch (e) { console.warn(e); }
        const hit = list.map(p => [p, distM(p, s)]).sort((a, b) => a[1] - b[1])[0];
        if (hit && hit[1] < 700 && hit[0].gh) { s.gh = hit[0].gh; got++; }
      }
      save();
      renderTrip();
      const closed = t.stops.filter(s => hoursCheck(t, s)?.closed).length, late = t.stops.filter(s => hoursCheck(t, s)?.late).length;
      toast([`${bn(got)}/${bn(todo.length)}টি জায়গার খোলার সময় পাওয়া গেল।`, closed ? `⚠️ ${bn(closed)}টি ওই দিন বন্ধ।` : '', late ? `⚠️ ${bn(late)}টিতে পৌঁছানোর সময় খোলা নাও থাকতে পারে।` : ''].filter(Boolean).join(' '), closed || late ? 'bad' : 'good');
    } finally {
      hideLoader();
      btn.disabled = false;
    }
  });

  // ---------- Live buttons ----------
  $('#liveBtn').addEventListener('click', () => {
    if (watchId !== null && liveTripId === tripId) {
      // Stopped by hand: don't restart it by itself next time
      const t = trip();
      if (t && t.status === 'active') { t.paused = true; save(); }
      stopLive();
      if (t) renderTrip();
    } else startLive();
  });
  $('#demoBtn').addEventListener('click', () => (demoTimer && liveTripId === tripId) ? stopLive() : startDemo());
  $('#fitBtn').addEventListener('click', () => MapView.fit(trip().stops));
  $('#meBtn').addEventListener('click', async () => {
    try { const p = await getPos(); MapView.setMe(p.lat, p.lng); MapView.panTo(p.lat, p.lng, 15); if (liveTripId === tripId) follow = true; }
    catch (e) { toast('লোকেশন পাওয়া গেল না। ব্রাউজারে লোকেশনের অনুমতি দিন।', 'bad'); }
  });

  // ---------- Trip dialog ----------
  let editing = null;
  function openTripDlg(t) {
    editing = t || null;
    $('#tripDlgTitle').textContent = t ? 'ট্রিপ বদলান' : 'নতুন ট্রিপ';
    $('#tripName').value = t?.name || '';
    $('#tripDate').value = t ? (t.startDate || '') : today();
    $('#tripDays').value = t?.days || 1;
    $('#tripDlg').showModal();
  }
  $('#newTripBtn').addEventListener('click', () => openTripDlg(null));
  $('#tripCancel').addEventListener('click', () => $('#tripDlg').close());
  $('#tripForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#tripName').value.trim();
    if (!name) return;
    const vals = { name, startDate: $('#tripDate').value, days: Math.max(1, +$('#tripDays').value || 1) };
    if (editing) Object.assign(editing, vals);
    else { const t = { id: uid(), status: 'planning', createdAt: Date.now(), stops: [], plan: null, ...vals }; db.trips.push(t); editing = t; }
    save();
    $('#tripDlg').close();
    if (location.hash === '#trip-' + editing.id) renderTrip();
    else location.hash = 'trip-' + editing.id;
  });
  $('#tripHead').addEventListener('click', e => {
    const t = trip();
    if (e.target.closest('[data-edit-trip]')) openTripDlg(t);
    if (e.target.closest('[data-share-trip]')) openShareDlg(t);
    if (e.target.closest('[data-crew]')) openCrewDlg(t);
    if (e.target.closest('[data-auto-order]')) {
      t.autoOrder = t.autoOrder === false;
      if (t.autoOrder && t.start && liveTripId !== t.id) bestOrder(t, t.start);
      save(); nextShownId = null; renderTrip();
      if (t.autoOrder) toast('অটো সাজানো চালু: কাছের জায়গা আগে।', 'good');
    }
    if (e.target.closest('[data-start-auto]')) {
      if (liveTripId === t.id) return toast('ট্র্যাকিং চলার সময় শুরুর জায়গা বদলানো যায় না। আগে ট্র্যাকিং বন্ধ করুন।', 'bad');
      t.start = null; save(); renderTrip(); refreshStart();
    }
    if (e.target.closest('[data-del-trip]')) {
      const own = !t.group || t.owner === cloud?.user?.uid;
      const q = !t.group ? `"${t.name}" ট্রিপটা মুছে দেবেন?`
        : own ? `"${t.name}" ট্রিপটা সবার জন্য মুছে যাবে (বন্ধুরাও আর দেখতে পাবেন না)। মুছবেন?`
        : `"${t.name}" ট্রিপটা ছেড়ে দেবেন? অন্যরা ট্রিপটা দেখতে থাকবেন।`;
      if (!confirm(q)) return;
      dropTrip(t);
    }
  });
  $('#tripList').addEventListener('click', e => {
    const c = e.target.closest('[data-trip]');
    if (c) location.hash = 'trip-' + c.dataset.trip;
  });

  // ---------- Settings dialog ----------
  function openSettings() {
    $('#setMaps').value = settings.mapsKey;
    $('#setMapsBox').hidden = !!CFG.mapsKey;
    $('#setGeminiBox').hidden = CLOUD_ON;
    $('#setModelBox').hidden = CLOUD_ON;
    $('#acctBox').hidden = !cloud?.user;
    if (cloud?.user) $('#acctEmail').textContent = cloud.user.email || '';
    $('#setGemini').value = settings.geminiKey;
    $('#setModel').value = settings.model;
    $('#setRadius').value = settings.radius;
    $('#backupText').value = '';
    $('#setDlg').showModal();
  }
  $('#settingsBtn').addEventListener('click', openSettings);
  document.addEventListener('click', e => { if (e.target.closest('[data-open-settings]')) { e.preventDefault(); openSettings(); } });
  $('#setCancel').addEventListener('click', () => $('#setDlg').close());
  $('#setForm').addEventListener('submit', e => {
    e.preventDefault();
    const oldMaps = mapsKey();
    settings.mapsKey = $('#setMaps').value.trim();
    settings.geminiKey = $('#setGemini').value.trim();
    settings.model = $('#setModel').value.trim() || 'gemini-flash-latest';
    settings.radius = Math.min(2000, Math.max(50, +$('#setRadius').value || 300));
    write(SET_KEY, settings);
    $('#setDlg').close();
    if (mapsKey() !== oldMaps) { toast('ম্যাপ বদলাতে পেজ রিলোড হচ্ছে…'); setTimeout(() => location.reload(), 800); }
    else { toast('সেটিংস সেভ হলো।', 'good'); if (!tripId) renderHome(); }
  });
  $('#exportBtn').addEventListener('click', async () => {
    const text = JSON.stringify(db);
    $('#backupText').value = text;
    try { await navigator.clipboard.writeText(text); toast('ব্যাকআপ কপি হয়েছে। কোথাও (যেমন WhatsApp-এ নিজেকে) পেস্ট করে রাখুন।', 'good'); }
    catch (e) { toast('নিচের লেখাটা নিজে কপি করে রাখুন।'); }
  });
  $('#importBtn').addEventListener('click', () => {
    try {
      const d = JSON.parse($('#backupText').value);
      if (!Array.isArray(d.trips)) throw new Error('bad');
      if (!confirm('এখনকার সব ট্রিপ বদলে ব্যাকআপের ট্রিপ আসবে। চালিয়ে যাবেন?')) return;
      db = d;
      save();
      $('#setDlg').close();
      location.hash = '';
      renderHome();
      toast('ব্যাকআপ ফেরত আনা হলো।', 'good');
    } catch (e) { toast('ব্যাকআপের লেখাটা ঠিক নেই।', 'bad'); }
  });

  // ---------- Expenses ----------
  const CATS = [['travel', '🚌', 'যাতায়াত'], ['food', '🍽', 'খাবার'], ['ticket', '🎟', 'টিকিট'], ['shop', '🛍', 'কেনাকাটা'], ['stay', '🏨', 'থাকা'], ['other', '💼', 'অন্যান্য']];
  const catOf = k => CATS.find(c => c[0] === k) || CATS[5];
  const money = n => '₹' + bn(Math.round(n).toLocaleString('en-IN'));
  function expTotal(t) { return (t.expenses || []).reduce((a, e) => a + (+e.amount || 0), 0); }

  function renderExpenses() {
    const t = trip(), box = $('#expBox');
    if (!t) return;
    const typing = box.contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.id !== 'expPeople';
    if (typing && box.dataset.trip === t.id) return;
    box.dataset.trip = t.id;
    const ex = t.expenses || [], total = expTotal(t), people = Math.max(1, +t.people || t.members?.length || 1);
    const byCat = CATS.map(c => [c, ex.filter(e => e.cat === c[0]).reduce((a, e) => a + (+e.amount || 0), 0)]).filter(x => x[1] > 0);
    const near = lastPos && liveTripId === t.id ? t.stops.map(x => [x, distM(lastPos, x)]).sort((a, b) => a[1] - b[1])[0] : null;
    const defStop = near && near[1] < 600 ? near[0].id : ([...t.stops].reverse().find(x => x.done)?.id || '');
    box.innerHTML = `<div class="row"><h2>💰 খরচ</h2><span class="exp-total">${money(total)}</span></div>
      <form id="expForm" class="exp-form">
        <input id="expAmt" type="number" inputmode="decimal" min="0" step="any" placeholder="টাকা" required />
        <input id="expWhat" placeholder="কীসের জন্য (যেমন: অটো ভাড়া)" />
        <select id="expCat">${CATS.map(c => `<option value="${c[0]}">${c[1]} ${c[2]}</option>`).join('')}</select>
        <select id="expStop"><option value="">কোনো জায়গা নয়</option>${t.stops.map(x => `<option value="${esc(x.id)}" ${x.id === defStop ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
        <button type="submit" class="btn primary">➕ যোগ করুন</button>
      </form>
      ${byCat.length ? `<div class="wrap">${byCat.map(([c, v]) => `<span class="chip">${c[1]} ${c[2]} ${money(v)}</span>`).join('')}</div>` : ''}
      <div class="wrap people"><label>কতজন মিলে ঘুরছেন <input id="expPeople" type="number" min="1" max="50" value="${people}" /></label>
        ${people > 1 && total ? `<b>মাথাপিছু ${money(total / people)}</b>` : ''}</div>
      ${ex.length ? `<ul class="exp-list">${[...ex].sort((a, b) => b.at - a.at).map(e => {
        const c = catOf(e.cat), st = t.stops.find(x => x.id === e.stopId);
        return `<li><span>${c[1]}</span><span class="exp-what">${esc(e.what || c[2])}<small class="muted">${st ? esc(st.name) + ' · ' : ''}${esc(fmtWhen(e.at))}</small></span><b>${money(e.amount)}</b><button type="button" class="btn small" data-exp-del="${esc(e.id)}" aria-label="মুছুন">✕</button></li>`;
      }).join('')}</ul>` : '<p class="muted" style="margin:0">এখনো কোনো খরচ লেখা হয়নি।</p>'}`;
  }
  $('#expBox').addEventListener('submit', e => {
    if (e.target.id !== 'expForm') return;
    e.preventDefault();
    const t = trip(), amount = +$('#expAmt').value;
    if (!(amount > 0)) return toast('টাকার অঙ্কটা লিখুন।', 'bad');
    t.expenses = t.expenses || [];
    t.expenses.push({ id: uid(), amount, what: $('#expWhat').value.trim().slice(0, 120), cat: $('#expCat').value, stopId: $('#expStop').value || null, at: Date.now() });
    document.activeElement?.blur?.();
    save(); renderExpenses(); renderStory();
    toast(`💰 ${money(amount)} খরচ যোগ হলো।`, 'good');
  });
  $('#expBox').addEventListener('click', e => {
    const d = e.target.closest('[data-exp-del]');
    if (!d) return;
    const t = trip();
    t.expenses = (t.expenses || []).filter(x => x.id !== d.dataset.expDel);
    save(); renderExpenses(); renderStory();
  });
  $('#expBox').addEventListener('change', e => {
    if (e.target.id !== 'expPeople') return;
    trip().people = Math.max(1, Math.min(50, +e.target.value || 1));
    save(); renderExpenses();
  });

  // ---------- Trip story: path, timeline, numbers, share ----------
  function storyEvents(t) {
    const ev = [];
    if (t.start?.fixed) ev.push({ at: t.start.at, kind: 'start' });
    t.stops.filter(x => x.done && x.doneAt).forEach(x => ev.push({ at: x.doneAt, kind: 'stop', s: x }));
    return ev.sort((a, b) => a.at - b.at);
  }
  function renderStory() {
    const t = trip(), box = $('#storyBox');
    if (!t) return;
    const ev = storyEvents(t), dist = trackLen(t.track), total = expTotal(t);
    const done = t.stops.filter(x => x.done).length;
    if (!ev.length && !dist && !tripPhotos.length) { box.hidden = true; return; }
    box.hidden = false;
    const times = [t.start?.fixed ? t.start.at : null, ...t.stops.map(x => x.doneAt), ...(t.track || []).map(p => p[2] * 1000)].filter(Boolean);
    const span = times.length > 1 ? Math.max(...times) - Math.min(...times) : 0;
    const stats = [
      dist ? `🚶 পথ ${distText(dist)}` : '',
      span ? `⏱ ${mins(span / 1000)}` : '',
      `📍 ${bn(done)}/${bn(t.stops.length)} জায়গা`,
      tripPhotos.length ? `📸 ${bn(tripPhotos.length)}টি ছবি` : '',
      total ? `💰 ${money(total)}` : ''
    ].filter(Boolean);
    const rows = ev.map(e => {
      if (e.kind === 'start') return `<li><time>${esc(fmtTime(e.at))}</time><div><b>🏠 যাত্রা শুরু</b></div></li>`;
      const s = e.s, ph = tripPhotos.filter(p => p.stopId === s.id), ex = (t.expenses || []).filter(x => x.stopId === s.id);
      return `<li><time>${esc(fmtTime(e.at))}</time><div><b>📍 ${esc(s.name)}</b>
        ${s.note ? `<p class="note">📝 ${esc(s.note)}</p>` : ''}
        ${ph.length ? `<div class="thumbs">${ph.slice(0, 8).map(p => `<button type="button" class="thumb" data-photo="${esc(p.id)}"><img src="${p.thumb}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
        ${ex.length ? `<p class="muted" style="margin:4px 0 0">💰 ${ex.map(x => `${esc(x.what || catOf(x.cat)[2])} ${money(x.amount)}`).join(' · ')}</p>` : ''}</div></li>`;
    }).join('');
    box.innerHTML = `<div class="row"><h2>🗺 ট্রিপের গল্প</h2>
        <div class="wrap">${t.track?.length > 1 ? '<button type="button" class="btn small" data-story-map>🗺 পুরো পথ ম্যাপে</button>' : ''}<button type="button" class="btn small primary" data-story-share>📤 শেয়ার করুন</button></div></div>
      <div class="wrap">${stats.map(x => `<span class="chip">${x}</span>`).join('')}</div>
      ${t.track?.length > 1 ? '<p class="muted" style="margin:0">ম্যাপে <b style="color:var(--accent)">কমলা লাইন</b> = আপনি আসলে যে পথে ঘুরেছেন।</p>' : ''}
      ${rows ? `<ol class="timeline">${rows}</ol>` : '<p class="muted" style="margin:0">জায়গায় পৌঁছালে এখানে সময় ধরে গল্প সাজানো হবে।</p>'}`;
  }
  function storyText(t) {
    const lines = [`🧳 ${t.name}`, fmtDate(t.startDate)];
    const dist = trackLen(t.track), total = expTotal(t), people = Math.max(1, +t.people || t.members?.length || 1);
    for (const e of storyEvents(t)) {
      if (e.kind === 'start') lines.push(`${fmtTime(e.at)} 🏠 যাত্রা শুরু`);
      else lines.push(`${fmtTime(e.at)} 📍 ${e.s.name}${e.s.note ? ` (${e.s.note})` : ''}`);
    }
    const left = t.stops.filter(x => !x.done);
    if (left.length) lines.push('বাকি: ' + left.map(x => x.name).join(', '));
    if (dist) lines.push(`🚶 মোট পথ ${distText(dist)}`);
    if (total) lines.push(`💰 মোট খরচ ${money(total)}${people > 1 ? ` (মাথাপিছু ${money(total / people)})` : ''}`);
    if (tripPhotos.length) lines.push(`📸 ${bn(tripPhotos.length)}টি ছবি`);
    lines.push('— Travel Manager');
    return lines.join('\n');
  }
  $('#storyBox').addEventListener('click', async e => {
    const t = trip();
    if (e.target.closest('[data-story-map]')) {
      MapView.fit(t.track.map(p => ({ lat: p[0], lng: p[1] })));
      $('#map').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (e.target.closest('[data-story-share]')) {
      const text = trText(storyText(t));
      try {
        if (navigator.share) await navigator.share({ title: t.name, text });
        else { await navigator.clipboard.writeText(text); toast('গল্পটা কপি হয়েছে, WhatsApp-এ পেস্ট করুন।', 'good'); }
      } catch (err) {
        if (err?.name !== 'AbortError') { try { await navigator.clipboard.writeText(text); toast('গল্পটা কপি হয়েছে।', 'good'); } catch (x) { prompt('কপি করে নিন', text); } }
      }
    }
  });

  // ---------- Photo diary ----------
  // App copy: about 1600 px (looks sharp on a phone) + a small thumbnail, stored with the trip in Firestore.
  // Original: optional, uploaded to the user's own Google Drive.
  let tripPhotos = [], unwatchPhotos = null, photoTarget = null, photoTripId = null;
  const fmtWhen = ms => new Date(ms).toLocaleString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const fmtTime = ms => new Date(ms).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' });

  function watchTripPhotos(id) {
    if (photoTripId === id) return;
    if (unwatchPhotos) { unwatchPhotos(); unwatchPhotos = null; }
    photoTripId = id; tripPhotos = [];
    if (!id || !cloud?.user) return;
    unwatchPhotos = cloud.watchPhotos(id, list => {
      tripPhotos = list.sort((a, b) => a.takenAt - b.takenAt);
      if (tripId === id) { renderStops(); renderAlbum(); renderStory(); }
      const t = db.trips.find(x => x.id === id);
      if (t?.share) pushShare(t);
    }, err => console.warn(err));
  }

  async function shrink(file, maxSide, maxBytes) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) {
      bmp = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(file); });
    }
    const W = bmp.width, H = bmp.height;
    for (const side of [maxSide, Math.round(maxSide * 0.8), Math.round(maxSide * 0.6)]) {
      const k = Math.min(1, side / Math.max(W, H));
      const c = document.createElement('canvas');
      c.width = Math.round(W * k); c.height = Math.round(H * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      for (const q of [0.86, 0.78, 0.7, 0.6]) {
        const url = c.toDataURL('image/jpeg', q);
        if (url.length * 0.75 <= maxBytes) return { url, w: c.width, h: c.height };
      }
    }
    throw new Error('ছবিটা ছোট করা গেল না');
  }

  function takePhoto(stopId) {
    if (!cloud?.user) return toast('ছবি রাখতে লগইন লাগবে।', 'bad');
    photoTarget = { tripId, stopId: stopId || null };
    const inp = $('#photoInput');
    inp.value = '';
    inp.click();
  }
  $('#photoInput').addEventListener('change', async e => {
    const f = e.target.files?.[0];
    if (f && photoTarget) await savePhoto(f, photoTarget);
  });

  async function savePhoto(file, target) {
    const t = db.trips.find(x => x.id === target.tripId);
    if (!t) return;
    showLoader('📸 ছবি সেভ হচ্ছে…');
    try {
      let pos = lastPos && Date.now() - lastPos.t < 120000 ? lastPos : null;
      if (!pos) { try { pos = await Promise.race([getPos(30000), new Promise((_, r) => setTimeout(r, 6000))]); } catch (e) {} }
      let stop = target.stopId ? t.stops.find(x => x.id === target.stopId) : null;
      if (!stop && pos) {
        const near = t.stops.map(x => [x, distM(pos, x)]).sort((a, b) => a[1] - b[1])[0];
        if (near && near[1] <= Math.max(500, +settings.radius || 300)) stop = near[0];
      }
      const [big, small] = await Promise.all([shrink(file, 1600, 700000), shrink(file, 360, 40000)]);
      const taken = Math.abs(Date.now() - (file.lastModified || 0)) < 10 * 60 * 1000 ? file.lastModified : Date.now();
      const ph = {
        id: uid(), tripId: t.id, stopId: stop?.id || null, stopName: stop?.name || '', takenAt: taken,
        lat: pos?.lat ?? null, lng: pos?.lng ?? null, w: big.w, h: big.h, data: big.url, thumb: small.url, note: ''
      };
      cloud.addPhoto(ph).catch(syncFail);
      if (!tripPhotos.some(x => x.id === ph.id) && photoTripId === t.id) { tripPhotos.push(ph); renderStops(); renderAlbum(); }
      toast(`📸 ছবি সেভ হলো${stop ? ` · ${stop.name}` : ''} · ${fmtTime(taken)}`, 'good');
      if (settings.driveOriginals) {
        await queueOriginal({ id: ph.id, blob: file, name: `${(stop?.name || 'পথে').replace(/[\\/:*?"<>|]/g, ' ')} ${new Date(taken).toISOString().slice(0, 16).replace('T', ' ').replace(':', '-')}.jpg`, tripId: t.id, tripName: t.name, tripDate: t.startDate || '' });
        uploadOriginals();
      }
    } catch (err) {
      toast('ছবি সেভ করা গেল না: ' + err.message, 'bad');
    } finally { hideLoader(); }
  }

  function thumbsHtml(stopId) {
    const list = tripPhotos.filter(p => p.stopId === stopId);
    if (!list.length) return '';
    const show = list.slice(-6);
    return `<div class="thumbs">${show.map(p => `<button type="button" class="thumb" data-photo="${esc(p.id)}"><img src="${p.thumb}" alt="" loading="lazy"><span>${esc(fmtTime(p.takenAt))}</span></button>`).join('')}${list.length > 6 ? `<a href="#albumBox" class="more">+${bn(list.length - 6)}</a>` : ''}</div>`;
  }

  function renderAlbum() {
    const box = $('#albumBox');
    const t = trip();
    if (!t || !CLOUD_ON) { box.hidden = true; return; }
    box.hidden = false;
    const groups = t.stops.map(s => ({ name: s.name, list: tripPhotos.filter(p => p.stopId === s.id) }))
      .concat([{ name: 'পথে তোলা', list: tripPhotos.filter(p => !p.stopId || !t.stops.some(s => s.id === p.stopId)) }])
      .filter(g => g.list.length);
    const pending = pendingCount;
    const drive = settings.driveOriginals
      ? `☁️ Original ছবি Google Drive-এ যাচ্ছে${pending ? ` · <b>${bn(pending)}টি বাকি</b> <button type="button" class="btn small" data-drive-upload>Drive-এ তুলুন</button>` : ''}`
      : `<button type="button" class="btn small" data-drive-on>☁️ Original ছবি Google Drive-এ রাখুন</button>`;
    box.innerHTML = `<div class="row"><h2>📸 ছবির ডায়েরি${tripPhotos.length ? ` (${bn(tripPhotos.length)})` : ''}</h2>
        <button type="button" class="btn accent" data-photo-here>📷 ছবি তুলুন</button></div>
      <p class="muted" style="margin:0">${drive}</p>
      ${groups.length ? groups.map(g => `<h3 class="album-h">${esc(g.name)} <span class="muted">· ${bn(g.list.length)}টি</span></h3>
        <div class="album">${g.list.map(p => `<button type="button" class="thumb" data-photo="${esc(p.id)}"><img src="${p.thumb}" alt="" loading="lazy"><span>${esc(fmtTime(p.takenAt))}</span></button>`).join('')}</div>`).join('')
      : '<p class="muted">এখনো কোনো ছবি নেই। কোনো জায়গায় পৌঁছে "📷 ছবি তুলুন" চাপুন: ছবির সঙ্গে সময়, তারিখ, লোকেশন আর জায়গার নাম সেভ হবে।</p>'}`;
  }

  let viewing = null;
  function openPhoto(id) {
    const p = tripPhotos.find(x => x.id === id);
    if (!p) return;
    viewing = p;
    $('#photoImg').src = p.data;
    $('#photoMeta').innerHTML = `<b>${esc(p.stopName || 'পথে তোলা')}</b><br>🗓 ${esc(fmtWhen(p.takenAt))}
      ${p.lat != null ? `<br>📍 <a href="https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}" target="_blank" rel="noopener">${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}</a>` : '<br>📍 লোকেশন পাওয়া যায়নি'}
      ${p.driveLink ? `<br>☁️ <a href="${esc(p.driveLink)}" target="_blank" rel="noopener">Google Drive-এ original ছবি</a>` : ''}`;
    $('#photoDlg').showModal();
  }
  document.addEventListener('click', e => {
    const th = e.target.closest('[data-photo]');
    if (th) return openPhoto(th.dataset.photo);
    if (e.target.closest('[data-photo-here]')) return takePhoto(null);
    if (e.target.closest('[data-drive-on]')) return driveOn();
    if (e.target.closest('[data-drive-upload]')) return uploadOriginals(true);
  });
  $('#photoClose').addEventListener('click', () => $('#photoDlg').close());
  $('#photoDel').addEventListener('click', async () => {
    if (!viewing || !confirm(`ছবিটা মুছে দেবেন?${viewing.driveLink ? ' (Google Drive-এর original থেকে যাবে)' : ''}`)) return;
    const id = viewing.id;
    $('#photoDlg').close();
    tripPhotos = tripPhotos.filter(x => x.id !== id);
    renderStops(); renderAlbum();
    cloud.deletePhoto(id).catch(syncFail);
  });

  // ---- Originals to Google Drive (queued on the phone until uploaded) ----
  let pendingCount = 0;
  const idb = () => new Promise((res, rej) => {
    const r = indexedDB.open('trip-planner-photos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('pending', { keyPath: 'id' });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  async function idbDo(mode, fn) {
    const d = await idb();
    return new Promise((res, rej) => {
      const tx = d.transaction('pending', mode), st = tx.objectStore('pending');
      const out = fn(st);
      tx.oncomplete = () => res(out?.result ?? out); tx.onerror = () => rej(tx.error);
    });
  }
  const queueOriginal = item => idbDo('readwrite', st => st.put(item));
  async function countPending() {
    try { pendingCount = await idbDo('readonly', st => st.count()); } catch (e) { pendingCount = 0; }
    if (tripId) renderAlbum();
  }
  const driveTok = () => { try { const t = JSON.parse(sessionStorage.getItem('drive-token')); return t && t.exp > Date.now() ? t.token : null; } catch (e) { return null; } };

  async function driveOn() {
    try {
      const tok = await cloud.connectDrive();
      sessionStorage.setItem('drive-token', JSON.stringify(tok));
      settings.driveOriginals = true;
      write(SET_KEY, settings);
      toast('☁️ এখন থেকে original ছবি আপনার Google Drive-এর "Travel Manager" ফোল্ডারে যাবে।', 'good');
      renderAlbum();
      uploadOriginals();
    } catch (e) {
      if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) toast('Drive চালু হলো না: ' + (e.code || e.message), 'bad');
    }
  }

  async function driveFetch(url, opts = {}) {
    const r = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: 'Bearer ' + driveTok() } });
    if (r.status === 401) { sessionStorage.removeItem('drive-token'); throw Object.assign(new Error('Drive-এর অনুমতির সময় শেষ'), { auth: true }); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error?.message || 'Drive ' + r.status);
    return j;
  }
  async function driveFolder(name, parent, cacheKey) {
    const cached = localStorage.getItem(cacheKey);
    if (cached) return cached;
    const q = `name='${name.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false${parent ? ` and '${parent}' in parents` : ''}`;
    const found = await driveFetch('https://www.googleapis.com/drive/v3/files?fields=files(id)&q=' + encodeURIComponent(q));
    let id = found.files?.[0]?.id;
    if (!id) {
      id = (await driveFetch('https://www.googleapis.com/drive/v3/files?fields=id', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: parent ? [parent] : undefined })
      })).id;
    }
    localStorage.setItem(cacheKey, id);
    return id;
  }
  let uploading = false;
  async function uploadOriginals(askAgain) {
    if (uploading || !cloud?.user) return countPending();
    if (!driveTok()) {
      if (askAgain) return driveOn();
      return countPending();
    }
    uploading = true;
    try {
      const items = await idbDo('readonly', st => st.getAll());
      const u = cloud.user.uid;
      for (const it of items) {
        const root = await driveFolder('Travel Manager', null, 'drive-root:' + u);
        const folder = await driveFolder(`${it.tripName}${it.tripDate ? ' ' + it.tripDate : ''}`, root, `drive-trip:${u}:${it.tripId}`);
        const meta = { name: it.name, parents: [folder] };
        const form = new FormData();
        form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
        form.append('file', it.blob);
        const up = await driveFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink', { method: 'POST', body: form });
        cloud.updatePhoto(it.id, { driveId: up.id, driveLink: up.webViewLink || '' }).catch(() => {});
        await idbDo('readwrite', st => st.delete(it.id));
      }
    } catch (e) {
      if (!e.auth) toast('Drive-এ তোলা গেল না: ' + e.message, 'bad');
      else if (askAgain) { uploading = false; return driveOn(); }
    } finally {
      uploading = false;
      countPending();
    }
  }

  // ---------- Share link, WhatsApp and PDF ----------
  let sharePushed = new Map(), sharePhotoSig = new Map(), sharePosAt = null, livePosAt = null;
  const randId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), x => (x % 36).toString(36)).join('');
  const shareUrl = t => location.origin + location.pathname + '#share-' + t.share.id;
  const myName = () => cloud?.user?.displayName || (cloud?.user?.email || '').split('@')[0];
  const firstName = n => String(n || '').split(/[ @]/)[0];
  const thin = (tr, max) => !tr || tr.length <= max ? (tr || []) : tr.filter((_, i) => i % Math.ceil(tr.length / max) === 0);
  const mineShare = t => t.share && cloud?.user && t.share.by === cloud.user.uid;
  const ago = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'এইমাত্র' : m < 60 ? `${bn(m)} মিনিট আগে` : `${bn(Math.round(m / 60))} ঘণ্টা আগে`; };

  // What a friend sees through the link (no login needed)
  function sharePayload(t) {
    const o = t.share;
    return JSON.stringify({
      name: t.name, startDate: t.startDate, days: t.days || 1, status: t.status, by: o.byName || myName(),
      plan: t.plan ? { summary: t.plan.summary || '', warnings: t.plan.warnings || '', startName: t.plan.startName || '', tips: t.plan.tips || [], days: t.plan.days || [] } : null,
      start: t.start ? { lat: t.start.lat, lng: t.start.lng, at: t.start.at, fixed: !!t.start.fixed } : null,
      stops: t.stops.map(s => ({ id: s.id, name: s.name, address: s.address || '', lat: s.lat, lng: s.lng, done: !!s.done, doneAt: s.doneAt || null, plan: s.plan || null, note: s.note || '' })),
      track: thin(t.track, 1500),
      cost: o.cost ? { expenses: t.expenses || [], people: Math.max(1, +t.people || t.members?.length || 1) } : null
    });
  }
  function pushShare(t) {
    if (!mineShare(t) || !ready) return;
    const fields = {}, data = sharePayload(t);
    if (sharePushed.get(t.id) !== data) fields.data = data;
    if (photoTripId === t.id || !t.share.photos) {
      const ph = t.share.photos ? tripPhotos.slice(-12).map(p => ({ id: p.id, stopId: p.stopId || null, takenAt: p.takenAt, thumb: p.thumb })) : [];
      const sig = ph.map(p => p.id).join(',');
      if (sharePhotoSig.get(t.id) !== sig) { fields.photos = ph; sharePhotoSig.set(t.id, sig); }
    }
    if (!Object.keys(fields).length) return;
    if (fields.data) sharePushed.set(t.id, data);
    cloud.putShare(t.share.id, fields).catch(e => { sharePushed.delete(t.id); sharePhotoSig.delete(t.id); syncFail(e); });
  }
  // While tracking: your position for the link (about every 30 s) and for friends on the trip (about every 15 s)
  const due = (last, p, gap) => !last || Date.now() - last.t > 60000 || (Date.now() - last.t > gap && distM(last, p) > 25);
  function pushSharePos(t) {
    if (!mineShare(t) || !t.share.live || !lastPos || !due(sharePosAt, lastPos, 30000)) return;
    sharePosAt = { ...lastPos };
    cloud.putShare(t.share.id, { pos: { lat: lastPos.lat, lng: lastPos.lng, at: Date.now() } }).catch(e => console.warn(e));
  }
  function pushLivePos(t) {
    if (!t.group || !cloud?.user || !lastPos || !due(livePosAt, lastPos, 15000)) return;
    livePosAt = { ...lastPos };
    cloud.putLive(t.id, lastPos).catch(e => console.warn(e));
  }

  function planText(t) {
    const L = [`🧳 ${t.name}`, `📅 ${fmtDate(t.startDate)} · ${bn(t.days || 1)} দিন`];
    if (t.plan?.summary) L.push('', t.plan.summary);
    L.push('');
    let day = null;
    t.stops.forEach((s, i) => {
      const p = s.plan || {};
      if ((t.days || 1) > 1 && p.day && p.day !== day) { day = p.day; L.push(`— দিন ${bn(p.day)} —`); }
      L.push(`${bn(i + 1)}. ${s.done ? '✅ ' : ''}${s.name}${p.arrive ? ` · 🕘 ${p.arrive}` : ''}${p.stayMinutes ? ` (${bn(p.stayMinutes)} মিনিট)` : ''}`);
      if (p.howToReach) L.push(`   🚇 ${p.howToReach}`);
      if (p.whatToDo) L.push(`   👀 ${p.whatToDo}`);
      const hc = hoursCheck(t, s);
      if (hc?.line) L.push(`   🕒 ${hc.line}${hoursWarn(hc, p) ? ' ' + hoursWarn(hc, p) : ''}`);
      else if (p.hours) L.push(`   🕒 ${p.hours}`);
      if (s.note) L.push(`   📝 ${s.note}`);
      L.push(`   📍 https://maps.google.com/?q=${s.lat.toFixed(5)},${s.lng.toFixed(5)}`);
    });
    if (t.plan?.warnings) L.push('', `⚠️ ${t.plan.warnings}`);
    if (t.plan?.tips?.length) L.push('', '💡 জরুরি টিপস:', ...t.plan.tips.map(x => `• ${x}`));
    if (t.share) L.push('', `🔗 লাইভ দেখুন: ${shareUrl(t)}`);
    L.push('', '— Travel Manager');
    return trText(L.join('\n'));
  }

  function renderShareBox(t) {
    const box = $('#shareLinkBox');
    if (!CLOUD_ON) { box.hidden = true; return; }
    box.hidden = false;
    const o = t.share;
    const opts = o && !mineShare(t) ? '' : `<div class="checks">
        <label><input type="checkbox" data-sopt="photos" ${!o || o.photos ? 'checked' : ''}> 📸 ছবিগুলো দেখাবে</label>
        <label><input type="checkbox" data-sopt="live" ${!o || o.live ? 'checked' : ''}> 📍 ট্র্যাকিং চলার সময় আমি কোথায় আছি দেখাবে</label>
        <label><input type="checkbox" data-sopt="cost" ${o?.cost ? 'checked' : ''}> 💰 খরচের হিসাবও দেখাবে</label></div>`;
    box.innerHTML = `<h3>🔗 লাইভ লিংক</h3>
      <p class="muted" style="margin:0">যাকে লিংক দেবেন সে লগইন ছাড়াই প্ল্যান, কোন জায়গা ঘোরা হলো (লাইভ), নোট আর চাইলে ছবি ও আপনার লোকেশন দেখতে পাবে। শুধু দেখতে পাবে, কিছু বদলাতে পারবে না।</p>
      ${o ? `<input id="shareLinkInp" readonly value="${esc(shareUrl(t))}" />
        <div class="wrap"><button type="button" class="btn small primary" data-scopy>📋 কপি</button>
          <a class="btn small green" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(trText(`🧳 ${t.name}: লাইভ দেখুন`) + '\n' + shareUrl(t))}">💬 WhatsApp-এ লিংক</a>
          <a class="btn small" target="_blank" rel="noopener" href="${esc(shareUrl(t))}">↗ খুলে দেখুন</a>
          ${mineShare(t) ? '<button type="button" class="btn small red" data-sstop>⛔ লিংক বন্ধ করুন</button>' : ''}</div>
        ${mineShare(t) ? opts : '<p class="muted" style="margin:0">লিংকটা ট্রিপের অন্য সদস্য বানিয়েছেন।</p>'}`
      : `${opts}<button type="button" class="btn accent" data-smake>🔗 লিংক বানান</button>`}`;
  }
  function openShareDlg(t) {
    renderShareBox(t);
    $('#shareDlg').showModal();
  }
  $('#shareDlg').addEventListener('click', async e => {
    const t = trip();
    if (!t) return;
    if (e.target.closest('#shareClose')) return $('#shareDlg').close();
    if (e.target.closest('[data-smake]')) {
      if (!cloud?.user) return toast('লিংক বানাতে লগইন লাগবে।', 'bad');
      const pick = k => $(`[data-sopt="${k}"]`)?.checked;
      t.share = { id: randId(), by: cloud.user.uid, byName: myName(), photos: pick('photos') !== false, live: pick('live') !== false, cost: !!pick('cost'), at: Date.now() };
      save(); clearTimeout(syncTimer); syncNow();
      if (liveTripId === t.id) { sharePosAt = null; pushSharePos(t); }
      renderShareBox(t); renderHead();
      toast('🔗 লিংক তৈরি হলো। কপি করে বা WhatsApp-এ পাঠিয়ে দিন।', 'good');
    }
    if (e.target.closest('[data-scopy]')) {
      try { await navigator.clipboard.writeText(shareUrl(t)); toast('লিংক কপি হয়েছে।', 'good'); }
      catch (x) { $('#shareLinkInp').select(); }
    }
    if (e.target.closest('[data-sstop]') && confirm('লিংকটা বন্ধ করবেন? যাদের দিয়েছেন তারা আর দেখতে পাবে না।')) {
      cloud.removeShare(t.share.id).catch(syncFail);
      sharePushed.delete(t.id); sharePhotoSig.delete(t.id);
      delete t.share;
      save(); renderShareBox(t); renderHead();
      toast('লিংক বন্ধ হলো।');
    }
    if (e.target.closest('#waPlanBtn')) window.open('https://wa.me/?text=' + encodeURIComponent(planText(t)), '_blank', 'noopener');
    if (e.target.closest('#sharePlanBtn')) {
      const text = planText(t);
      try {
        if (navigator.share) await navigator.share({ title: t.name, text });
        else { await navigator.clipboard.writeText(text); toast('প্ল্যান কপি হয়েছে, যেকোনো অ্যাপে পেস্ট করুন।', 'good'); }
      } catch (x) { if (x?.name !== 'AbortError') toast('শেয়ার করা গেল না।', 'bad'); }
    }
    if (e.target.closest('#pdfBtn')) { $('#shareDlg').close(); printTrip(t); }
  });
  $('#shareDlg').addEventListener('change', e => {
    const c = e.target.closest('[data-sopt]'), t = trip();
    if (!c || !t?.share || !mineShare(t)) return;
    t.share[c.dataset.sopt] = c.checked;
    if (c.dataset.sopt === 'live' && !c.checked) cloud.putShare(t.share.id, { pos: null }).catch(syncFail);
    save();
  });

  // PDF: a clean printable page; the phone's print screen saves it as PDF
  // "সকাল ০৯:১৫" in Bangla, "9:15 AM" in English
  function clockLabel(hm) {
    const m = /^(\d{1,2}):(\d{2})/.exec(hm || '');
    if (!m) return esc(hm || '');
    const h = +m[1], mm = m[2], h12 = h % 12 || 12;
    if (LANG === 'en') return `${h12}:${mm} ${h < 12 ? 'AM' : 'PM'}`;
    const part = h < 4 ? 'রাত' : h < 12 ? 'সকাল' : h < 16 ? 'দুপুর' : h < 18 ? 'বিকাল' : h < 20 ? 'সন্ধ্যা' : 'রাত';
    return `${part} ${bn(String(h12).padStart(2, '0'))}:${bn(mm)}`;
  }
  const dayDate = (t, n) => { if (!t.startDate) return null; const d = new Date(t.startDate + 'T00:00'); d.setDate(d.getDate() + n - 1); return d; };

  // PDF: a clean printable page, a table for each day; the phone's print screen saves it as PDF
  function printTrip(t) {
    const total = expTotal(t), people = Math.max(1, +t.people || t.members?.length || 1), dist = trackLen(t.track);
    const done = t.stops.filter(s => s.done).length, nDays = Math.max(1, t.days || 1), pl = t.plan || {};
    const cats = CATS.map(c => [c, (t.expenses || []).filter(e => e.cat === c[0]).reduce((a, e) => a + (+e.amount || 0), 0)]).filter(x => x[1] > 0);
    const dOpt = { day: 'numeric', month: 'long', year: 'numeric' };
    const first = dayDate(t, 1), last = dayDate(t, nDays);
    const range = first ? (nDays > 1 ? `${first.toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' })} – ${last.toLocaleDateString(LOCALE, dOpt)}` : first.toLocaleDateString(LOCALE, dOpt)) : '';
    const weekdays = first ? Array.from({ length: Math.min(nDays, 7) }, (_, i) => dayDate(t, i + 1).toLocaleDateString(LOCALE, { weekday: 'long' })).join(', ') : '';
    // places of each day, in visiting order
    const byDay = new Map();
    t.stops.forEach((s, i) => {
      const d = nDays > 1 ? Math.min(nDays, Math.max(1, +s.plan?.day || 1)) : 1;
      if (!byDay.has(d)) byDay.set(d, []);
      byDay.get(d).push([s, i]);
    });
    const row = (time, name, where, info, cls = '') => `<tr class="${cls}"><td class="tm">${time}</td><td class="nm">${name}</td><td>${where}</td><td>${info}</td></tr>`;
    const days = [...byDay.keys()].sort((a, b) => a - b).map(d => {
      const di = dayInfo(t, d), dt = dayDate(t, d);
      const rows = [];
      let lunchDone = !(di.lunchAt && di.lunchWhere);
      const lunchRow = () => row(clockLabel(di.lunchAt), 'দুপুরের খাবার', esc(di.lunchWhere), 'খাওয়া ও সামান্য বিশ্রাম।', 'meal');
      byDay.get(d).forEach(([s, i]) => {
        const p = s.plan || {}, ph = tripPhotos.filter(x => x.stopId === s.id).slice(0, 2);
        if (!lunchDone && p.arrive && p.arrive >= di.lunchAt) { rows.push(lunchRow()); lunchDone = true; }
        rows.push(row(
          `${p.arrive ? clockLabel(p.arrive) : bn(i + 1) + '.'}${p.stayMinutes ? `<small>${bn(p.stayMinutes)} মিনিট</small>` : ''}`,
          `${esc(s.name)}${s.done ? `<small class="ok">✅ পৌঁছেছি${s.doneAt ? ' ' + esc(fmtTime(s.doneAt)) : ''}</small>` : ''}${ph.length ? `<div class="pph">${ph.map(x => `<img src="${x.thumb}" alt="">`).join('')}</div>` : ''}`,
          `${s.address ? esc(s.address) : ''}${p.howToReach ? `<p><i>রুট:</i> ${esc(p.howToReach)}</p>` : ''}`,
          `${(() => { const hc = hoursCheck(t, s); return hc ? `<p><i>সময় (Google):</i> ${esc(hc.line || hc.week.join('; '))}${hoursWarn(hc, p) ? ` <b class="bad">${esc(hoursWarn(hc, p))}</b>` : ''}</p>` : p.hours ? `<p><i>সময়:</i> ${esc(p.hours)}</p>` : ''; })()}${p.whatToDo ? `<p>${esc(p.whatToDo)}</p>` : ''}${p.tips ? `<p class="pm">${esc(p.tips)}</p>` : ''}${s.note ? `<p>📝 ${esc(s.note)}</p>` : ''}`,
          s.done ? 'done' : ''));
      });
      if (!lunchDone) rows.push(lunchRow());
      if (di.backAt || di.backHow) rows.push(row(clockLabel(di.backAt), 'ফেরার যাত্রা', esc(di.backHow || ''), '', 'meal'));
      const head = nDays > 1 || dt ? `<h2>${nDays > 1 ? `দিন ${bn(d)}` : 'প্ল্যান'}${dt ? ` — ${esc(dt.toLocaleDateString(LOCALE, { weekday: 'long', ...dOpt }))}` : ''}</h2>` : '<h2>প্ল্যান</h2>';
      return `<section class="pday">${head}${di.theme ? `<p class="theme"><b>মূল আকর্ষণ:</b> ${esc(di.theme)}</p>` : ''}
        <table class="ptab"><thead><tr><th>সময়</th><th>জায়গার নাম</th><th>ঠিকানা ও যাওয়ার উপায়</th><th>খোলার সময় ও বিবরণ</th></tr></thead><tbody>${rows.join('')}</tbody></table></section>`;
    }).join('');
    const meta = [pl.startName ? `<b>যাত্রা শুরু:</b> ${esc(pl.startName)}` : '', weekdays ? `<b>দিন:</b> ${esc(weekdays)}` : `<b>দিন:</b> ${bn(nDays)}`,
      `<b>জায়গা:</b> ${bn(t.stops.length)}টি${done ? ` (${bn(done)}টি ঘোরা হয়েছে)` : ''}`, dist ? `<b>পথ:</b> ${distText(dist)}` : ''].filter(Boolean).join(' &nbsp;|&nbsp; ');
    const foot = `${t.name}${range ? ' — ' + range : ''}`;
    let pg = document.getElementById('printPage');
    if (!pg) { pg = document.createElement('style'); pg.id = 'printPage'; document.head.appendChild(pg); }
    pg.textContent = `@page { @bottom-left { content: ${JSON.stringify(trText(foot))}; } }`;
    $('#printView').innerHTML = `<header><h1>${esc(t.name)}${range ? ` <span>(${esc(range)})</span>` : ''}</h1><p class="meta">${meta}</p></header>
      ${pl.summary ? `<p class="intro">${esc(pl.summary)}</p>` : ''}
      ${pl.warnings ? `<div class="callout"><b>⚠️ সাবধান:</b> ${esc(pl.warnings)}</div>` : ''}
      ${days}
      ${pl.tips?.length ? `<section class="pday"><h2>জরুরি টিপস ও তথ্য</h2><ul>${pl.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>` : ''}
      ${total ? `<section class="pday"><h2>খরচ</h2><table class="pexp">${(t.expenses || []).map(e => `<tr><td>${catOf(e.cat)[1]} ${esc(e.what || catOf(e.cat)[2])}</td><td>${esc(t.stops.find(x => x.id === e.stopId)?.name || '')}</td><td class="r">${money(e.amount)}</td></tr>`).join('')}
        <tr class="tot"><td colspan="2">মোট${cats.length > 1 ? ` (${cats.map(([c, v]) => `${c[2]} ${money(v)}`).join(', ')})` : ''}</td><td class="r">${money(total)}</td></tr>
        ${people > 1 ? `<tr><td colspan="2">মাথাপিছু (${bn(people)} জন)</td><td class="r">${money(total / people)}</td></tr>` : ''}</table></section>` : ''}
      <footer>AI-এর লেখা সময় ও ভাড়া আনুমানিক; যাওয়ার আগে খোলার সময় দেখে নিন। · Travel Manager · ${esc(new Date().toLocaleString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }))}${t.share ? ` · লাইভ: ${esc(shareUrl(t))}` : ''}</footer>`;
    toast('প্রিন্ট স্ক্রিনে "Save as PDF" বাছুন।');
    const old = document.title;
    document.title = t.name;
    setTimeout(() => { window.print(); document.title = old; }, 300);
  }

  // ---------- The shared-link page (works without login) ----------
  let shareOpen = false, shareSid = null, unwatchShare = null, shareFitted = false;
  async function openShare(sid) {
    shareOpen = true;
    ['#login', '#home', '#trip', '#chatView'].forEach(x => { $(x).hidden = true; });
    $('#settingsBtn').hidden = true;
    $('#shareView').hidden = false;
    if (shareSid === sid) return;
    if (unwatchShare) unwatchShare();
    unwatchShare = null; shareSid = sid; shareFitted = false;
    $('#shareHead').innerHTML = '<p class="muted">ট্রিপ আনা হচ্ছে…</p>';
    $('#shareBody').innerHTML = '';
    if (!cloud) {
      $('#shareHead').innerHTML = '<h1>🔗 লিংকটা এখানে খোলা যাচ্ছে না</h1><p class="muted">এই অ্যাপে অনলাইন সেভ চালু নেই।</p>';
      return;
    }
    $('#shareSlot').appendChild($('.map-wrap'));
    await MapView.init();
    MapView.resize();
    MapView.setRoute(null);
    unwatchShare = cloud.watchShare(sid, renderShare, err => {
      $('#shareHead').innerHTML = `<h1>🔗 ট্রিপটা খোলা গেল না</h1><p class="muted">${esc(err.code || err.message)}। ইন্টারনেট দেখে আবার খুলুন।</p>`;
    });
  }
  function closeShare() {
    shareOpen = false;
    if (unwatchShare) unwatchShare();
    unwatchShare = null; shareSid = null;
    $('#shareView').hidden = true;
    $('#tripHead').after($('.map-wrap'));
    MapView.setOthers([]);
    if (ready) $('#settingsBtn').hidden = false;
  }
  function renderShare(d) {
    if (!shareOpen) return;
    if (!d) {
      $('#shareHead').innerHTML = '<h1>🔗 লিংকটা আর চালু নেই</h1><p class="muted">যিনি পাঠিয়েছিলেন তিনি শেয়ার বন্ধ করে দিয়েছেন, বা লিংকটা ভুল।</p><a class="btn small" href="#">Travel Manager খুলুন</a>';
      $('#shareBody').innerHTML = '';
      $('#shareSlot').hidden = true;
      return;
    }
    let t;
    try { t = JSON.parse(d.data); } catch (e) { return; }
    shareTrip = t; userCache.at = 0;
    $('#shareSlot').hidden = false;
    const photos = d.photos || [], n = t.stops.length, done = t.stops.filter(s => s.done).length;
    const nx = t.stops.find(s => !s.done);
    const pos = d.pos && Date.now() - d.pos.at < 12 * 3600e3 ? d.pos : null;
    const fresh = pos && Date.now() - pos.at < 10 * 60e3;
    const st = { done: ['সম্পূর্ণ', 'done'], active: ['চলছে', 'active'] }[t.status] || ['প্ল্যান চলছে', ''];
    const who = firstName(t.by) || 'বন্ধু';
    $('#shareHead').innerHTML = `<p class="muted" style="margin:0">🔗 ${esc(t.by || '')} এই ট্রিপটা আপনার সঙ্গে শেয়ার করেছেন · নিজে থেকে আপডেট হয়</p>
      <div class="row"><h1>${esc(t.name)}</h1><span class="chip ${st[1]}">${st[0]}</span></div>
      <p class="muted" style="margin:0">${esc(fmtDate(t.startDate))} · ${bn(t.days || 1)} দিন · ${bn(done)}/${bn(n)} জায়গা ঘোরা হয়েছে</p>
      <div class="bar"><span style="width:${n ? Math.round(done / n * 100) : 0}%"></span></div>
      ${pos ? `<p class="nav-line" style="margin:0">📍 ${esc(who)} · ${fresh ? '' : 'শেষ দেখা · '}${nx ? `পরের গন্তব্য "${esc(nx.name)}" · ${distText(distM(pos, nx))} বাকি · ` : ''}${ago(pos.at)}</p>` : ''}`;
    MapView.setStops(t.stops, t.start);
    MapView.setTrack(t.track);
    MapView.setOthers(pos ? [{ lat: pos.lat, lng: pos.lng, label: who, stale: !fresh }] : []);
    if (!shareFitted) { shareFitted = true; MapView.fit(t.stops.concat(pos ? [pos] : [])); }
    const dist = trackLen(t.track), cost = t.cost, total = cost ? cost.expenses.reduce((a, e) => a + (+e.amount || 0), 0) : 0;
    const stats = [dist ? `🚶 পথ ${distText(dist)}` : '', `📍 ${bn(done)}/${bn(n)} জায়গা`, photos.length ? `📸 ${bn(photos.length)}টি ছবি` : '',
      total ? `💰 ${money(total)}${cost.people > 1 ? ` (মাথাপিছু ${money(total / cost.people)})` : ''}` : ''].filter(Boolean);
    $('#shareBody').innerHTML = `
      ${t.plan?.summary ? `<div class="panel"><h2>প্ল্যান</h2><p>${esc(t.plan.summary)}</p>${t.plan.warnings ? `<p><b>⚠️ সাবধান:</b> ${esc(t.plan.warnings)}</p>` : ''}${tipsHtml(t.plan)}</div>` : ''}
      <div class="wrap">${stats.map(x => `<span class="chip">${x}</span>`).join('')}</div>
      <div class="stops">${t.stops.map((s, i) => {
        const p = s.plan || {}, ph = photos.filter(x => x.stopId === s.id);
        return `<article class="stop ${s.done ? 'done' : ''}" id="sstop-${esc(s.id)}">
          <div class="stop-top"><span class="num">${bn(i + 1)}</span>
            <div class="stop-title"><h3>${esc(s.name)}</h3>${s.address ? `<p class="muted" style="margin:0">${esc(s.address)}</p>` : ''}</div>
            <span class="badge">${s.done ? `পৌঁছেছে${s.doneAt ? ' · ' + esc(fmtTime(s.doneAt)) : ''}` : (s === nx ? 'পরের গন্তব্য' : 'বাকি')}</span></div>
          ${p.arrive || p.whatToDo ? `<div class="plan">${p.arrive ? `<span class="chip">🕘 ${esc(p.arrive)}${p.stayMinutes ? ` · ${bn(p.stayMinutes)} মিনিট` : ''}</span>` : ''}
            ${p.howToReach ? `<p><b>কীভাবে যাবেন:</b> ${esc(p.howToReach)}</p>` : ''}${p.whatToDo ? `<p><b>কী করবেন:</b> ${esc(p.whatToDo)}</p>` : ''}</div>` : ''}
          ${s.note ? `<p class="note">📝 ${esc(s.note)}</p>` : ''}
          ${ph.length ? `<div class="thumbs">${ph.map(x => `<span class="thumb"><img src="${x.thumb}" alt="" loading="lazy"><span>${esc(fmtTime(x.takenAt))}</span></span>`).join('')}</div>` : ''}
          <div class="wrap"><a class="btn small" href="${gmapsUrl(s)}" target="_blank" rel="noopener">🧭 Google Maps</a></div>
        </article>`;
      }).join('')}</div>
      <p class="muted" style="text-align:center">Travel Manager দিয়ে বানানো</p>`;
  }

  // ---------- Trip together with friends ----------
  let unwatchLive = null, liveGroupId = null, others = [], crewWarned = {};
  const crewName = (t, email) => t.crew?.find(c => c.email === email)?.name || email.split('@')[0];
  function watchCrew(t) {
    const id = t?.group && cloud?.user ? t.id : null;
    if (liveGroupId === id) { renderCrew(); return; }
    if (unwatchLive) unwatchLive();
    unwatchLive = null; liveGroupId = id; others = [];
    MapView.setOthers([]);
    renderCrew();
    if (!id) return;
    unwatchLive = cloud.watchLive(id, list => {
      others = list.filter(o => o.uid !== cloud.user?.uid);
      if (tripId !== id) return;
      MapView.setOthers(others.map(o => ({ lat: o.lat, lng: o.lng, label: firstName(o.name), stale: Date.now() - o.at > 10 * 60e3 })));
      renderCrew();
      checkCrew();
    }, err => console.warn(err));
  }
  function renderCrew() {
    const t = trip(), box = $('#crewBox');
    if (!t?.group) { box.hidden = true; return; }
    box.hidden = false;
    const me = cloud?.email;
    box.innerHTML = `<div class="row"><h2>👥 একসাথে (${bn(t.members.length)} জন)</h2><button type="button" class="btn small" data-crew>বদলান</button></div>
      <ul class="crew">${t.members.map(email => {
        if (email === me) return `<li><b>${esc(crewName(t, email))}</b> <span class="muted">(আপনি)</span></li>`;
        const o = others.find(x => x.email === email);
        const where = !o ? '<span class="muted">এখনো লোকেশন দেয়নি (ট্রিপ শুরু করলে দেখা যাবে)</span>'
          : `${lastPos && liveTripId === t.id ? `আপনার থেকে <b>${distText(distM(lastPos, o))}</b> · ` : ''}<span class="muted">${ago(o.at)}</span>`;
        return `<li><b>${esc(crewName(t, email))}</b> ${where}</li>`;
      }).join('')}</ul>`;
  }
  // Someone fell behind (or you did)? Say so, at most every 5 minutes per person
  function checkCrew() {
    const t = liveTrip();
    if (!t?.group || !lastPos || tripId !== t.id) return;
    const nx = nextStop(t), gap = Math.max(400, +settings.radius || 300);
    for (const o of others) {
      if (Date.now() - o.at > 3 * 60e3) continue;
      const d = distM(lastPos, o);
      if (d < gap || Date.now() - (crewWarned[o.uid] || 0) < 5 * 60e3) continue;
      crewWarned[o.uid] = Date.now();
      const name = firstName(o.name);
      const behind = nx ? distM(o, nx) > distM(lastPos, nx) : true;
      const msg = behind ? `⚠️ ${name} পিছিয়ে পড়েছেন, আপনার থেকে ${distText(d)} দূরে। একটু দাঁড়ান।`
        : `⚠️ ${name} এগিয়ে গেছেন, আপনি পিছিয়ে পড়েছেন (${distText(d)} দূরে)।`;
      toast(msg, 'bad');
      say(msg);
      if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
    }
  }

  function renderCrewDlg(t) {
    const me = cloud?.email, own = !t.group || t.owner === cloud?.user?.uid;
    $('#crewBody').innerHTML = `
      ${t.group ? `<ul class="crew">${t.members.map(email => `<li><span><b>${esc(crewName(t, email))}</b><br><small class="muted">${esc(email)}${email === me ? ' · আপনি' : ''}${t.crew?.[0]?.email === email || (own && email === me) ? ' · মালিক' : ''}</small></span>
          ${own && email !== me ? `<button type="button" class="btn small" data-crew-del="${esc(email)}" aria-label="সরান">✕</button>` : ''}</li>`).join('')}</ul>`
        : '<p style="margin:0">বন্ধুকে যোগ করলে ট্রিপটা দুজনেরই হয়ে যাবে: একই প্ল্যান দুজনে দেখবেন ও বদলাতে পারবেন, ট্রিপ চলার সময় কে কোথায় আছে ম্যাপে দেখা যাবে, কেউ পিছিয়ে পড়লে জানিয়ে দেবে।</p>'}
      ${own ? `<label>বন্ধুর Google ইমেল<input id="crewEmail" type="email" placeholder="bondhu@gmail.com" autocomplete="off" /></label>
        <button type="button" class="btn accent" id="crewAdd">➕ যোগ করুন</button>
        <p class="muted" style="margin:0">বন্ধুকেও ওই ইমেলে লগইন করতে হবে, আর ইমেলটা Firebase-এর access/allowed তালিকায় থাকতে হবে। ছবি যার যার নিজের থাকবে।</p>`
        : '<button type="button" class="btn red" id="crewLeave">🚪 ট্রিপটা ছেড়ে দিন</button>'}`;
  }
  $('#crewBox').addEventListener('click', e => { if (e.target.closest('[data-crew]')) openCrewDlg(trip()); });
  function openCrewDlg(t) {
    if (!cloud?.user) return toast('বন্ধুকে যোগ করতে লগইন লাগবে।', 'bad');
    renderCrewDlg(t);
    $('#crewDlg').showModal();
  }
  $('#crewDlg').addEventListener('click', async e => {
    const t = trip();
    if (e.target.closest('#crewClose')) return $('#crewDlg').close();
    if (!t || !cloud?.user) return;
    const me = cloud.email;
    if (e.target.closest('#crewAdd')) {
      const email = $('#crewEmail').value.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('ঠিক ইমেলটা লিখুন।', 'bad');
      if (email === me || t.members?.includes(email)) return toast('এই ইমেল আগেই আছে।', 'bad');
      showLoader('👥 বন্ধুকে যোগ করা হচ্ছে…');
      try {
        if (!t.group) {
          const next = { ...t, group: t.id, owner: cloud.user.uid, members: [me, email], crew: [{ email: me, name: myName() }] };
          await cloud.createGroup(next);
          Object.assign(t, next);
          synced.set(t.id, JSON.stringify(t));
          stampBase.set(t.id, JSON.parse(JSON.stringify(t)));
          cloud.removeTrip(t.id).catch(err => console.warn(err));
        } else {
          const members = [...t.members, email];
          await cloud.setGroupMembers(t.id, members, t.crew);
          t.members = members;
        }
        save();
        renderCrewDlg(t); renderHead(); watchCrew(t);
        toast(`👥 ${email} যোগ হলেন। বন্ধু লগইন করলেই ট্রিপটা দেখতে পাবেন।`, 'good');
      } catch (err) {
        toast(err?.code === 'permission-denied' ? 'অনুমতি নেই: Firebase-এ নতুন Firestore rules পাবলিশ করা হয়েছে কিনা দেখুন।' : 'যোগ করা গেল না: ' + (err.code || err.message), 'bad');
      } finally { hideLoader(); }
    }
    const del = e.target.closest('[data-crew-del]');
    if (del && confirm(`${del.dataset.crewDel}-কে ট্রিপ থেকে সরাবেন?`)) {
      const members = t.members.filter(x => x !== del.dataset.crewDel), crew = (t.crew || []).filter(c => c.email !== del.dataset.crewDel);
      cloud.setGroupMembers(t.id, members, crew).catch(syncFail);
      t.members = members; t.crew = crew;
      save(); renderCrewDlg(t); renderHead(); renderCrew();
    }
    if (e.target.closest('#crewLeave') && confirm(`"${t.name}" ট্রিপটা ছেড়ে দেবেন? অন্যরা ট্রিপটা দেখতে থাকবেন।`)) {
      $('#crewDlg').close();
      dropTrip(t);
    }
  });

  // Delete a trip; for a trip with friends: the owner deletes it for everyone, others just leave
  function dropTrip(t) {
    if (liveTripId === t.id) stopLive();
    if (t.group && cloud?.user) {
      const me = cloud.email;
      (t.owner === cloud.user.uid ? cloud.removeGroup(t.id)
        : cloud.setGroupMembers(t.id, t.members.filter(x => x !== me), (t.crew || []).filter(c => c.email !== me))).catch(syncFail);
      synced.delete(t.id);
      cloud.deleteTripPhotos(t.id).catch(err => console.warn(err));
    }
    if (mineShare(t)) cloud.removeShare(t.share.id).catch(err => console.warn(err));
    db.trips = db.trips.filter(x => x.id !== t.id);
    save();
    location.hash = '';
  }

  // Trips with friends: two phones can save at the same moment, so every change carries the time it was made,
  // and when two copies meet, the newer change wins field by field (place by place, expense by expense).
  const LOCAL_ONLY = ['paused', 'liveAt'], GROUP_KEYS = ['group', 'owner', 'members', 'crew'];
  function stamp(t) {
    const J = JSON.stringify, prev = stampBase.get(t.id), now = Date.now();
    if (prev) {
      t.fv = t.fv || {};
      for (const k of new Set([...Object.keys(t), ...Object.keys(prev)])) {
        if (['stops', 'expenses', 'track', 'fv', 'gone', ...GROUP_KEYS, ...LOCAL_ONLY].includes(k)) continue;
        if (J(t[k]) !== J(prev[k])) t.fv[k] = now;
      }
      for (const list of ['stops', 'expenses']) {
        const P = new Map((prev[list] || []).map(x => [x.id, x])), have = new Set((t[list] || []).map(x => x.id));
        for (const x of t[list] || []) { const p = P.get(x.id); if (!p || J({ ...x, v: 0 }) !== J({ ...p, v: 0 })) x.v = now; }
        for (const id of P.keys()) if (!have.has(id)) { t.gone = t.gone || {}; t.gone[id] = now; }
      }
      if ((t.stops || []).map(x => x.id).join() !== (prev.stops || []).map(x => x.id).join()) t.fv.__order = now;
    }
    stampBase.set(t.id, JSON.parse(J(t)));
  }
  function mergeItems(L = [], R = [], gone, localOrder) {
    const LM = new Map(L.map(x => [x.id, x])), RM = new Map(R.map(x => [x.id, x]));
    const ids = localOrder ? [...L, ...R] : [...R, ...L], seen = new Set(), out = [];
    for (const { id } of ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      const l = LM.get(id), r = RM.get(id), x = !l ? r : !r ? l : (l.v || 0) > (r.v || 0) ? l : r;
      if (!(gone[id] && gone[id] >= (x.v || 0))) out.push(x);
    }
    return out;
  }
  function mergeTrip(local, remote) {
    const out = {}, lf = local.fv || {}, rf = remote.fv || {}, gone = { ...(remote.gone || {}) };
    for (const [id, ts] of Object.entries(local.gone || {})) gone[id] = Math.max(gone[id] || 0, ts);
    for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      if (GROUP_KEYS.includes(k)) out[k] = k in remote ? remote[k] : local[k];
      else if (LOCAL_ONLY.includes(k)) out[k] = local[k];
      else if (k === 'track') out[k] = (local.track?.length || 0) > (remote.track?.length || 0) ? local.track : remote.track;
      else if (!['stops', 'expenses', 'fv', 'gone'].includes(k)) out[k] = (lf[k] || 0) > (rf[k] || 0) ? local[k] : remote[k];
    }
    out.stops = mergeItems(local.stops, remote.stops, gone, (lf.__order || 0) > (rf.__order || 0));
    if (local.expenses || remote.expenses) out.expenses = mergeItems(local.expenses, remote.expenses, gone, false);
    const fv = {};
    for (const k of new Set([...Object.keys(lf), ...Object.keys(rf)])) fv[k] = Math.max(lf[k] || 0, rf[k] || 0);
    if (Object.keys(fv).length) out.fv = fv;
    const cut = Date.now() - 30 * 864e5, g = Object.fromEntries(Object.entries(gone).filter(([, ts]) => ts > cut));
    if (Object.keys(g).length) out.gone = g;
    if (out.stops.length && out.stops.every(s => s.done)) out.status = 'done';
    else if (out.status === 'done') out.status = liveTripId === local.id ? 'active' : 'planning';
    return JSON.parse(JSON.stringify(out));
  }
  const crewFixed = new Set();
  function ensureCrew() {
    if (!cloud?.user) return;
    const me = cloud.email;
    for (const t of db.trips) {
      if (!t.group || !t.members?.includes(me) || (t.crew || []).some(c => c.email === me) || crewFixed.has(t.id)) continue;
      crewFixed.add(t.id);
      t.crew = [...(t.crew || []), { email: me, name: myName() }];
      cloud.setGroupMembers(t.id, t.members, t.crew).catch(err => console.warn(err));
    }
  }

  // ---------- Voice directions ----------
  const synth = window.speechSynthesis;
  function voiceFor(lang) {
    const vs = synth?.getVoices() || [], l = lang.toLowerCase();
    return vs.find(v => v.lang.toLowerCase().replace('_', '-') === l) || vs.find(v => v.lang.toLowerCase().startsWith(l.slice(0, 2)));
  }
  function say(text, force) {
    if ((!settings.voice && !force) || !synth) return;
    const clean = trText(String(text)).replace(/<[^>]*>/g, ' ')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();
    if (!clean) return;
    const lang = LANG === 'en' ? 'en-IN' : 'bn-IN';
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = lang;
    const v = voiceFor(lang);
    if (v) u.voice = v;
    synth.cancel();
    synth.speak(u);
  }

  // ---------- Install as an app, works offline ----------
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(e => console.warn(e));
  }
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#installBtn').hidden = false; });
  window.addEventListener('appinstalled', () => { $('#installBtn').hidden = true; toast('📲 অ্যাপ ইনস্টল হয়েছে, হোম স্ক্রিনে আইকন পাবেন।', 'good'); });
  $('#installBtn').addEventListener('click', async () => {
    if (!installEvt) return;
    installEvt.prompt();
    await installEvt.userChoice.catch(() => null);
    installEvt = null;
    $('#installBtn').hidden = true;
  });

  // ---------- Language ----------
  $('#langBtn').textContent = LANG === 'en' ? 'বাংলা' : 'English';
  $('#langBtn').addEventListener('click', () => {
    settings.lang = LANG === 'en' ? 'bn' : 'en';
    write(SET_KEY, settings);
    location.reload();
  });
  if (LANG === 'en' && window.I18N_EN) {
    const D = window.I18N_EN, BL = '\\u0980-\\u09E5\\u09F0-\\u09FF';
    const keys = Object.keys(D).sort((x, y) => y.length - x.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    // A Bangla ending after a hyphen ("Google-এ") becomes a plain space in English ("Google has…")
    const re = new RegExp(`(-)?(?<![${BL}])(?:${keys.join('|')})(?![${BL}])`, 'g');   // the app's own words only
    // One pass, longest text first: your own words (names, notes, plan text) stay as written, the app's words become English
    const RX = list => new RegExp(`(-)?(?<![${BL}])(?:${list.join('|')})(?![${BL}])`, 'g');
    const userStrings = () => {
      if (Date.now() - userCache.at < 1000) return userCache;
      const out = new Set(), add = v => { if (typeof v === 'string' && /[\u0980-\u09FF]/.test(v) && !(v.trim() in D)) out.add(v.trim()); };
      const scan = t => {
        add(t.name); add(t.by); add(t.plan?.summary); add(t.plan?.warnings); add(t.plan?.startName);
        (t.plan?.tips || []).forEach(add); (t.plan?.days || []).forEach(d => Object.values(d).forEach(add));
        (t.stops || []).forEach(x => { add(x.name); add(x.address); add(x.note); Object.values(x.plan || {}).forEach(add); });
        (t.expenses || []).forEach(e => add(e.what));
        (t.crew || []).forEach(c => add(c.name));
      };
      db.trips.forEach(scan);
      if (shareTrip) scan(shareTrip);
      lastResults.forEach(r => { add(r.name); add(r.address); });
      tripPhotos.forEach(p => add(p.stopName));
      const mine = [...out].filter(Boolean).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      userCache = { at: Date.now(), re: mine.length ? RX([...mine, ...keys].sort((x, y) => y.length - x.length)) : re };
      return userCache;
    };
    trText = x => {
      if (!x || !/[\u0980-\u09FF]/.test(x)) return x;
      const keep = [];
      return x.replace(userStrings().re, (m, h) => {
        const k = h ? m.slice(1) : m, w = D[k];
        if (w === undefined) return (h || '') + `\u0001${keep.push(k) - 1}\u0002`;
        return !h ? w : w.startsWith("'") ? w : ' ' + w.trimStart();
      }).replace(/।/g, '.').replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d)).replace(/(\S) {2,}/g, '$1 ').replace(/(\S) ([.,!?)])/g, '$1$2')
        .replace(/\u0001(\d+)\u0002/g, (m, i) => keep[i]);
    };
    const ATTRS = ['placeholder', 'title', 'aria-label'];
    const trAttrs = el => { for (const a of ATTRS) { const v = el.getAttribute(a); if (v) { const w = trText(v); if (w !== v) el.setAttribute(a, w); } } };
    const trNode = n => {
      if (n.nodeType === 3) { if (n.parentElement?.closest('[translate="no"]')) return; const v = n.nodeValue, w = trText(v); if (w !== v) n.nodeValue = w; return; }
      if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE' || n.closest('[translate="no"]')) return;
      trAttrs(n);
      for (const c of n.childNodes) trNode(c);
    };
    document.documentElement.lang = 'en';
    trNode(document.body);
    new MutationObserver(list => {
      for (const m of list) {
        if (m.type === 'characterData') trNode(m.target);
        else if (m.type === 'attributes') trAttrs(m.target);
        else m.addedNodes.forEach(trNode);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    const P = window.prompt.bind(window), C = window.confirm.bind(window), A = window.alert.bind(window);
    window.prompt = (m, d) => P(trText(m), d);
    window.confirm = m => C(trText(m));
    window.alert = m => A(trText(m));
  }

  // ---------- Login and sync (only with a Firebase config) ----------
  function showGate(state, info) {
    ready = false;
    $('#home').hidden = true;
    $('#trip').hidden = true;
    $('#chatView').hidden = true;
    $('#settingsBtn').hidden = true;
    $('#login').hidden = false;
    const msg = {
      loading: info || 'একটু অপেক্ষা করুন…',
      login: 'আপনার ট্রিপ সব ফোন আর কম্পিউটারে পেতে Google অ্যাকাউন্ট দিয়ে লগইন করুন।',
      denied: `<b>${esc(info)}</b> অ্যাকাউন্টটার এই অ্যাপ ব্যবহারের অনুমতি নেই। অ্যাপের মালিককে এই ইমেলটা যোগ করতে বলুন, অথবা অন্য অ্যাকাউন্ট দিয়ে লগইন করুন।`,
      error: `ট্রিপ আনা গেল না (${esc(info)})। ইন্টারনেট দেখে আবার খুলুন।`
    }[state];
    $('#loginMsg').innerHTML = msg;
    $('#loginBtn').hidden = state !== 'login';
    $('#loginSwitch').hidden = !(state === 'denied' || state === 'error');
  }
  function hideGate() {
    $('#login').hidden = true;
    $('#settingsBtn').hidden = false;
    ready = true;
  }
  const syncFail = err => {
    console.warn(err);
    toast(err?.code === 'permission-denied' ? 'সেভ করার অনুমতি নেই। আবার লগইন করুন।' : 'অনলাইনে সেভ করা গেল না, পরে আবার চেষ্টা হবে।', 'bad');
  };
  function syncNow() {
    syncTimer = null;
    if (!cloud?.user || !ready) return;
    const ids = new Set();
    for (const t of db.trips) {
      ids.add(t.id);
      const j = JSON.stringify(t);
      if (synced.get(t.id) !== j) { synced.set(t.id, j); (t.group ? cloud.putGroupTrip(t) : cloud.putTrip(t)).catch(syncFail); }
      if (t.share) pushShare(t);
    }
    for (const id of [...synced.keys()]) if (!ids.has(id)) {
      const was = synced.get(id);
      synced.delete(id);
      if (was && was.includes('"group":')) continue;    // trips with friends are deleted or left on purpose (dropTrip)
      cloud.removeTrip(id).catch(syncFail);
      cloud.deleteTripPhotos(id).catch(err => console.warn(err));
    }
  }
  // A trip changed on another device
  function onRemote(changes) {
    let touched = false, push = false;
    for (const c of changes) {
      const local = db.trips.find(x => x.id === c.id);
      if (c.type === 'removed') {
        if (!local || (c.src === 'u') === !!local.group) continue;   // the trip just moved between "mine" and "with friends"
        if (c.src === 'u' && c.id === liveTripId) continue;
        if (c.id === liveTripId) stopLive();
        db.trips = db.trips.filter(x => x !== local);
        synced.delete(c.id);
        if (c.src === 'g') toast(`"${local.name}" ট্রিপটা আর আপনার সঙ্গে শেয়ার করা নেই।`);
        touched = true;
        continue;
      }
      const remote = c.trip;
      if (!remote) continue;
      const rj = JSON.stringify(remote);
      if (c.src === 'g') {
        // With friends: both sides' changes are kept, even while tracking
        const lj = local ? JSON.stringify(local) : null;
        synced.set(c.id, rj);
        if (lj === rj) { stampBase.set(c.id, JSON.parse(rj)); continue; }
        if (local) stamp(local);                                 // note what this phone changed before mixing in theirs
        const merged = local ? mergeTrip(local, remote) : remote;
        const mj = JSON.stringify(merged);
        stampBase.set(c.id, JSON.parse(mj));
        if (local) db.trips[db.trips.indexOf(local)] = merged; else db.trips.push(merged);
        if (mj !== rj) push = true;
        if (mj !== lj) touched = true;
        continue;
      }
      if (c.id === liveTripId) continue;                       // this device is tracking it, its copy wins
      if (local && JSON.stringify(local) !== synced.get(c.id)) continue;  // our own change is about to upload
      if (synced.get(c.id) === rj) continue;
      if (local) db.trips[db.trips.indexOf(local)] = remote; else db.trips.push(remote);
      synced.set(c.id, rj);
      touched = true;
    }
    ensureCrew();
    if (push) save();
    if (!touched) return;
    write(cacheKey, db);
    if (!tripId) renderHome();
    else if (!trip()) location.hash = '';
    else { renderTrip(); watchCrew(trip()); }
  }
  async function startCloud() {
    showGate('loading');
    try {
      cloud = (await import('./cloud.js')).createCloud(CFG);
    } catch (e) {
      console.error(e);
      return showGate('error', e.message);
    }
    if (CFG.emulator) window.__cloud = cloud;
    if (/^#share-/.test(location.hash)) route();
    cloud.onUser(user => {
      deferredUser = user;
      if (/^#share-/.test(location.hash)) { userDeferred = true; return; }
      userDeferred = false;
      handleUser(user);
    });
  }
  async function handleUser(user) {
      if (unwatch) { unwatch(); unwatch = null; }
      if (unwatchGroups) { unwatchGroups(); unwatchGroups = null; }
      watchChatCloud(false);
      clearTimeout(syncTimer); syncTimer = null;
      sharePushed = new Map(); sharePhotoSig = new Map();
      if (!user) {
        if (unwatchPhotos) { unwatchPhotos(); unwatchPhotos = null; }
        photoTripId = null; tripPhotos = [];
        if (liveTripId) stopLive();
        watchCrew(null);
        db = { trips: [] }; synced = new Map(); tripId = null; cacheKey = DATA_KEY;
        return showGate('login');
      }
      showGate('loading', 'আপনার ট্রিপ আনা হচ্ছে…');
      cacheKey = DATA_KEY + ':' + user.uid;
      let trips, groupsOk = true;
      try {
        trips = await cloud.loadTrips();
        let groups = [];
        try { groups = await cloud.loadGroups(); } catch (e) { groupsOk = false; console.warn(e); }
        const gids = new Set(groups.map(g => g.id));
        trips = trips.filter(t => !gids.has(t.id)).concat(groups);
        if (!groupsOk) trips = trips.concat((read(cacheKey)?.trips || []).filter(t => t.group && !trips.some(x => x.id === t.id)));
      } catch (e) {
        if (e.code === 'permission-denied') return showGate('denied', user.email);
        trips = read(cacheKey)?.trips;
        if (!trips) return showGate('error', e.message);
        toast('ইন্টারনেট নেই, ফোনে রাখা কপি দেখাচ্ছে।');
      }
      if (cloud.user?.uid !== user.uid) return;
      synced = new Map(trips.map(t => [t.id, JSON.stringify(t)]));
      db = { trips };
      // First login on this device: trips made here before login go into the account
      const flag = 'trip-planner-moved:' + user.uid, old = read(DATA_KEY);
      if (old && Array.isArray(old.trips) && !localStorage.getItem(flag)) {
        const have = new Set(trips.map(t => t.id));
        const add = old.trips.filter(t => t && t.id && !have.has(t.id));
        db.trips.push(...add);
        if (add.length) toast(`এই ডিভাইসে আগে বানানো ${bn(add.length)}টি ট্রিপ আপনার অ্যাকাউন্টে তোলা হলো।`, 'good');
        localStorage.setItem(flag, '1');
        localStorage.removeItem(DATA_KEY);   // moved into this account; a second account on this device won't get them
      }
      hideGate();
      stampBase.clear();
      for (const t of db.trips) if (t.group) stampBase.set(t.id, JSON.parse(JSON.stringify(t)));
      ensureCrew();
      save();
      unwatch = cloud.watchTrips(onRemote, err => console.warn(err));
      unwatchGroups = cloud.watchGroups(onRemote, err => console.warn(err));
      watchChatCloud(true);
      route();
      uploadOriginals();
  }
  $('#loginBtn').addEventListener('click', async () => {
    const btn = $('#loginBtn');
    btn.disabled = true;
    try { await cloud.signIn(); }
    catch (e) {
      if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) toast('লগইন হলো না: ' + (e.code || e.message), 'bad');
    } finally { btn.disabled = false; }
  });
  $('#loginSwitch').addEventListener('click', () => cloud?.signOut());
  $('#logoutBtn').addEventListener('click', async () => {
    if (liveTripId && !confirm('ট্র্যাকিং চলছে। লগআউট করলে বন্ধ হয়ে যাবে। চালিয়ে যাবেন?')) return;
    if (syncTimer) { clearTimeout(syncTimer); syncNow(); }
    $('#setDlg').close();
    localStorage.removeItem(cacheKey);
    watchChatCloud(false);
    localStorage.removeItem(CHAT_KEY);   // stays in the account, comes back at the next login
    resetChats();
    location.hash = '';
    await cloud.signOut();
    toast('লগআউট হয়েছে।');
  });

  // ---------- Start ----------
  startSplash();
  if (CLOUD_ON) startCloud(); else route();
}
