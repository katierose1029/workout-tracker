/* Month page: calendar grid of the selected month with completion stats. */
'use strict';
PAGES.month={label:'Month',view:viewMonth};

/* What is planned and logged on a calendar date: the workout, which program month it comes from, and its status. */
function dateInfo(date){
  var hit=monthForDate(date),mon=weekMonday(date),d=wdIndex(date),mp=(S.meta.dayMap||{})[mon];
  var li=(mp&&mp.length===7&&typeof mp[d]==='number')?mp[d]:(d<4?d:-1);
  var ov=(S.meta.dayMonth||{})[date],m=hit?hit.m:null;
  if(ov&&getMonths().some(function(x){return x.id===ov;}))m=getMonth(ov);
  var info={date:date,d:d,li:li,m:m,st:'none',sets:0,vol:0};
  if(!m)return info;
  var w=hit?hit.week:0,s=getSess(m.id,li>=0?sessKey(w,li):'w'+w+'-r'+d,false);
  if(s){
    if(li>=0){var ss=sessionStats(s);info.sets=ss.sets;info.vol=ss.vol;info.st=s.done?'done':(ss.sets>0?'part':'none');}
    else info.st=restDone(s)?'restdone':'none';
  }
  return info;
}
function calMonthStats(ym){
  var out={sess:0,planned:0,sets:0,vol:0},last=new Date(+ym.slice(0,4),+ym.slice(5,7),0).getDate();
  for(var i=1;i<=last;i++){
    var inf=dateInfo(ym+'-'+pad(i));
    if(!inf.m)continue;
    if(inf.li>=0){out.planned++;if(inf.st==='done')out.sess++;out.sets+=inf.sets;out.vol+=inf.vol;}
  }
  return out;
}
function shiftYM(ym,n){var d=new Date(+ym.slice(0,4),+ym.slice(5,7)-1+n,1);return d.getFullYear()+'-'+pad(d.getMonth()+1);}

function viewMonth(){
  var ym=S.calMonth||(S.calMonth=todayISO().slice(0,7)),m=getMonth(S.monthId),st=calMonthStats(ym),h='',t=todayISO();
  var first=ym+'-01',label=parseISO(first).toLocaleDateString('en-US',{month:'long',year:'numeric'});
  var last=new Date(+ym.slice(0,4),+ym.slice(5,7),0).getDate(),lead=parseISO(first).getDay();
  h+='<header class="top"><div><h1>'+esc(label)+'</h1></div>'
    +'<div class="row" style="gap:6px"><button class="btn sm ghost nav" data-act="calmonth" data-v="-1" aria-label="Previous month">\u2039</button>'
    +'<button class="btn sm ghost nav" data-act="calmonth" data-v="1" aria-label="Next month">\u203a</button></div></header>';
  h+='<div class="stats"><div class="stat"><b>'+st.sess+'</b><span>Workouts done</span></div></div>';
  h+='<table class="mgrid" aria-label="'+esc(label)+'"><thead><tr>'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(function(x){return '<th>'+x+'</th>';}).join('')+'</tr></thead><tbody>';
  var cells=[],i;
  for(i=0;i<lead;i++)cells.push(null);
  for(i=1;i<=last;i++)cells.push(ym+'-'+pad(i));
  while(cells.length%7)cells.push(null);
  for(i=0;i<cells.length;i+=7){
    h+='<tr>';
    for(var j=0;j<7;j++){
      var date=cells[i+j];
      if(!date){h+='<td></td>';continue;}
      var inf=dateInfo(date),done=inf.st==='done'||inf.st==='restdone';
      var tag=!inf.m?'':(inf.li>=0?DAYS[inf.li].short:'Rest');
      var ovr=(S.meta.dayMonth||{})[date]&&inf.m&&inf.m.id!==(monthForDate(date)||{m:{}}).m.id;
      h+='<td><button class="cell'+(date===t?' today':'')+'" style="--pc:'+(inf.li>=0?DAYS[inf.li].col:'var(--c-rest)')+'" data-st="'+inf.st+'" data-act="opendate" data-v="'+date+'" aria-label="'+esc(fmtLong(date))+(tag?', '+tag:'')+(done?', done':'')+'">'
        +'<span class="dn">'+(+date.slice(8))+'</span><span class="lb">'+(done?'\u2713':esc(tag))+'</span>'+(ovr?'<span class="ov">M'+inf.m.n+'</span>':'')+'</button></td>';
    }
    h+='</tr>';
  }
  h+='</tbody></table><div class="legend">'+DAYS.map(function(x){return '<span><i style="background:'+x.col+'"></i>'+x.short+'</span>';}).join('')+'<span><i style="background:var(--c-rest)"></i>Rest</span></div>';
  // plan preview
  h+=weekCard();
  h+='<h2 style="font-size:20px;margin:18px 0 8px">Workout Plan</h2>';
  h+='<div class="card" style="margin-bottom:8px"><label class="small muted" for="pickcur">The month I am in</label>'
    +'<select id="pickcur" class="sel" style="width:100%;margin-top:6px" data-act="selmonth" aria-label="Program month">'+monthOptions(m.id)+'</select></div>';
  h+=monthPicker();
  DAYS.forEach(function(def,i){
    var day=dayPlan(m,S.week,def.k);
    h+='<details class="card" style="margin-top:8px"'+(S.open['pl'+def.k]?' open':'')+' data-det="pl'+def.k+'"><summary><span><b>'+WD[i]+'</b> \u00b7 '+esc(def.name)+'</span></summary><div class="inner">';
    if(day&&day.ex.length){h+='<ul class="plist">'+day.ex.map(function(e){return '<li><span>'+esc(e.n)+'</span><span class="muted">'+e.s+'\u00d7'+(repsText(e)?esc(repsText(e).replace(' reps','')):(isTimed(e)?'reps':(e.u||'reps')))+(isTimed(e)?' \u23f1'+timedDur(e)+'s':'')+'</span></li>';}).join('')+'</ul>';}
    else h+='<p class="muted small">Not in this month\u2019s plan.</p>';
    h+='<div style="margin-top:8px"><button class="btn sm" data-act="edit" data-v="'+def.k+'">Edit exercises</button></div></div></details>';
  });
  if(m.extras&&m.extras.length){
    m.extras.forEach(function(x){h+='<details class="card" style="margin-top:8px"><summary><span>'+esc(x.title)+'</span></summary><div class="inner"><ul class="plist">'+x.ex.map(function(e){return '<li><span>'+esc(e.n)+'</span><span class="muted">'+e.s+' sets</span></li>';}).join('')+'</ul></div></details>';});
  }
  h+='<div style="margin-top:16px"><button class="btn" data-act="newmonth">Start a new month</button></div>';
  return h;
}

ACTIONS['opendate']=function(el,v){
  S.calWeek=weekMonday(v);S.dayIdx=S.mobDay=wdIndex(v);syncPlanToCal();S.tab='today';render();window.scrollTo(0,0);
};
ACTIONS['calmonth']=function(el,v){S.calMonth=shiftYM(S.calMonth||todayISO().slice(0,7),+v);render();};

function monthPicker(){
  var def=getMonth(S.monthId),date=dayDate(S.calWeek,S.dayIdx),ov=(S.meta.dayMonth||{})[date],cur=monthAt(S.dayIdx).id;
  var opts=getMonths().map(function(x){return '<option value="'+x.id+'"'+(x.id===cur?' selected':'')+'>'+esc(x.label)+(x.id===def.id?' (this week\u2019s default)':'')+'</option>';}).join('');
  return '<section class="card" style="margin-bottom:12px"><label class="small muted" for="pickmonth">Program month for '+esc(WD[S.dayIdx])+' '+esc(fmtD(date))+'</label>'
    +'<select id="pickmonth" class="sel" style="width:100%;margin-top:6px;font-size:14px;padding-left:8px;padding-right:4px" data-f="pickmonth" aria-label="Program month for this day">'+opts+'</select>'
    +'<div class="muted small" style="margin-top:6px">'+(ov&&ov!==def.id?'Using '+esc(getMonth(ov).label)+' for this day only.':'Pick another month to use its workout for this day only.')+'</div></section>';
}

/* Pick the date and week type shown on the Today tab. */
function weekCard(){
  var mon=S.calWeek,mob=isMob(mon),d=mob?S.mobDay:S.dayIdx;
  return '<section class="card" style="margin-top:16px"><b style="font-size:18px">'+esc(weekRangeLabel(mon))+'</b>'
    +'<div class="row between wrap" style="margin-top:10px"><label class="small muted">Jump to a date <input type="date" class="mini" style="width:150px" data-f="jumpdate" value="'+esc(dayDate(mon,d))+'"></label></div>'
    +'<div class="seg" role="group" aria-label="Week type"><button class="chip" data-act="setmob" data-v="0" aria-pressed="'+(!mob)+'">Training week</button><button class="chip" data-act="setmob" data-v="1" aria-pressed="'+mob+'">Mobility week</button></div></section>';
}
/* "Week of December 6 \u2013 12", or "December 28 \u2013 January 3" when the week crosses a month. */
function weekRangeLabel(mon){
  var a=parseISO(weekSunday(mon)),z=parseISO(addDays(weekSunday(mon),6)),mo=function(d){return d.toLocaleDateString('en-US',{month:'long'});};
  return 'Week of '+mo(a)+' '+a.getDate()+' \u2013 '+(a.getMonth()===z.getMonth()?'':mo(z)+' ')+z.getDate();
}
