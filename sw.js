/* Offline support. Bump VERSION whenever you change any app file (index.html, css/, js/) so phones pick it up. */
var VERSION='v20';
var CACHE='workout-tracker-'+VERSION;
var SHELL=['firebase-config.js','firebase-backend.js','./','index.html','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png',
  'css/base.css',
  'css/today.css',
  'css/month.css',
  'css/progress.css',
  'js/data/program.js',
  'js/data/videos.js',
  'js/data/mobility.js',
  'js/data/cycle.js',
  'js/core/helpers.js',
  'js/core/state.js',
  'js/core/program.js',
  'js/core/store.js',
  'js/core/stats.js',
  'js/core/mobility.js',
  'js/core/cycle.js',
  'js/core/rest.js',
  'js/ui/shell.js',
  'js/ui/plan-editor.js',
  'js/pages/today.js',
  'js/pages/month.js',
  'js/pages/progress.js',
  'js/pages/settings.js',
  'js/app.js'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(CACHE).then(function(c){return Promise.all(SHELL.map(function(u){return fetch(new Request(u,{cache:'reload'})).then(function(r){if(!r.ok)throw new Error(u);return c.put(u,r);});}));}).then(function(){return self.skipWaiting();}));});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k.indexOf('workout-tracker-')===0&&k!==CACHE;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));});
self.addEventListener('fetch',function(e){
  var req=e.request;if(req.method!=='GET')return;
  var url=new URL(req.url);
  /* Fonts and other outside files: use them when online, keep a copy for offline. */
  if(url.origin!==location.origin){
    e.respondWith(caches.open(CACHE).then(function(c){return fetch(req).then(function(r){c.put(req,r.clone());return r;}).catch(function(){return c.match(req);});}));
    return;
  }
  /* Our own files: ask the network first (revalidating, so updates show on the next open) and keep a copy.
     Offline, or if the network takes over 4 seconds, use the saved copy. */
  e.respondWith(caches.open(CACHE).then(function(c){
    var saved=c.match(req,{ignoreSearch:true});
    var net=fetch(new Request(req,{cache:'no-cache'})).then(function(r){if(r&&r.ok)c.put(req,r.clone());return r;});
    var slow=new Promise(function(res){setTimeout(function(){saved.then(function(h){if(h)res(h);});},4000);});
    return Promise.race([net,slow]).catch(function(){return saved.then(function(h){return h||net;});});
  }));
});
