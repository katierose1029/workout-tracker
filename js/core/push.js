/* Background timer notifications via Firebase Cloud Messaging. A Cloud Function (functions/index.js) sends a push when a
   timer ends, so it still arrives if the app is closed or the phone is locked. Needs: a signed-in account, notification
   permission, and FIREBASE_VAPID_KEY in firebase-config.js. Everything here is a quiet no-op when any of that is missing. */
'use strict';
var PUSH_REGION='us-central1';
function pushGet(k){try{return localStorage.getItem(k);}catch(e){return null;}}
function pushSet(k,v){try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v);}catch(e){}}
function pushAvailable(){
  try{
    return !!(window.Notification&&navigator.serviceWorker&&window.PushManager&&window.firebase&&firebase.apps&&firebase.apps.length
      &&firebase.messaging&&firebase.functions&&window.FIREBASE_VAPID_KEY&&String(FIREBASE_VAPID_KEY).indexOf('REPLACE_ME')!==0&&Store&&Store.db);
  }catch(e){return false;}
}
function pushOn(){return pushAvailable()&&Notification.permission==='granted'&&pushGet('ppw1:push')==='1'&&!!pushGet('ppw1:pushtok');}
function pushCall(name,data){
  try{return firebase.app().functions(PUSH_REGION).httpsCallable(name)(data);}catch(e){return Promise.reject(e);}
}
/* Turn on (must run from a tap so the permission prompt is allowed). Resolves to 'on' or a short reason string. */
function enablePush(){
  if(!pushAvailable())return Promise.resolve('Not available here. Sign in, and on iPhone add the app to your Home Screen first.');
  return Notification.requestPermission().then(function(p){
    if(p!=='granted')return 'Notifications are blocked. Allow them in your browser or phone settings.';
    return navigator.serviceWorker.ready.then(function(reg){
      return firebase.messaging().getToken({vapidKey:FIREBASE_VAPID_KEY,serviceWorkerRegistration:reg});
    }).then(function(tok){
      if(!tok)return 'Could not get a notification token.';
      pushSet('ppw1:pushtok',tok);pushSet('ppw1:push','1');return 'on';
    });
  }).catch(function(e){return 'Could not turn on notifications.';});
}
function disablePush(){pushCancel();pushSet('ppw1:push',null);pushSet('ppw1:pushtok',null);}
function pushText(T){return {title:T.name,body:T.work?'Time! Log your reps.':'Rest over. Next set!'};}
/* Schedule (or reschedule, for +15s) the push for the running timer. */
function pushSchedule(T){
  if(!T||!pushOn())return;
  var secs=Math.round((T.end-Date.now())/1000);if(!(secs>=1))return;
  T.pid=Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  var t=pushText(T);
  pushCall('scheduleTimerPush',{id:T.pid,token:pushGet('ppw1:pushtok'),seconds:secs,title:t.title,body:t.body}).catch(function(){});
}
function pushCancel(){
  var T=S.timer;
  if(!T||!T.pid||!pushOn())return;
  T.pid=null;
  pushCall('cancelTimerPush',{}).catch(function(){});
}
