// Abre o app mesmo sem internet. Rede primeiro (pega atualizações), cópia guardada se offline. Supabase nunca é guardado.
const CACHE = 'treino-v13';
const APP = ['./', 'index.html', 'estilo.css', 'logica.js', 'guia.js', 'app.js', 'config.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  // desenhos do guia: ficam guardados para abrir na academia sem internet
  'guia/abdominal-1.webp', 'guia/abdominal-2.webp', 'guia/agachamento-halter-1.webp', 'guia/agachamento-halter-2.webp', 'guia/cadeira-extensora-1.webp', 'guia/cadeira-extensora-2.webp', 'guia/desenvolvimento-1.webp', 'guia/desenvolvimento-2.webp', 'guia/elevacao-lateral-1.webp', 'guia/elevacao-lateral-2.webp', 'guia/elevacao-quadril-1.webp', 'guia/elevacao-quadril-2.webp', 'guia/leg-press-1.webp', 'guia/leg-press-2.webp', 'guia/mesa-flexora-1.webp', 'guia/mesa-flexora-2.webp', 'guia/panturrilha-pe-1.webp', 'guia/panturrilha-pe-2.webp', 'guia/panturrilha-sentado-1.webp', 'guia/panturrilha-sentado-2.webp', 'guia/prancha-1.webp', 'guia/puxada-frente-1.webp', 'guia/puxada-frente-2.webp', 'guia/puxada-neutra-1.webp', 'guia/puxada-neutra-2.webp', 'guia/remada-baixa-1.webp', 'guia/remada-baixa-2.webp', 'guia/rosca-direta-1.webp', 'guia/rosca-direta-2.webp', 'guia/rosca-martelo-1.webp', 'guia/rosca-martelo-2.webp', 'guia/supino-halter-1.webp', 'guia/supino-halter-2.webp', 'guia/supino-inclinado-1.webp', 'guia/supino-inclinado-2.webp', 'guia/terra-romeno-1.webp', 'guia/terra-romeno-2.webp', 'guia/triceps-corda-1.webp', 'guia/triceps-corda-2.webp', 'guia/triceps-frances-1.webp', 'guia/triceps-frances-2.webp',
  'guia/supino-maquina-1.webp', 'guia/supino-maquina-2.webp', 'guia/crucifixo-maquina-1.webp', 'guia/crucifixo-maquina-2.webp', 'guia/crucifixo-inverso-1.webp', 'guia/crucifixo-inverso-2.webp', 'guia/rosca-scott-1.webp', 'guia/rosca-scott-2.webp', 'guia/desenvolvimento-maquina-1.webp', 'guia/desenvolvimento-maquina-2.webp', 'guia/puxada-reta-1.webp', 'guia/puxada-reta-2.webp', 'guia/abdominal-infra-1.webp', 'guia/abdominal-infra-2.webp',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(APP)).then(() => self.skipWaiting())));
// O domínio é dividido com os outros apps: só mexe nos caches que começam com "treino-".
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('treino-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.hostname.endsWith('supabase.co')) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); }
    return r;
  }).catch(() => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? c.match('index.html') : Response.error())))));
});
