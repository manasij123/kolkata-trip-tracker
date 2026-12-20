'use strict';
{
  // ---------- Small helpers ----------
  const $ = s => document.querySelector(s);
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const secs = s => parseInt(s, 10) || 0;
  const mins = sec => { const m = Math.max(1, Math.round(sec / 60)); return m < 60 ? `${bn(m)} মিনিট` : `${bn(Math.floor(m / 60))} ঘণ্টা ${m % 60 ? bn(m % 60) + ' মিনিট' : ''}`; };
  const fmtDate = s => s ? new Date(s + 'T00:00').toLocaleDateString('bn-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'তারিখ ঠিক হয়নি';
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
  const settings = Object.assign({ mapsKey: '', geminiKey: '', model: 'gemini-flash-latest', radius: 300, travelMode: 'AUTO' }, read(SET_KEY) || {});
  // Shared app config (config.js): with a Firebase config you log in and trips live in your account.
  const CFG = window.APP_CONFIG || {};
  const CLOUD_ON = !!(CFG.firebase && CFG.firebase.apiKey);
  const mapsKey = () => CFG.mapsKey || settings.mapsKey;
  const aiReady = () => CLOUD_ON || !!settings.geminiKey;
  let cloud = null, ready = !CLOUD_ON, cacheKey = DATA_KEY, synced = new Map(), syncTimer = null, unwatch = null;
  let db = CLOUD_ON ? { trips: [] } : read(DATA_KEY);
  if (!db || !Array.isArray(db.trips)) db = { trips: seedTrips() };
  const save = () => {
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
      sc.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(mapsKey())}&v=weekly&loading=async&language=bn&region=IN&callback=__gmReady`;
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
    pin(lat, lng, html, onClick) {
      if (this.kind === 'g') { const p = new this.G.Pin(new this.G.LatLng(lat, lng), html, onClick); p.setMap(this.map); return p; }
      const m = L.marker([lat, lng], { icon: L.divIcon({ className: 'pin-l', html, iconSize: html.includes('start-pin') ? [64, 26] : [30, 30] }) }).addTo(this.map);
      if (onClick) m.on('click', onClick);
      return m;
    },
    drop(o) { if (o) this.kind === 'g' ? o.setMap(null) : o.remove(); },
    polyline(pts, style) {
      if (this.kind === 'g') return new this.G.Polyline({ map: this.map, path: pts, strokeColor: style.color, strokeOpacity: style.dash ? 0 : 0.85, strokeWeight: style.weight, icons: style.dash ? [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.7, scale: 3 }, offset: '0', repeat: '14px' }] : [] });
      return L.polyline(pts.map(p => [p.lat, p.lng]), { color: style.color, weight: style.weight, dashArray: style.dash ? '6 8' : null, opacity: 0.85 }).addTo(this.map);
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
  async function searchPlaces(q) {
    if (MapView.kind === 'g') {
      const { Place } = await google.maps.importLibrary('places');
      const req = { textQuery: q, fields: ['displayName', 'formattedAddress', 'location'], maxResultCount: 6, language: 'bn' };
      const t = trip();
      if (t?.stops.length) req.locationBias = { lat: t.stops[0].lat, lng: t.stops[0].lng };
      const { places } = await Place.searchByText(req);
      return (places || []).map(p => ({ name: p.displayName, address: p.formattedAddress, lat: p.location.lat(), lng: p.location.lng() }));
    }
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=bn,en&q=' + encodeURIComponent(q));
    if (!r.ok) throw new Error('search ' + r.status);
    const j = await r.json();
    return j.map(x => ({ name: x.name || x.display_name.split(',')[0], address: x.display_name, lat: +x.lat, lng: +x.lon }));
  }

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
    'routes.legs.steps.distanceMeters', 'routes.legs.steps.polyline.encodedPolyline', 'routes.legs.steps.navigationInstruction'
  ].join(',');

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
        travelMode: mode, languageCode: 'bn', units: 'METRIC', computeAlternativeRoutes: mode === 'TRANSIT'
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
        rows.push(`<li>${v.icon} <b>${esc(v.label)} ${esc(line)}</b>${t.headsign ? ` (${esc(t.headsign)} অভিমুখী)` : ''}<br><span class="muted">${esc(dep)} থেকে উঠুন${time ? ` · ${esc(time)}` : ''} → ${esc(arr)}-এ নামুন${t.stopCount ? ` · ${bn(t.stopCount)}টি স্টপ` : ''}</span></li>`);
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
      return `<button type="button" class="mode ${m === chosen ? 'on' : ''}" data-mode="${m}">${icon} ${m === 'DRIVE' ? driveLabel(r.distanceMeters || 0) : label}${m === o.rec ? ' ✅' : ''}<small>${mins(secs(r.duration))} · ${distText(r.distanceMeters || 0)}</small></button>`;
    }).join('');
    const [ri, rl] = MODE_INFO[o.rec] || ['', ''];
    return `${o.rec ? `<p class="rec">✅ পরামর্শ: <b>${ri} ${o.rec === 'DRIVE' ? driveLabel(o.opts.DRIVE.route.distanceMeters || 0) : rl}</b>। ${esc(o.why)}</p>` : ''}
      <div class="modes" role="group" aria-label="কীভাবে যাবেন">${btns}</div>
      ${chosen !== o.rec ? '<p class="muted" style="margin:0">আপনার বাছাই করা উপায় দেখানো হচ্ছে। ✅ চিহ্ন দেওয়াটা চাপলে আবার পরামর্শ মেনে চলবে।</p>' : ''}`;
  }

  // ---------- Following the route: which step am I on, walking or riding? ----------
  let nav = null, offCount = 0, lastReroute = 0, follow = false;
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
        if (navigator.vibrate) navigator.vibrate([300, 120, 300]);
      } else if (nav.cur >= 0 && step.mode === 'TRANSIT') {
        const v = tLine(step.t);
        toast(`${v.icon} এবার ${v.label} ${v.line} ধরুন, ${v.arr}-এ নামবেন।`, 'good');
        if (navigator.vibrate) navigator.vibrate(200);
      }
      nav.cur = si;
    }
    if (step.mode === 'TRANSIT' && toEnd < 600 && !step.warned) {
      step.warned = true;
      toast(`🔔 সামনেই ${tLine(step.t).arr}। নামার জন্য তৈরি হন।`, 'good');
      if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 400]);
    }

    let now;
    if (step.mode === 'TRANSIT') {
      const v = tLine(step.t);
      now = `${v.icon} <b>${esc(v.label)} ${esc(v.line)}</b>-এ চলুন → <b>${esc(v.arr)}</b>-এ নামবেন · আর ${distText(toEnd)}`;
    } else if (next?.mode === 'TRANSIT') {
      const v = tLine(next.t);
      now = `🚶 হেঁটে <b>${esc(v.dep)}</b> যান · ${distText(toEnd)} · তারপর ${v.icon} ${esc(v.label)} ${esc(v.line)}`;
    } else if (next?.instr) {
      now = `↱ ${distText(toEnd)} পরে: <b>${esc(next.instr)}</b>`;
    } else if (!next) {
      now = `🏁 গন্তব্য আর ${distText(left)}`;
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
      stops: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            id: { type: 'STRING' }, day: { type: 'INTEGER' }, arrive: { type: 'STRING' }, stayMinutes: { type: 'INTEGER' },
            howToReach: { type: 'STRING' }, whatToDo: { type: 'STRING' }, tips: { type: 'STRING' }
          },
          required: ['id', 'day', 'arrive', 'stayMinutes', 'howToReach', 'whatToDo', 'tips']
        }
      }
    },
    required: ['summary', 'warnings', 'stops']
  };

  async function aiPlan(t, origin) {
    const date = t.startDate ? new Date(t.startDate + 'T00:00') : null;
    const prompt = [
      'You are an expert local travel planner for India and the world. Write every text value in simple Bengali (Bangla script).',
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
      'whatToDo (main things to see/do), tips (tickets, dress code, closed days, nearby food, safety).',
      'summary: 2-4 sentences with when to leave the starting point. warnings: closures or problems on that date, otherwise an empty string.',
      'Be honest: if unsure about a timing or fare, say it is approximate.'
    ].join('\n');
    if (CLOUD_ON) return cloud.aiJson(prompt, CFG.aiModel);
    const model = (settings.model || 'gemini-flash-latest').trim();
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': settings.geminiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: PLAN_SCHEMA, temperature: 0.4 }
      })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error?.message || 'Gemini ' + r.status);
    const text = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
    if (!text) throw new Error('AI কোনো উত্তর দেয়নি');
    return JSON.parse(text);
  }

  function applyPlan(t, plan) {
    const byId = new Map(t.stops.map(s => [s.id, s]));
    const ordered = [];
    for (const p of plan.stops || []) {
      const s = byId.get(String(p.id).trim());
      if (!s) continue;
      byId.delete(s.id);
      s.plan = { day: p.day, arrive: p.arrive, stayMinutes: p.stayMinutes, howToReach: p.howToReach, whatToDo: p.whatToDo, tips: p.tips };
      ordered.push(s);
    }
    t.stops = ordered.concat([...byId.values()]);
    t.plan = { summary: plan.summary || '', warnings: plan.warnings || '', at: Date.now(), order: t.stops.map(s => s.id).join(',') };
    t.autoOrder = false;
  }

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
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      }
    }
    const nx = nextStop(t);
    if (changed) {
      if (!nx) { t.status = 'done'; toast('🎉 ট্রিপ সম্পূর্ণ! সব জায়গায় পৌঁছে গেছেন।', 'good'); stopLive(); }
      save();
      if (tripId === t.id) renderTrip(); else if (!tripId) renderHome();
    }
    $('#liveStatus').textContent = nx
      ? `${isDemo ? 'ডেমো চলছে' : 'লাইভ GPS চালু'} · পরের গন্তব্য "${nx.name}" ${distText(distM(lastPos, nx))} দূরে`
      : 'সব জায়গা ঘোরা হয়ে গেছে';
    if (tripId === t.id) {
      if (needNextRoute(t)) renderNext();
      else if (nav && nav.toId === nx?.id) navStep(lastPos, acc);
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
        <p class="muted" style="margin:0">${esc(fmtDate(t.startDate))} · ${bn(t.days || 1)} দিন · ${bn(n)}টি জায়গা</p>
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
    if (st?.fixed) startLine = `🏠 শুরুর জায়গা সেভ হয়েছে (${esc(new Date(st.at).toLocaleString('bn-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }))}) <button type="button" class="btn small" data-start-auto>↺ আবার অটো করুন</button>`;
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
      ${startLine ? `<p class="muted" style="margin:0">${startLine}</p>` : ''}
      ${autoBtn ? `<div class="wrap">${autoBtn}<span class="muted">${auto ? 'কাছের জায়গা আগে, এক পথে সাজানো থাকবে।' : 'আপনার/AI-এর সাজানো ক্রম রাখা আছে।'}</span></div>` : ''}`;
  }

  function renderPlan() {
    const p = trip().plan;
    if (!p?.summary) return;
    const ids = trip().stops.map(s => s.id).join(',');
    const drift = p.order && p.order !== ids ? '<p><b>ℹ️ ক্রম বদলেছে:</b> AI-এর লেখা সময়গুলো এখনকার ক্রমের সঙ্গে নাও মিলতে পারে। দরকার হলে আবার AI প্ল্যান বানান।</p>' : '';
    $('#planBox').innerHTML = `<p>${esc(p.summary)}</p>${drift}${p.warnings ? `<p><b>⚠️ সাবধান:</b> ${esc(p.warnings)}</p>` : ''}<p class="muted">AI-এর লেখা সময় ও ভাড়া আনুমানিক। আসল বাস/মেট্রো/ট্রেন প্রতিটা জায়গার "রাস্তা দেখুন" বাটনে Google থেকে দেখে নিন।</p>`;
  }

  function renderStops() {
    const t = trip();
    const nx = nextStop(t);
    let lastDay = null;
    $('#stops').innerHTML = t.stops.length ? t.stops.map((s, i) => {
      const p = s.plan || {};
      const prev = i > 0 ? t.stops[i - 1] : null;
      const linkFrom = prev || (t.start?.fixed ? t.start : null);
      let dayHead = '';
      if ((t.days || 1) > 1 && p.day && p.day !== lastDay) { lastDay = p.day; dayHead = `<div class="day-title">দিন ${bn(p.day)}</div>`; }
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
          ${p.tips ? `<p><b>টিপস:</b> ${esc(p.tips)}</p>` : ''}
        </div>` : ''}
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
        ${live ? `<button type="button" class="btn small" data-follow>${follow ? '🎯 আপনাকে অনুসরণ করছে' : '🎯 আমাকে অনুসরণ করুন'}</button>` : ''}</div>`;
    nav = null;
    if (keep) $('#nextRoute')._o = keep;
    nextRouted = !!lastPos;
    if (lastPos) { nextFrom = { lat: lastPos.lat, lng: lastPos.lng }; nextAt = Date.now(); showRoute(lastPos, nx, $('#nextRoute'), reroute); }
    else $('#nextRoute').innerHTML = '<p class="muted">আপনার লোকেশন পেলেই এখান থেকে রাস্তা দেখাবে।</p>';
  }

  $('#nextBox').addEventListener('click', e => {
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
    const el = document.getElementById('stop-' + id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('focus');
    setTimeout(() => el.classList.remove('focus'), 1800);
  }

  // ---------- Views ----------
  async function route() {
    if (!ready) return;
    const m = location.hash.match(/^#trip-([\w-]+)$/);
    const t = m && db.trips.find(x => x.id === m[1]);
    $('#home').hidden = !!t;
    $('#trip').hidden = !t;
    if (!t) { tripId = null; clearInterval(planTimer); renderHome(); resumeLive(); return; }
    tripId = t.id;
    watchTripPhotos(t.id);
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
      lastResults = direct ? [direct] : await searchPlaces(q);
      box.innerHTML = lastResults.length ? lastResults.map((r, i) => `<div class="result"><div><b>${esc(r.name || (r.kind === 'pluscode' ? '📍 প্লাস কোডের জায়গা' : '📍 এই লোকেশন'))}</b><span class="muted">${esc(r.address || '')}</span></div><button type="button" class="btn small green" data-add="${i}">➕ যোগ</button></div>`).join('')
        : '<p class="muted">কিছু পাওয়া গেল না। অন্য নামে বা শহরের নাম জুড়ে খুঁজুন।</p>';
    } catch (err) {
      box.innerHTML = `<p class="muted">খোঁজা গেল না (${esc(err.message)})। ${MapView.kind === 'g' ? 'key-তে Places API (New) চালু আছে কিনা দেখুন।' : 'ইন্টারনেট দেখুন।'}</p>`;
    }
  });
  $('#searchResults').addEventListener('click', e => {
    const b = e.target.closest('[data-add]');
    if (!b) return;
    addStop(lastResults[+b.dataset.add]);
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
    showLoader('🤖 AI আপনার প্ল্যান বানাচ্ছে…', `${t.stops.length}টি জায়গা · ১৫–৩০ সেকেন্ড লাগতে পারে`.replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]));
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
    if (e.target.closest('[data-del-trip]') && confirm(`"${t.name}" ট্রিপটা মুছে দেবেন?`)) {
      if (liveTripId === t.id) stopLive();
      db.trips = db.trips.filter(x => x.id !== t.id);
      save();
      location.hash = '';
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
    const ex = t.expenses || [], total = expTotal(t), people = Math.max(1, +t.people || 1);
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
    const dist = trackLen(t.track), total = expTotal(t), people = Math.max(1, +t.people || 1);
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
      const text = storyText(t);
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
  const fmtWhen = ms => new Date(ms).toLocaleString('bn-IN', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const fmtTime = ms => new Date(ms).toLocaleTimeString('bn-IN', { hour: 'numeric', minute: '2-digit' });

  function watchTripPhotos(id) {
    if (photoTripId === id) return;
    if (unwatchPhotos) { unwatchPhotos(); unwatchPhotos = null; }
    photoTripId = id; tripPhotos = [];
    if (!id || !cloud?.user) return;
    unwatchPhotos = cloud.watchPhotos(id, list => {
      tripPhotos = list.sort((a, b) => a.takenAt - b.takenAt);
      if (tripId === id) { renderStops(); renderAlbum(); renderStory(); }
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

  // ---------- Login and sync (only with a Firebase config) ----------
  function showGate(state, info) {
    ready = false;
    $('#home').hidden = true;
    $('#trip').hidden = true;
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
      if (synced.get(t.id) !== j) { synced.set(t.id, j); cloud.putTrip(t).catch(syncFail); }
    }
    for (const id of [...synced.keys()]) if (!ids.has(id)) {
      synced.delete(id);
      cloud.removeTrip(id).catch(syncFail);
      cloud.deleteTripPhotos(id).catch(err => console.warn(err));
    }
  }
  // A trip changed on another device
  function onRemote(changes) {
    let touched = false;
    for (const c of changes) {
      if (c.id === liveTripId) continue;                       // this device is tracking it, its copy wins
      const local = db.trips.find(x => x.id === c.id);
      if (local && JSON.stringify(local) !== synced.get(c.id)) continue;  // our own change is about to upload
      if (c.type === 'removed') {
        if (!local) continue;
        db.trips = db.trips.filter(x => x.id !== c.id);
        synced.delete(c.id);
      } else {
        if (!c.trip) continue;
        const j = JSON.stringify(c.trip);
        if (synced.get(c.id) === j) continue;
        if (local) db.trips[db.trips.indexOf(local)] = c.trip; else db.trips.push(c.trip);
        synced.set(c.id, j);
      }
      touched = true;
    }
    if (!touched) return;
    write(cacheKey, db);
    if (!tripId) renderHome();
    else if (!trip()) location.hash = '';
    else { nextShownId = null; renderTrip(); }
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
    cloud.onUser(async user => {
      if (unwatch) { unwatch(); unwatch = null; }
      clearTimeout(syncTimer); syncTimer = null;
      if (!user) {
        if (unwatchPhotos) { unwatchPhotos(); unwatchPhotos = null; }
        photoTripId = null; tripPhotos = [];
        if (liveTripId) stopLive();
        db = { trips: [] }; synced = new Map(); tripId = null; cacheKey = DATA_KEY;
        return showGate('login');
      }
      showGate('loading', 'আপনার ট্রিপ আনা হচ্ছে…');
      cacheKey = DATA_KEY + ':' + user.uid;
      let trips;
      try {
        trips = await cloud.loadTrips();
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
      save();
      unwatch = cloud.watchTrips(onRemote, err => console.warn(err));
      route();
      uploadOriginals();
    });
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
    location.hash = '';
    await cloud.signOut();
    toast('লগআউট হয়েছে।');
  });

  // ---------- Start ----------
  startSplash();
  if (CLOUD_ON) startCloud(); else route();
}
