// ADN Muay-Thaï 2.0 — Service Worker (v2 : pages toujours à jour quand il y a du réseau)
const CACHE_NAME = 'adn-muaythai-v2';

const FICHIERS_A_CACHER = [
  './',
  './index.html',
  './inscription-adherent-en-ligne.html',
  './inscription-enfant-en-ligne.html',
  './manifest.json',
  './icon-192x192.png',
  './icon-512x512.png'
];

// Installation : mise en cache des fichiers un par un (un fichier manquant ne bloque plus les autres)
self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return Promise.all(FICHIERS_A_CACHER.map(function(f) {
        return cache.add(f).catch(function() { console.warn('Non mis en cache :', f); });
      }));
    })
  );
  self.skipWaiting();
});

// Activation : suppression des anciens caches
self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(noms) {
      return Promise.all(noms.filter(function(n) { return n !== CACHE_NAME; })
        .map(function(n) { return caches.delete(n); }));
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function(event) {
  const req = event.request;
  const url = req.url;
  if (url.includes('formspree.io') || url.includes('firebase') || url.includes('googleapis.com') ||
      url.includes('gstatic.com') || req.method !== 'GET') {
    return;
  }
  const estPage = req.mode === 'navigate' || url.split('?')[0].endsWith('.html');
  if (estPage) {
    // Pages : réseau d'abord (nouvelle version tout de suite), sinon copie hors ligne
    event.respondWith(
      fetch(req).then(function(rep) {
        if (rep && rep.status === 200) {
          const copie = rep.clone();
          caches.open(CACHE_NAME).then(function(c) { c.put(req, copie); });
        }
        return rep;
      }).catch(function() {
        return caches.match(req, { ignoreSearch: true }).then(function(r) {
          return r || caches.match('./index.html');
        });
      })
    );
    return;
  }
  // Autres fichiers (images…) : cache d'abord
  event.respondWith(
    caches.match(req).then(function(r) {
      return r || fetch(req).then(function(rep) {
        if (rep && rep.status === 200 && rep.type === 'basic') {
          const copie = rep.clone();
          caches.open(CACHE_NAME).then(function(c) { c.put(req, copie); });
        }
        return rep;
      });
    })
  );
});
