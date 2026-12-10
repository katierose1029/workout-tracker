/* Plan editing shared by Today, Month and Settings: edit a workout day, start a new month. */
'use strict';
/* One plan movement -> an editable row in the Edit plan screen. */
function edRow(e){var r=clone(e);r.v=videoFor(r.n)||'';r._id=++edSeq;if(isTimed(r)){r.d=timedDur(r);r.timed=true;r.t=repsText(r);}return r;}
/* Movements that can be put back: removed in this edit, or in the month's plan but not in the day now. */
function edRestorable(M,m){
  var have={},out=[],seen={};
  M.ex.forEach(function(e){have[normKey(String(e.n))]=true;});
  (M.removed||[]).concat(((m&&m.days[M.dayKey])||{ex:[]}).ex||[]).forEach(function(e){
    var k=normKey(String(e.n));if(!k||have[k]||seen[k])return;seen[k]=true;out.push(e);
  });
  return out;
}
function openEdit(dayKey){
  var m=monthAt(S.dayIdx),day=dayPlan(m,S.week,dayKey)||{title:'',ex:[]},def=DAYS.filter(function(d){return d.k===dayKey;})[0];
  S.modal={type:'edit',dayKey:dayKey,title:'Edit '+def.name,sel:{},msg:null,ex:(day.ex||[]).map(edRow),removed:[],dayTitle:day.title||def.name,whole:false};render();
}
function saveEdit(){
  var M=S.modal,m=monthAt(S.dayIdx);
  var ex=M.ex.filter(function(e){return String(e.n).trim();}).map(function(e){var o={n:tc(String(e.n).trim()),s:e.s||3,u:'reps'};if(e.timed){o.timed=true;o.d=snapTimed(e.d);}var tt=String(e.t||'').trim();if(tt)o.t=tt;if(e.r)o.r=e.r;if(e.ss)o.ss=true;return o;});
  ex.forEach(function(e,i){if(i===ex.length-1)delete e.ss;});
  S.meta.videos=S.meta.videos||{};
  M.ex.forEach(function(e){
    var n=String(e.n).trim();if(!n)return;
    if(S.meta.rest)delete S.meta.rest[normKey(n)]; /* the rest you just set in the plan wins over an old dropdown choice */
    var key=normKey(n),v=String(e.v||'').trim();
    if(v&&!/^https?:\/\//i.test(v))v='https://'+v;
    if(v===(VIDEOS[key]||''))delete S.meta.videos[key];else S.meta.videos[key]=v;
  });
  var entry={title:M.dayTitle,ex:ex};
  if(S.meta.ss&&S.meta.ss[m.id])delete S.meta.ss[m.id][M.dayKey]; /* the plan you just saved wins over per-day taps */
  if(!M.whole){ /* this day only: kept apart from the month's plan, so other weeks are untouched */
    S.meta.wk=S.meta.wk||{};S.meta.wk[m.id]=S.meta.wk[m.id]||{};S.meta.wk[m.id][S.week]=S.meta.wk[m.id][S.week]||{};S.meta.wk[m.id][S.week][M.dayKey]=entry;
    persistMeta();S.modal=null;render();toast('Plan updated for this day only');return;
  }
  var custom=(S.meta.custom||[]).filter(function(c){return c.id===m.id;})[0];
  if(custom){if(!custom.orig)custom.orig={};if(!custom.orig[M.dayKey])custom.orig[M.dayKey]=clone(custom.days[M.dayKey]||{title:'',ex:[]});custom.days[M.dayKey]=entry;}else{S.meta.overrides=S.meta.overrides||{};S.meta.overrides[m.id]=S.meta.overrides[m.id]||{};S.meta.overrides[m.id][M.dayKey]=entry;}
  persistMeta();S.modal=null;render();toast('Plan updated');
}
/* Undo every edit to this workout day for the month: back to the plan as it was before the first edit. */
function resetEdit(){
  var M=S.modal,m=monthAt(S.dayIdx);
  var wk=S.meta.wk&&S.meta.wk[m.id]&&S.meta.wk[m.id][S.week];
  if(wk&&wk[M.dayKey]){delete wk[M.dayKey];if(S.meta.ss&&S.meta.ss[m.id])delete S.meta.ss[m.id][M.dayKey];persistMeta();S.modal=null;render();toast('Restored this day to the month\u2019s plan');return;}
  var custom=(S.meta.custom||[]).filter(function(c){return c.id===m.id;})[0];
  if(custom){if(!custom.orig||!custom.orig[M.dayKey]){toast('Nothing to reset');return;}custom.days[M.dayKey]=clone(custom.orig[M.dayKey]);delete custom.orig[M.dayKey];}
  else{if(!S.meta.overrides||!S.meta.overrides[m.id]||!S.meta.overrides[m.id][M.dayKey]){toast('Nothing to reset');return;}delete S.meta.overrides[m.id][M.dayKey];}
  if(S.meta.ss&&S.meta.ss[m.id])delete S.meta.ss[m.id][M.dayKey];
  persistMeta();S.modal=null;render();toast('Restored the original plan');
}
/* Full restore: drop every edit to this workout day in this month (month-wide and this-day edits in all weeks) and go back to the original. */
function resetOriginal(keepThis){
  var M=S.modal,m=monthAt(S.dayIdx),found=false;
  var wk=S.meta.wk&&S.meta.wk[m.id];
  if(wk)Object.keys(wk).forEach(function(w){if(keepThis&&String(w)===String(S.week))return;if(wk[w]&&wk[w][M.dayKey]){delete wk[w][M.dayKey];found=true;}});
  var custom=(S.meta.custom||[]).filter(function(c){return c.id===m.id;})[0];
  if(custom){if(custom.orig&&custom.orig[M.dayKey]){custom.days[M.dayKey]=clone(custom.orig[M.dayKey]);delete custom.orig[M.dayKey];found=true;}}
  else if(S.meta.overrides&&S.meta.overrides[m.id]&&S.meta.overrides[m.id][M.dayKey]){delete S.meta.overrides[m.id][M.dayKey];found=true;}
  if(!found){toast('Nothing to restore');return;}
  if(!keepThis&&S.meta.ss&&S.meta.ss[m.id])delete S.meta.ss[m.id][M.dayKey];
  persistMeta();S.modal=null;render();toast(keepThis?'Restored the original plan for the other weeks':'Restored the original plan for every week');
}
function openNewMonth(){
  var l=latestDated(),start=l?nextMonday(addDays(l.start,l.weeks*7)):nextMonday(todayISO());
  var t=todayISO();if(start<t&&l&&diffDays(t,addDays(l.start,l.weeks*7-1))<=7)start=start;
  S.modal={type:'newmonth',tpl:(l||getMonths()[getMonths().length-1]).id,start:start,weeks:4};render();
}
function createMonth(){
  var M=S.modal,tpl=getMonth(M.tpl),ms=getMonths(),maxN=0;ms.forEach(function(m){maxN=Math.max(maxN,Math.floor(m.n));});
  if(!M.start){toast('Pick a start date');return;}
  var start=nextMonday(M.start);
  var nm=clone(tpl);nm.id='u'+Date.now().toString(36);nm.n=maxN+1;nm.label='Month '+(maxN+1);nm.start=start;nm.end=addDays(start,M.weeks*7-1);nm.weeks=M.weeks;
  if(S.meta.ss&&S.meta.ss[tpl.id]){S.meta.ss[nm.id]=clone(S.meta.ss[tpl.id]);}
  S.meta.custom=(S.meta.custom||[]).concat([nm]);S.tab='today';S.modal=null;
  setPlanWeek(nm.id,0);render();window.scrollTo(0,0);toast(nm.label+' created');
}

var edSeq=0;
function edRowById(id){var r=null;S.modal.ex.forEach(function(e){if(String(e._id)===String(id))r=e;});return r;}
function edMemberHTML(M,e,withSets){
  return '<div class="edcols'+(withSets?'':' nosets')+'" aria-hidden="true"><span></span><span>Exercise</span>'+(withSets?'<span>Sets</span>':'')+'<span>Reps</span></div>'
    +'<div class="edrow'+(withSets?'':' nosets')+'"><label class="edsel" aria-label="Select '+esc(e.n)+'"><input type="checkbox" data-f="ed-sel" data-id="'+e._id+'"'+(M.sel[e._id]?' checked':'')+'><i></i></label>'
    +'<input data-f="ed-n" data-id="'+e._id+'" value="'+esc(e.n)+'" aria-label="Exercise name">'+(withSets?'<input data-f="ed-s" data-id="'+e._id+'" inputmode="numeric" value="'+e.s+'" aria-label="Sets">':'')+'<input data-f="ed-t" data-id="'+e._id+'" value="'+esc(e.t||'')+'" placeholder="12-15" aria-label="Reps for '+esc(e.n)+'"></div>'
    +edTimedHTML(e)
    +'<input class="vin" data-f="ed-v" data-id="'+e._id+'" inputmode="url" placeholder="Video link (optional)" value="'+esc(e.v||'')+'" aria-label="Video link for '+esc(e.n)+'">';
}
function edTimedHTML(e){
  var on=!!e.timed,nm='timed-'+e._id;
  return '<div class="edtimed" role="radiogroup" aria-label="Timed movement: '+esc(e.n)+'"><span class="small muted">Timed</span>'
    +'<label class="radio"><input type="radio" name="'+nm+'" data-f="ed-timed" data-id="'+e._id+'" value="1"'+(on?' checked':'')+'><span>Yes</span></label>'
    +'<label class="radio"><input type="radio" name="'+nm+'" data-f="ed-timed" data-id="'+e._id+'" value="0"'+(on?'':' checked')+'><span>No</span></label>'
    +'<label class="small muted">Timer <select class="sel" data-f="ed-dur" data-id="'+e._id+'"'+(on?'':' disabled')+' aria-label="Timer length for '+esc(e.n)+'">'
    +TIMED_OPTIONS.map(function(o){return '<option value="'+o+'"'+(o===snapTimed(e.d)?' selected':'')+'>'+o+'s</option>';}).join('')+'</select></label></div>';
}
function edRestSel(e,f,label){
  var cur=clampRest(e.r);
  return '<label class="small muted">Rest <select class="sel" data-f="'+f+'" data-id="'+e._id+'" aria-label="'+esc(label)+'">'+REST_OPTIONS.map(function(o){return '<option value="'+o+'"'+(o===cur?' selected':'')+'>'+o+'s</option>';}).join('')+'</select></label>';
}
function edCtl(u,n){
  var grp=u.len>1,lab=grp?'Ungroup the superset (keeps the movements)':'Remove '+n;
  return '<span class="row" style="gap:2px"><button class="btn sm ghost" data-act="ed-up" data-i="'+u.start+'" aria-label="Move up">↑</button><button class="btn sm ghost" data-act="ed-down" data-i="'+u.start+'" aria-label="Move down">↓</button><button class="btn sm ghost danger" data-act="ed-del" data-i="'+u.start+'" aria-label="'+esc(lab)+'" title="'+esc(lab)+'">✕</button></span>';
}
MODALS['edit']=function(M){
  var h='<h2>'+esc(M.title)+'</h2><p class="muted small" style="margin:0 0 6px">Names, sets, reps and rest timer (each movement in a superset can have its own range), order, and a video link for each movement. Changes apply to this day only unless you tick the box above Save; a video link is remembered for every month with the same exercise. Tick movements, then use <b>Superset</b> or <b>Ungroup</b> at the bottom.</p>';
  edUnits(M.ex).forEach(function(u){
    var rows=M.ex.slice(u.start,u.start+u.len);
    if(u.len===1){
      h+='<div class="edcard"><div class="edtag">Movement '+(u.start+1)+'</div>'+edMemberHTML(M,rows[0],true)+'<div class="edctl">'+edRestSel(rows[0],'ed-r','Rest time for '+rows[0].n)+edCtl(u,rows[0].n)+'</div></div>';
    }else{
      h+='<section class="edgroup" aria-label="Superset"><div class="edghead"><b>⛓ Superset of '+u.len+'</b><label class="small muted">Sets for all <input class="mini" data-f="ed-gs" data-id="'+rows[0]._id+'" inputmode="numeric" value="'+rows[0].s+'" aria-label="Sets for the whole superset"></label>'+edRestSel(rows[0],'ed-gr','Rest time for the whole superset')+edCtl(u,'superset')+'</div>'
        +rows.map(function(r,gi){return '<div class="edmember"><span class="sslabel">'+String.fromCharCode(65+gi)+'</span><div class="grow">'+edMemberHTML(M,r,false)+'</div></div>';}).join('')+'</section>';
    }
  });
  var cnt=edSelCount(M.ex,M.sel);
  h+='<div class="edbar"><div class="small muted"><span id="edcount">'+cnt+'</span> selected</div>'
    +'<div class="row" style="gap:8px;margin-top:6px"><button class="btn primary grow" data-act="ed-superset">Superset</button><button class="btn grow" data-act="ed-ungroup">Ungroup</button></div>'
    +'<div class="edmsg'+(M.msg?(M.msg.ok?' ok':' err'):'')+'" role="alert" id="edmsg">'+(M.msg?esc(M.msg.text):'')+'</div></div>';
  var back=edRestorable(M,monthAt(S.dayIdx));
  h+='<div style="margin-top:10px"><button class="btn sm" data-act="ed-add">Add exercise</button></div>';
  if(back.length)h+='<section class="edrestore" aria-label="Removed movements"><div class="small muted" style="margin:10px 0 4px">Removed movements. Tap to put one back.</div>'+back.map(function(e,i){return '<button class="btn sm ghost" style="margin:2px 4px 2px 0" data-act="ed-restore" data-i="'+i+'">\u21a9 '+esc(e.n)+'</button>';}).join('')+'</section>';
  h+='<label class="small" style="display:flex;gap:8px;align-items:center;margin-top:14px"><input type="checkbox" data-f="ed-whole"'+(M.whole?' checked':'')+'> Apply to every week of this month</label><div class="row" style="margin-top:10px"><button class="btn primary grow" data-act="ed-save">Save plan</button><button class="btn" data-act="closemodal">Cancel</button></div><div class="row wrap" style="margin-top:10px;gap:8px"><button class="btn sm ghost danger" data-act="ed-reset">Reset this day to the plan</button><button class="btn sm ghost danger" data-act="ed-orig-rest">Restore original (other weeks)</button><button class="btn sm ghost danger" data-act="ed-orig">Restore original (all weeks)</button></div>';
  return h;
};
MODALS['newmonth']=function(M){
  var h='';
    var ms=getMonths(),lastDated=latestDated();
    h+='<h2>Start a new month</h2><div class="stack"><div><label class="small muted" for="nm-t">Copy exercises from</label><select class="sel" id="nm-t" data-f="nm-t" style="width:100%">'+ms.slice().reverse().map(function(m){return '<option value="'+m.id+'"'+(m.id===M.tpl?' selected':'')+'>'+esc(m.label)+'</option>';}).join('')+'</select></div>'
      +'<div><label class="small muted" for="nm-d">First week starts (Sunday)</label><input class="field" id="nm-d" type="date" data-f="nm-d" value="'+esc(weekSunday(M.start))+'"></div>'
      +'<div><label class="small muted" for="nm-w">Weeks</label><input class="field" id="nm-w" type="text" inputmode="numeric" data-f="nm-w" value="'+M.weeks+'"></div></div>'
      +'<div class="row" style="margin-top:16px"><button class="btn primary grow" data-act="nm-create">Create month</button><button class="btn" data-act="closemodal">Cancel</button></div>';
  return h;
};

ACTIONS['edit']=function(el,v){openEdit(v);};
ACTIONS['ed-add']=function(el,v){S.modal.ex.push({_id:++edSeq,n:'New Exercise',s:3,u:'reps'});S.modal.msg=null;render();};
ACTIONS['ed-del']=function(el,v){var M=S.modal;
  var st0=+el.getAttribute('data-i'),u0=edUnits(M.ex).filter(function(x){return x.start===st0;})[0];
  if(u0&&u0.len>1){ /* a superset: the X ungroups it, the movements stay in the plan */
    for(var k=u0.start;k<u0.start+u0.len;k++)M.ex[k].ss=false;
    M.msg={ok:true,text:'Ungrouped. The movements are still in the plan; remove any you do not want.'};render();return;
  }
  var st=+el.getAttribute('data-i'),u=edUnits(M.ex).filter(function(x){return x.start===st;})[0];if(u)M.removed=(M.removed||[]).concat(M.ex.slice(u.start,u.start+u.len).map(function(e){var c=clone(e);c.ss=false;return c;}));M.ex=edRemoveUnit(M.ex,st);M.msg=null;render();};
ACTIONS['ed-restore']=function(el,v){
  var M=S.modal,list=edRestorable(M,monthAt(S.dayIdx)),e=list[+el.getAttribute('data-i')];if(!e)return;
  var r=edRow(e);r.ss=false;if(M.ex.length)M.ex[M.ex.length-1].ss=false;
  M.ex.push(r);M.removed=(M.removed||[]).filter(function(x){return normKey(String(x.n))!==normKey(String(e.n));});
  M.msg={ok:true,text:'Restored '+e.n+' at the end. Move it with the arrows.'};render();
};
ACTIONS['ed-up']=function(el,v){var M=S.modal;M.ex=edMoveUnit(M.ex,+el.getAttribute('data-i'),-1);render();};
ACTIONS['ed-down']=function(el,v){var M=S.modal;M.ex=edMoveUnit(M.ex,+el.getAttribute('data-i'),1);render();};
function edResult(r){var M=S.modal;if(r.ok){M.ex=r.ex;M.sel={};}M.msg={ok:r.ok,text:r.msg};render();}
ACTIONS['ed-superset']=function(el,v){edResult(edMakeSuperset(S.modal.ex,S.modal.sel));};
ACTIONS['ed-ungroup']=function(el,v){edResult(edUngroup(S.modal.ex,S.modal.sel));};
ACTIONS['ed-save']=function(el,v){saveEdit();};
ACTIONS['ed-orig-rest']=function(el,v){if(confirm('Restore the original plan for this workout day in every other week of this month? This week\u2019s edit stays.'))resetOriginal(true);};
ACTIONS['ed-orig']=function(el,v){if(confirm('Restore the original plan for this workout day in every week of this month? All your edits to this day will be lost.'))resetOriginal();};
ACTIONS['ed-reset']=function(el,v){if(confirm('Undo your edits to this day? A this-day edit goes back to the month\u2019s plan; a month-wide edit goes back to the original.'))resetEdit();};
ACTIONS['newmonth']=function(el,v){openNewMonth();};
ACTIONS['nm-create']=function(el,v){createMonth();};
CHANGES['ed-timed']=function(t){var r=edRowById(t.getAttribute('data-id'));if(!r)return;r.timed=t.value==='1';if(r.timed&&!r.d)r.d=30;render();};
CHANGES['ed-dur']=function(t){var r=edRowById(t.getAttribute('data-id'));if(r)r.d=snapTimed(t.value);};
CHANGES['ed-r']=function(t){var r=edRowById(t.getAttribute('data-id'));if(r)r.r=clampRest(t.value);};
CHANGES['ed-gr']=function(t){
  var M=S.modal,r=edRowById(t.getAttribute('data-id')),i=M.ex.indexOf(r),n=clampRest(t.value);
  edUnits(M.ex).forEach(function(u){if(u.start===i)for(var k=u.start;k<u.start+u.len;k++)M.ex[k].r=n;});
};
INPUTS['ed-n']=function(t){var r=edRowById(t.getAttribute('data-id'));if(r)r.n=t.value;};
INPUTS['ed-v']=function(t){var r=edRowById(t.getAttribute('data-id'));if(r)r.v=t.value;};
INPUTS['ed-t']=function(t){var r=edRowById(t.getAttribute('data-id'));if(r)r.t=t.value;};
INPUTS['ed-s']=function(t){var r=edRowById(t.getAttribute('data-id'));if(r)r.s=Math.max(1,Math.min(12,parseInt(t.value,10)||1));};
/* one Sets box for a whole superset: applies to every movement in it */
INPUTS['ed-gs']=function(t){
  var M=S.modal,r=edRowById(t.getAttribute('data-id')),i=M.ex.indexOf(r),n=Math.max(1,Math.min(12,parseInt(t.value,10)||1));
  edUnits(M.ex).forEach(function(u){if(u.start===i)for(var k=u.start;k<u.start+u.len;k++)M.ex[k].s=n;});
};
INPUTS['nm-d']=function(t){S.modal.start=t.value?nextMonday(t.value):'';};
INPUTS['nm-w']=function(t){S.modal.weeks=Math.max(1,Math.min(6,parseInt(t.value,10)||4));};
CHANGES['ed-sel']=function(t){
  var M=S.modal,id=t.getAttribute('data-id');if(t.checked)M.sel[id]=true;else delete M.sel[id];
  var c=document.getElementById('edcount');if(c)c.textContent=edSelCount(M.ex,M.sel);
};
CHANGES['ed-whole']=function(t){S.modal.whole=t.checked;};
CHANGES['nm-t']=function(t){S.modal.tpl=t.value;};
