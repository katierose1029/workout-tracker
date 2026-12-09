/* Rest timer: per-exercise rest length (15s-90s in 15s steps) and a countdown that survives re-renders.
   The countdown stores an end time, so it stays correct if the phone sleeps or the tab is in the background. */
'use strict';
var REST_MIN=15,REST_MAX=90,REST_STEP=15,REST_DEFAULT=60;
var REST_OPTIONS=[15,30,45,60,75,90];
var restTick=null;
/* Timed movements (planks, holds, wall sits): you still log lb and reps, and a timer button counts the hold. */
var TIMED_OPTIONS=[15,20,30,45,60,90,120];
function isTimed(e){return !!(e&&(e.timed||e.u==='sec'));}
function snapTimed(sec){
  var n=num(sec);if(!(n>0))return 30;
  var best=TIMED_OPTIONS[0];TIMED_OPTIONS.forEach(function(o){if(Math.abs(o-n)<Math.abs(best-n))best=o;});
  return best;
}
/* Reps range to show: for a timed movement, an old seconds-style "30 sec" is not a rep range, so hide it. */
function repsText(e){
  var t=String((e&&e.t)||'');
  return (isTimed(e)&&/sec/i.test(t))?'':t;
}
/* Length of the timer for a timed movement: its saved "d", else the seconds in an older "30 sec" range, else 30. */
function timedDur(e){
  if(e&&e.d)return snapTimed(e.d);
  var m=e&&/(\d+)\s*(?:sec|s\b)/i.exec(String(e.t||''));
  return snapTimed(m?m[1]:30);
}

/* Snap any number of seconds to the nearest allowed value (15..90, step 15). */
function clampRest(sec){
  var n=Math.round(num(sec)/REST_STEP)*REST_STEP;
  if(!(n>0))return REST_DEFAULT;
  return Math.min(REST_MAX,Math.max(REST_MIN,n));
}
/* Rest length for an exercise: the user's saved choice, else the plan's "r" value (editable in Edit plan), else 60s. */
function restFor(base,e){
  var saved=S.meta.rest&&S.meta.rest[base];
  if(saved)return clampRest(saved);
  return clampRest(e&&e.r);
}
function fmtClock(sec){
  sec=Math.max(0,Math.ceil(sec));
  return Math.floor(sec/60)+':'+pad(sec%60);
}
function restLeft(){return S.timer?Math.max(0,(S.timer.end-Date.now())/1000):0;}

/* Completion chime: two short notes (triangle wave, audible on phone speakers). The AudioContext is created/resumed when a timer is
   started (a tap), because browsers like iOS Safari keep audio silent if it is first created later on a timer. */
var CHIME_LEVELS={off:0,low:0.15,medium:0.4,high:0.9},restAudio=null;
/* Chime loudness is a per-device choice (saved in localStorage like the theme); default is medium. */
function chimeLevel(){var v;try{v=localStorage.getItem('ppw1:chime');}catch(e){}return CHIME_LEVELS.hasOwnProperty(v)?v:'medium';}
function unlockAudio(){
  try{
    var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
    if(!restAudio)restAudio=new AC();
    if(restAudio.state==='suspended')restAudio.resume();
  }catch(e){restAudio=null;}
  return restAudio;
}
function restBeep(){
  try{if(navigator.vibrate)navigator.vibrate([120,60,120]);}catch(e){}
  var vol=CHIME_LEVELS[chimeLevel()];if(!vol)return;
  try{
    var ctx=unlockAudio();if(!ctx)return;
    var play=function(){
      [660,880,660,880].forEach(function(f,i){
        var t=ctx.currentTime+i*0.22,o=ctx.createOscillator(),g=ctx.createGain();
        o.type='triangle';o.frequency.value=f;
        g.gain.setValueAtTime(0.0001,t);
        g.gain.exponentialRampToValueAtTime(vol,t+0.02);
        g.gain.exponentialRampToValueAtTime(0.0001,t+0.3);
        o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+0.35);
      });
    };
    if(ctx.state==='running')play();
    else if(ctx.resume)ctx.resume().then(play,play);else play();
  }catch(e){}
}
function startRest(base,name,sec,work){
  unlockAudio();
  sec=work?snapTimed(sec):clampRest(sec);
  S.timer={base:base,name:name,secs:sec,end:Date.now()+sec*1000,done:false,work:!!work};
  if(restTick)clearInterval(restTick);
  restTick=setInterval(tickRest,250);
  pushSchedule(S.timer);
  render();
}
function stopRest(){
  if(restTick){clearInterval(restTick);restTick=null;}
  pushCancel();
  S.timer=null;render();
}
function tickRest(){
  var T=S.timer;if(!T){if(restTick){clearInterval(restTick);restTick=null;}return;}
  var left=restLeft();
  if(left<=0&&!T.done){
    T.done=true;T.end=Date.now();pushCancel();restBeep();
    clearInterval(restTick);restTick=null;
    setTimeout(function(){if(S.timer===T)stopRest();},5000);
    render();return;
  }
  var el=document.getElementById('resttime');if(el)el.textContent=fmtClock(left);
  var bar=document.getElementById('restbar');if(bar)bar.style.width=Math.round(left/T.secs*100)+'%';
}
/* Floating bar shown on every tab while a timer runs (drawn by render() in js/ui/shell.js). */
function timerBar(){
  var T=S.timer;if(!T)return '';
  var left=restLeft();
  return '<div class="resttimer'+(T.done?' done':'')+'" role="timer" aria-live="off"><div class="restfill"><i id="restbar" style="width:'+(T.done?0:Math.round(left/T.secs*100))+'%"></i></div>'
    +'<div class="restrow"><div><div class="small">'+(T.done?(T.work?'Time! Log your reps.':'Rest over. Next set!'):(T.work?'Hold · ':'Rest · ')+esc(T.name))+'</div><b id="resttime">'+(T.done?'0:00':fmtClock(left))+'</b></div>'
    +'<div class="row" style="gap:6px">'+(T.done?'':'<button class="btn sm" data-act="restadd">+15s</button>')+'<button class="btn sm" data-act="reststop">'+(T.done?'Dismiss':'Skip')+'</button></div></div></div>';
}
