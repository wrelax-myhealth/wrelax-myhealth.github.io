"use strict";
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const content=$("#content"), errorBox=$("#error"), status=$("#saveStatus");
const state={days:new Map(),settings:null,date:localISO(),view:"today",period:"day",range:"all"};
let queue=Promise.resolve(), pending=0, failed=false, chartObserver;
const esc=v=>String(v??"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[s]));
const fmt=n=>n===null||n===undefined?"—":Number(n).toLocaleString("fr-CH",{minimumFractionDigits:1,maximumFractionDigits:1});
const fullDate=d=>new Date(d+"T12:00:00").toLocaleDateString("fr-CH",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
const sorted=()=>[...state.days.values()].sort((a,b)=>a.date.localeCompare(b.date));
const activeDay=()=>state.days.get(state.date)||freshDay(state.date,state.settings);
function notice(msg){errorBox.textContent=msg;errorBox.classList.toggle("hidden",!msg);}
function saveStatus(txt,cls){status.textContent=txt;status.className="status "+(cls||"");}
function enqueue(fn){pending++;saveStatus("Enregistrement…");const task=queue.then(fn);queue=task.then(()=>{pending--;if(!pending&&!failed)saveStatus("✓ Enregistré","ok");},err=>{pending--;failed=true;saveStatus("Erreur de sauvegarde","bad");notice("Données non sauvegardées : "+err.message+". Ne ferme pas cette page. Réessaie ou exporte une copie JSON.");});return task;}
function persist(d){state.days.set(d.date,d);const copy=structuredClone(d);enqueue(()=>DB.putDay(copy)).catch(()=>{});}
function update(change){const d=activeDay();change(d);d.closed=false;persist(d);refreshScore();}
function persistSettings(){const copy=structuredClone(state.settings);enqueue(()=>DB.putSettings(copy)).catch(()=>{});}
function setHeading(title,subtitle){$("#heading").textContent=title;$("#subHeading").textContent=subtitle;}
function nav(view){if(chartObserver){chartObserver.disconnect();chartObserver=null;}state.view=view;$$(".nav").forEach(b=>{b.classList.toggle("active",b.dataset.view===view);b.setAttribute("aria-current",b.dataset.view===view?"page":"false");});if(view==="today")renderDay();else if(view==="progress")renderProgress();else if(view==="history")renderHistory();else renderSettings();}
const fmtPoints=n=>n.toLocaleString("fr-CH",{maximumFractionDigits:3});
function scoreBreakdown(d,s){
  const labels={sleep:"Sommeil",food:"Alimentation",sport:"Sport"};
  return Object.entries(s.groups).map(([key,g])=>{
    const text=g.total===0?(key==="sport"?"Repos":"Hors barème"):key==="sleep"&&!s.sleepKnown?"— / "+fmtPoints(g.total):fmtPoints(g.earned)+" / "+fmtPoints(g.total);
    const percent=g.total?Math.max(0,Math.min(100,g.earned/g.total*100)):0;
    return '<div class="score-group"><span>'+labels[key]+'</span><div class="meter group-meter" aria-hidden="true"><span style="width:'+percent+'%"></span></div><span class="group-points">'+text+'</span></div>';
  }).join("")+(s.total!==10?'<p class="score-scale">Total : '+fmtPoints(s.earned)+' / '+fmtPoints(s.total)+' pts · ramené sur 10</p>':"");
}
function sectionProgress(d,key){
  const tasks={morning:["abs","belt","breakfast","supplements","medAM"],midday:["lunch","chair","calves","core","pushups","weights","bands","bike"],evening:["dinner","medPM"]}[key];
  if(!tasks)return null;
  if(d.closed)return {label:"Clôturé",style:"complete"};
  const planned=tasks.filter(k=>applicable(d,k));
  let completed=planned.filter(k=>d.checks[k]===true).length;
  let total=planned.length;
  let started=completed>0;
  if(key==="morning"){
    total+=2;
    completed+=Number(validSleepMinutes(d.sleepMinutes))+Number(Number.isFinite(d.weight));
    started=completed>0;
  }
  if(key==="evening"){
    // Le zéro par défaut ne prouve pas qu'une consommation a été confirmée.
    total+=2;
    completed+=Number(Number.isInteger(d.wine))+Number(Number.isInteger(d.chocolate));
    started=started||d.wine>0||d.chocolate>0;
  }
  if(completed===total)return {label:"Terminé",style:"complete"};
  return started?{label:"En cours",style:"started"}:{label:"À faire",style:"todo"};
}
function sectionBadge(d,key){
  const p=sectionProgress(d,key);
  return p?'<span id="status-'+key+'" class="section-status '+p.style+'">'+p.label+'</span>':"";
}
function check(d,key,label,rest=false){
  const checked=d.checks[key]===true, unplanned=SPORT_KEYS.includes(key)&&!applicable(d,key);
  return '<label class="check compact-check '+(checked?"done":"")+(unplanned?' unplanned':'')+'"'+(unplanned?' title="Non prévu : saisissable, sans points"':'')+'><input type="checkbox" data-check="'+key+'" '+(checked?"checked":"")+'><span>'+esc(label)+'</span>'+(rest?'<span class="rest">Repos</span>':"")+'</label>';
}
function meal(d,key,label){
  return '<div class="meal compact-meal"><div class="meal-head">'+check(d,key,label)+
    '<button type="button" class="menu-refresh" data-menu="'+key+'" aria-label="Changer le menu : '+esc(label)+'" title="Changer le menu">↻</button></div>'+
    '<p>'+esc(d.menus[key])+'</p></div>';
}
function counter(d,key,label,desc){
  return '<div class="task compact-counter"><div class="counter-line"><label class="field-label" for="'+key+'">'+esc(label)+'</label><div class="count">'+
    '<button type="button" class="btn secondary" data-count="'+key+'" data-delta="-1" aria-label="Diminuer '+esc(label)+'">−</button>'+
    '<input id="'+key+'" data-number="'+key+'" type="number" min="0" max="99" step="1" inputmode="numeric" value="'+esc(d[key]??"")+'" placeholder="—">'+
    '<button type="button" class="btn secondary" data-count="'+key+'" data-delta="1" aria-label="Augmenter '+esc(label)+'">+</button>'+
    '<button type="button" class="btn subtle compact" data-zero="'+key+'" aria-label="Remettre à zéro : '+esc(label)+'">0</button></div></div>'+
    '<p class="small-line">'+esc(desc)+'</p></div>';
}
function numberField(d,key,label,min,max,step){return '<div class="field"><label class="field-label" for="'+key+'">'+esc(label)+'</label><input id="'+key+'" data-number="'+key+'" type="number" min="'+min+'" max="'+max+'" step="'+step+'" inputmode="decimal" value="'+esc(d[key]??"")+'" placeholder="—"></div>';}
function closeMessage(d){
  if(d.closed)return "Journée clôturée. Toute modification rend la note provisoire.";
  const result=scoreDetails(d);
  if(!result.sleepKnown)return "Renseigne la durée du sommeil pour pouvoir clôturer.";
  if(!result.countsKnown)return "Renseigne le vin et le chocolat, même à zéro.";
  return "Confirme tes saisies en fin de journée.";
}
function renderDay(){
  const d=activeDay(),today=localISO(),score=scoreDetails(d),version=scoreVersion(d);
  setHeading(state.date===today?"Ma journée":"Journée passée",fullDate(d.date));
  const strengthRest=d.adapted||!d.plan.strength;
  const bikeRest=d.adapted||!d.plan.bike;
  const sleepKnown=validSleepMinutes(d.sleepMinutes);
  const hours=sleepKnown?Math.floor(d.sleepMinutes/60):"";
  const minutes=sleepKnown?String(d.sleepMinutes%60).padStart(2,"0"):"";
  const section=(key,icon,title,html)=>'<section class="card section '+key+'"><div class="section-head"><span class="section-token" aria-hidden="true">'+icon+'</span><h2>'+title+'</h2>'+sectionBadge(d,key)+'</div>'+html+'</section>';
  content.innerHTML=`
    <div class="daily-overview">
      <div class="card day-summary">
        <div class="summary-pair">
          <div class="summary-block"><div class="summary-label">Note de la journée</div><div class="score"><span id="dailyScore">${fmt(score.score)}</span><span> /10</span></div><small id="scoreState">${d.closed?"Journée clôturée":"Note provisoire"}</small></div>
          <div class="summary-block summary-weight"><div class="summary-label">Poids au lever</div><div class="stat-value"><span id="weightSummary">${fmt(d.weight)}</span> <small>kg</small></div></div>
        </div>
        <div id="scoreBreakdown" class="score-breakdown">${scoreBreakdown(d,score)}</div>
        <div class="date-row"><button class="btn secondary" data-date-step="-1" aria-label="Jour précédent">‹</button><input type="date" id="dayDate" value="${d.date}" max="${today}" aria-label="Date de la journée"><button class="btn secondary" data-date-step="1" aria-label="Jour suivant" ${d.date>=today?"disabled":""}>›</button></div>
      </div>
      ${version<4?'<div class="notice legacy-note">Ancien barème conservé. Les nouveaux champs peuvent être renseignés sans changer son calcul.'+(!d.closed&&d.date===today?' <button type="button" class="btn secondary compact" id="upgradeScore">Appliquer le nouveau barème à ce jour</button>':"")+'</div>':""}
    </div>
    <div class="day-columns compact-day">
      ${section("morning","☀","Matin",`
        <div class="task inline-field sleep-line">
          <span class="field-label">Sommeil</span>
          <div class="sleep-inputs">
            <input id="sleepHours" data-sleep="hours" type="number" inputmode="numeric" min="0" max="24" step="1" value="${hours}" placeholder="—" aria-label="Heures de sommeil"><span>h</span>
            <input id="sleepMins" data-sleep="minutes" type="number" inputmode="numeric" min="0" max="59" step="1" value="${minutes}" placeholder="—" aria-label="Minutes de sommeil"><span>min</span>
          </div>
        </div>
        <div class="task tight-checks">${check(d,"abs","Abdominaux dans le lit",d.adapted)}${check(d,"belt","Ceinture abdominale · 20 min",d.adapted)}</div>
        <div class="task inline-field"><label class="field-label" for="weight">Poids au lever</label><div class="entry"><input type="number" id="weight" data-number="weight" min="20" max="350" step="0.1" inputmode="decimal" placeholder="—" value="${esc(d.weight??"")}"><span>kg</span></div></div>
        ${meal(d,"breakfast","Petit-déjeuner respecté")}
        <div class="task tight-checks">${check(d,"supplements","Créatine / protéines")}${check(d,"medAM","Médicaments du matin")}</div>
        <details class="exercise-details"><summary>Informations du matin</summary><p>Abdominaux : respiration douce et activation du transverse, selon tolérance. Ceinture abdominale : stimulation électrique, durée de ta routine 20 min. Respecte les consignes de ton appareil et adapte ou reporte la séance si nécessaire. Compléments selon tes besoins et les conseils de ton professionnel de santé. Médicaments selon ton ordonnance.</p></details>
      `)}
      ${section("midday","◷","Midi et après-midi",`
        ${meal(d,"lunch","Déjeuner respecté")}
        <div class="task strength-block"><div class="strength-head"><h3>Renforcement</h3>${strengthRest?'<span class="rest">'+(d.adapted?'Repos adapté':'Repos (hors gainage)')+'</span>':""}</div>
          <div class="exercise-grid">
            ${check(d,"chair","Levers de chaise")}
            ${check(d,"calves","Pointes et mollets")}
            ${check(d,"core","Gainage")}
            ${check(d,"pushups","Pompes")}
            ${check(d,"weights","Haltères")}
            ${check(d,"bands","Élastiques")}
          </div>
        </div>
        <div class="task bike-line">
          ${check(d,"bike","Vélo d’appartement")}
          <span class="bike-target ${bikeRest?"bike-rest":""}">${bikeRest?"Repos":d.plan.minutes+" min"}</span>
          <p class="small-line bike-caption">Semaine ${d.plan.week} · ${bikeRest?"récupération":esc(d.plan.intensity)} · Cardiostrong BX70i</p>
        </div>
        <button class="btn secondary compact" data-adapt="true">${d.adapted?"Rétablir le programme du jour":"Adapter le jour : repos si nécessaire"}</button>
        ${d.adapted?'<p class="notice">Activités sportives du jour hors notation. Priorité à la récupération.</p>':""}
        <details class="exercise-details"><summary>Informations sur les exercices</summary><p>Levers de chaise, pointes et mollets, pompes adaptées, haltères et élastiques : selon les exercices validés par ton physiothérapeute. Gainage doux contre un mur, si confortable. Vélo : effort confortable, sans forcer ; la durée est un repère, pas une obligation.</p></details>
      `)}
      ${section("evening","☾","Soir",`
        ${meal(d,"dinner","Dîner respecté")}
        ${counter(d,"wine","Vin (verres)","Saisis le nombre réel, y compris zéro.")}
        ${counter(d,"chocolate","Chocolat (portions)","Une portion de référence : "+d.chocGrams+" g.")}
        <div class="task">${check(d,"medPM","Médicaments du soir")}</div>
      `)}
      ${section("optional","＋","Indicateurs facultatifs",`
        <p class="small-line">Sans incidence sur la note.</p>
        <div class="form-grid">${numberField(d,"waist","Tour de taille (cm)",30,300,.1)}${numberField(d,"bloating","Ballonnements /10",0,10,1)}${numberField(d,"pain","Douleur /10",0,10,1)}</div>
        <p class="notice">Ce journal accompagne tes habitudes ; il ne remplace pas un avis médical.</p>
      `)}
    </div>
    <div class="card section daily-close">
      <h2>Bilan du jour</h2><p class="muted" id="closeInfo">${closeMessage(d)}</p>
      <button type="button" id="closeDay" class="btn full" ${d.closed||!score.ready?"disabled":""}>${d.closed?"✓ Journée clôturée":"Clôturer la journée"}</button>
      <p class="small-line">Une alternative équilibrée aux menus compte aussi. Les exercices grisés restent saisissables, sans points. La clôture confirme les données, même si tout n’a pas été effectué.</p>
    </div>`;
  bindDay();
  prepareMobileSections();
}

function prepareMobileSections() {
  const sections = [
    "morning",
    "midday",
    "evening",
    "optional"
  ];

  if (!state.mobileSections) {
    state.mobileSections = {
      morning: true,
      midday: false,
      evening: false,
      optional: false
    };
  }

  sections.forEach(key => {
    const section = document.querySelector("." + key);

    if (!section) return;

    const header = section.querySelector(".section-head");
    const button = document.createElement("button");

    button.type = "button";
    button.className = "mobile-toggle";

    function refresh() {
      const open = state.mobileSections[key];

      section.classList.toggle("mobile-collapsed", !open);

      button.textContent = open ? "▴" : "▾";

      button.setAttribute(
        "aria-expanded",
        String(open)
      );

      button.setAttribute(
        "aria-label",
        open ? "Replier la section" : "Déplier la section"
      );
    }

    button.addEventListener("click", () => {
      state.mobileSections[key] = !state.mobileSections[key];
      refresh();
    });

    header.appendChild(button);

    refresh();
  });
}
function refreshScore(){
  if(state.view!=="today")return;
  const d=activeDay(),s=scoreDetails(d);
  $("#dailyScore").textContent=fmt(s.score);
  $("#scoreBreakdown").innerHTML=scoreBreakdown(d,s);
  for(const key of ["morning","midday","evening"]){
    const badge=$("#status-"+key),p=sectionProgress(d,key);
    if(badge){badge.className="section-status "+p.style;badge.textContent=p.label;}
  }
  $("#scoreState").textContent=d.closed?"Journée clôturée":"Note provisoire";
  $("#weightSummary").textContent=fmt(d.weight);
  $("#closeDay").disabled=d.closed||!s.ready;
  $("#closeDay").textContent=d.closed?"✓ Journée clôturée":"Clôturer la journée";
  $("#closeInfo").textContent=closeMessage(d);
}
function dateChange(d){if(!validDate(d)||d>localISO())return;state.date=d;renderDay();}
function bindDay(){
  $("#dayDate").onchange=e=>dateChange(e.target.value);
  $$("[data-date-step]").forEach(b=>b.onclick=()=>dateChange(addDays(state.date,Number(b.dataset.dateStep))));
  $$("[data-check]").forEach(input=>input.onchange=()=>{const key=input.dataset.check;update(d=>{d.checks[key]=input.checked;});input.closest("label").classList.toggle("done",input.checked);});
  $$("[data-sleep]").forEach(input=>input.oninput=()=>{
    const h=$("#sleepHours"),m=$("#sleepMins");
    m.setCustomValidity("");
    if(!h.validity.valid||!m.validity.valid)return;
    const val=h.value===""&&m.value===""?null:(h.value===""?0:h.valueAsNumber)*60+(m.value===""?0:m.valueAsNumber);
    if(val!==null&&!validSleepMinutes(val)){m.setCustomValidity("Durée maximale : 24 heures.");m.reportValidity();return;}
    update(d=>{d.sleepMinutes=val;});
  });
  const upgrade=$("#upgradeScore");
  if(upgrade)upgrade.onclick=()=>{
    if(!confirm("Utiliser le nouveau barème pour cette journée non clôturée ? Les saisies existantes sont conservées."))return;
    update(d=>{if(scoreVersion(d)===1)d.sleepTarget=state.settings.sleepTarget??DEFAULT_SLEEP_TARGET;d.scoreVersion=4;});
    renderDay();
  };
  $$("[data-number]").forEach(input=>input.oninput=()=>{const key=input.dataset.number,val=input.value===""?null:input.valueAsNumber;if(input.value!==""&&(!input.validity.valid||!Number.isFinite(val)))return;update(d=>{d[key]=val;});});
  $$("[data-menu]").forEach(b=>b.onclick=()=>{update(d=>{const k=b.dataset.menu;d.menus[k]=nextMenu(d.menus[k],k,d.date);d.checks[k]=false;});renderDay();});
  $$("[data-count]").forEach(b=>b.onclick=()=>{const key=b.dataset.count,delta=Number(b.dataset.delta);update(d=>{d[key]=Math.max(0,Math.min(99,(d[key]??0)+delta));});$("#"+key).value=activeDay()[key];});
  $$("[data-zero]").forEach(b=>b.onclick=()=>{const key=b.dataset.zero;update(d=>{d[key]=0;});$("#"+key).value="0";});
  $("[data-adapt]").onclick=()=>{update(d=>{d.adapted=!d.adapted;});renderDay();};
  $("#closeDay").onclick=()=>{const d=activeDay();if(!scoreDetails(d).ready)return;d.closed=true;persist(d);refreshScore();};
}
function progressionStats(days,today=localISO()){
  const history=days.filter(d=>d.date<=today).slice().sort((a,b)=>a.date.localeCompare(b.date));
  const recent=history.filter(d=>d.date>=addDays(today,-6));
  const weights=recent.filter(d=>Number.isFinite(d.weight)).map(d=>d.weight);
  const sleep=recent.filter(d=>validSleepMinutes(d.sleepMinutes)).map(d=>d.sleepMinutes);
  const waist=history.filter(d=>Number.isFinite(d.waist));
  const confirmedWine=history.filter(d=>d.closed&&Number.isInteger(d.wine)&&d.wine>=0);
  const mean=items=>items.length?items.reduce((a,b)=>a+b,0)/items.length:null;
  return {
    weightMean:mean(weights),weightCount:weights.length,
    sleepMean:sleep.length?Math.round(mean(sleep)):null,sleepCount:sleep.length,
    bikeCount:history.filter(d=>d.checks.bike===true).length,
    noWine:confirmedWine.length?confirmedWine.filter(d=>d.wine===0).length:null,wineCount:confirmedWine.length,
    waistLast:waist.at(-1)?.waist??null,waistCount:waist.length,
    waistDelta:waist.length>1?waist.at(-1).waist-waist[0].waist:null
  };
}
function progressIndicators(all){
  const a=progressionStats(all);
  const cell=(label,value,unit,caption,wide=false)=>'<div class="metric '+(wide?"metric-wide":"")+'"><div class="metric-label">'+esc(label)+'</div><div class="metric-value">'+esc(value)+(unit?' <small>'+esc(unit)+'</small>':"")+'</div><p class="small-line">'+esc(caption)+'</p></div>';
  const sleepText=a.sleepMean===null?"—":formatDuration(a.sleepMean);
  return '<section class="card section progress-indicators"><h2>Repères de suivi</h2><p class="small-line">7 derniers jours calendaires</p><div class="metrics-grid">'+
    cell("Poids moyen",fmt(a.weightMean),a.weightMean===null?"":"kg",a.weightCount+"/7 mesures")+
    cell("Sommeil moyen",sleepText,"",a.sleepCount+"/7 nuits renseignées")+
    '</div><p class="small-line metric-period">Tout l’historique</p><div class="metrics-grid">'+
    cell("Séances de vélo",a.bikeCount,"","Séances cochées")+
    cell("Jours sans vin",a.noWine??"—","",a.wineCount?"Sur "+a.wineCount+" jours clôturés":"Aucun jour clôturé")+
    cell("Dernier tour de taille",fmt(a.waistLast),a.waistLast===null?"":"cm",a.waistDelta!==null?"Depuis la première mesure : "+(a.waistDelta>0?"+":"")+fmt(a.waistDelta)+" cm":a.waistCount?"1 mesure · évolution après 2 mesures":"Aucune mesure enregistrée",true)+
    '</div></section>';
}
function renderProgress(){
  if(chartObserver){chartObserver.disconnect();chartObserver=null;}setHeading("Ma progression","Poids et habitudes au fil du temps");
  const all=sorted(),first=all.find(d=>Number.isFinite(d.weight)),last=[...all].reverse().find(d=>Number.isFinite(d.weight)),sc=all.map(scoreForHistory).filter(x=>x!==null);
  const filtered=state.range==="all"?all:all.filter(d=>d.date>=addDays(localISO(),-Number(state.range)+1));
  const data=aggregate(filtered,state.period);const avg=sc.length?sc.reduce((x,y)=>x+y,0)/sc.length:null;
  content.innerHTML='<div class="overview"><div class="card"><div class="summary-label muted">Dernier poids enregistré</div><div class="stat-value">'+fmt(last?.weight)+' <small>kg</small></div><small>'+(first&&last?"Depuis la première mesure : "+(last.weight-first.weight>0?"+":"")+fmt(last.weight-first.weight)+" kg":"Aucune mesure")+'</small></div><div class="card"><div class="summary-label muted">Note moyenne (tout l’historique)</div><div class="stat-value">'+fmt(avg)+' <small>/10</small></div><small>'+sc.length+' journée(s) clôturée(s)</small></div></div><section class="card section"><h2>Évolution du poids et de la note</h2><div class="chart-controls">'+[["day","Jour"],["week","Semaine"],["month","Mois"]].map(([v,l])=>'<button type="button" class="chip '+(state.period===v?"active":"")+'" data-period="'+v+'">'+l+'</button>').join("")+'<select id="range" aria-label="Période affichée">'+[["all","Tout"],["30","30 derniers jours"],["90","90 derniers jours"],["365","12 derniers mois"]].map(([v,l])=>'<option value="'+v+'" '+(state.range===v?"selected":"")+'>'+l+'</option>').join("")+'</select></div><div class="chart-wrap"><canvas id="chart" role="img" aria-label="Graphique du poids en kilogrammes et de la note de zéro à dix. Les valeurs exactes figurent dans le tableau ci-dessous."></canvas></div><div class="legend"><span>Poids (kg), axe gauche</span><span>Note /10, axe droit</span></div><p class="small-line">Moyennes des jours réellement renseignés. La note n’est comptée qu’après clôture. Les données manquantes ne valent jamais zéro.</p></section>'+progressIndicators(all)+'<section class="card"><h2>Données du graphique</h2><div class="table-wrap"><table><thead><tr><th>Période</th><th>Poids (kg)</th><th>Note /10</th><th>Jours avec note</th></tr></thead><tbody>'+data.filter(d=>d.weights||d.scores).slice().reverse().map(d=>'<tr><td>'+esc(periodLabel(d.key,state.period))+'</td><td>'+fmt(d.weight)+'</td><td>'+fmt(d.score)+'</td><td>'+d.scores+'</td></tr>').join("")+'</tbody></table></div>'+(!data.length?'<p class="empty">Enregistre une mesure ou clôture une journée pour commencer.</p>':"")+'</section>';
  $$("[data-period]").forEach(b=>b.onclick=()=>{state.period=b.dataset.period;renderProgress();});$("#range").onchange=e=>{state.range=e.target.value;renderProgress();};
  const canvas=$("#chart");const draw=()=>drawChart(canvas,data,state.period);draw();chartObserver=new ResizeObserver(draw);chartObserver.observe(canvas.parentElement);
}
function historyScore(day) {
  const score = scoreForHistory(day);

  if (score === null) {
    return '<span class="score-provisional" title="Note provisoire">'+Math.round(scoreDetails(day).score*10)+'%*</span>';
  }

  const percent = Math.round(score * 10);

  const color = percent >= 80
    ? "score-good"
    : percent >= 60
      ? "score-medium"
      : "score-low";

  return '<span class="' + color + '">' +
    percent + '%</span>';
}

function renderHistory(){
  setHeading("Historique","Consulte et corrige tes journées");const days=sorted().reverse();
  content.innerHTML='<section class="card"><div class="actions" style="justify-content:space-between;margin-bottom:10px"><h2 style="margin:0">Journées enregistrées</h2><button class="btn secondary compact" id="historicNew">Aller à une date</button></div><div class="table-wrap"><table><thead><tr><th>Date</th><th>Poids</th><th>Note</th><th></th></tr></thead><tbody>'+days.map(d=>'<tr class="history-row"><td>'+esc(d.date.split("-").reverse().join("."))+'</td><td>'+fmt(d.weight)+' kg</td><td>'+historyScore(d)+'</td><td><button class="btn secondary compact" data-open="'+d.date+'">Modifier</button></td></tr>').join("")+'</tbody></table></div>'+(days.some(d=>scoreForHistory(d)===null)?'<p class="small-line history-foot">* Note provisoire, non incluse dans les moyennes.</p>':"")+(!days.length?'<p class="empty">Aucune journée enregistrée.</p>':"")+'</section>';
  $$("[data-open]").forEach(b=>b.onclick=()=>{state.date=b.dataset.open;nav("today");});$("#historicNew").onclick=()=>{nav("today");$("#dayDate").focus();};
}
function dl(name,body,type){const link=document.createElement("a");link.href=URL.createObjectURL(new Blob([body],{type}));link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);}
function exportJSON(){dl("MyHealth-"+localISO()+".json",JSON.stringify({format:"MyHealth",version:4,settings:state.settings,days:sorted()},null,2),"application/json");}
function exportCSV(){const sep=";",quote=v=>'"'+String(v??"").replaceAll('"','""')+'"', rows=[["Date","Poids kg","Note /10","Clôturée","Abdominaux","Petit-déjeuner","Médicaments matin","Déjeuner","Gainage","Haltères","Élastiques","Vélo","Objectif vélo min","Dîner","Verres de vin","Portions chocolat","Portion g","Médicaments soir","Tour de taille cm","Ballonnements /10","Douleur /10","Repos adapté","Menu matin","Menu midi","Menu soir","Barème","Sommeil (min)","Objectif sommeil (min)","Créatine / protéines","Levers de chaise","Pompes","Ceinture abdominale","Pointes et mollets"]];
  for(const d of sorted()){const ck=k=>d.checks[k]===true?"Oui":"Non", newCheck=(k,since=2)=>scoreVersion(d)<since&&d.checks[k]===undefined?"":ck(k);rows.push([d.date,d.weight,scoreForHistory(d),d.closed?"Oui":"Non",ck("abs"),ck("breakfast"),ck("medAM"),ck("lunch"),ck("core"),ck("weights"),ck("bands"),ck("bike"),d.plan.bike?d.plan.minutes:0,ck("dinner"),d.wine,d.chocolate,d.chocGrams,ck("medPM"),d.waist,d.bloating,d.pain,d.adapted?"Oui":"Non",d.menus.breakfast,d.menus.lunch,d.menus.dinner,scoreVersion(d),d.sleepMinutes??null,scoreVersion(d)>=2?(d.sleepTarget??DEFAULT_SLEEP_TARGET):null,newCheck("supplements"),newCheck("chair"),newCheck("pushups"),newCheck("belt",3),newCheck("calves",3)]);}
  dl("MyHealth-"+localISO()+".csv","\uFEFF"+rows.map(r=>r.map(quote).join(sep)).join("\r\n"),"text/csv;charset=utf-8");
}
function validCount(v,min,max,stepInt=false){return v===null||(typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max&&(!stepInt||Number.isInteger(v)));}
function validateSettings(s){
  if(!s||!validDate(s.start)||s.start>localISO()||!Number.isInteger(s.delay)||s.delay<0||s.delay>3650||!Number.isInteger(s.chocGrams)||s.chocGrams<1||s.chocGrams>250)throw Error("Paramètres invalides");
  for(const k of ["bikeDays","strengthDays"])if(!Array.isArray(s[k])||s[k].some(n=>!Number.isInteger(n)||n<0||n>6)||new Set(s[k]).size!==s[k].length)throw Error("Jours d’entraînement invalides");
  if(s.holdStart!==null&&s.holdStart!==undefined&&(!validDate(s.holdStart)||s.holdStart>localISO()||!Number.isInteger(s.holdDays)||s.holdDays<0||s.holdDays>3650))throw Error("Pause invalide");
  const target=s.sleepTarget??DEFAULT_SLEEP_TARGET;
  if(!Number.isInteger(target)||target<360||target>540||target%30!==0)throw Error("Objectif de sommeil invalide");
  return {sleepTarget:target,start:s.start,delay:s.delay,holdStart:s.holdStart??null,holdDays:s.holdDays??0,bikeDays:s.bikeDays.slice(),strengthDays:s.strengthDays.slice(),chocGrams:s.chocGrams};
}
function validateBackup(b){
  if(!b||b.format!=="MyHealth"||![1,2,3,4].includes(b.version)||!Array.isArray(b.days)||b.days.length>50000)throw Error("Format de sauvegarde non reconnu");
  const settings=validateSettings(b.settings), dates=new Set();
  const days=b.days.map(d=>{
    if(!d||!validDate(d.date)||d.date>localISO()||dates.has(d.date))throw Error("Date invalide ou doublon");dates.add(d.date);
    if(!d.checks||typeof d.checks!=="object"||Array.isArray(d.checks)||CHECKS.some(k=>d.checks[k]!==undefined&&typeof d.checks[k]!=="boolean"))throw Error("Cases invalides");
    for(const [k,min,max,integer] of [["weight",20,350,false],["waist",30,300,false],["bloating",0,10,true],["pain",0,10,true],["wine",0,99,true],["chocolate",0,99,true]])if(!validCount(d[k],min,max,integer))throw Error("Valeur invalide : "+k);
    if(!d.menus||Object.keys(MENUS).some(k=>typeof d.menus[k]!=="string"||d.menus[k].length>500))throw Error("Menus invalides");
    const p=d.plan;if(!p||!Number.isInteger(p.week)||p.week<1||p.week>5000||![15,20,25,30,35,40].includes(p.minutes)||typeof p.intensity!=="string"||p.intensity.length>60||typeof p.bike!=="boolean"||typeof p.strength!=="boolean")throw Error("Programme invalide");
    if(!Number.isInteger(d.chocGrams)||d.chocGrams<1||d.chocGrams>250||typeof d.closed!=="boolean"||(d.closed&&(d.wine===null||d.chocolate===null)))throw Error("État de journée invalide");
    if(d.scoreVersion!==undefined&&![1,2,3,4].includes(d.scoreVersion))throw Error("Version de barème invalide");
    const version=scoreVersion(d),sleep=d.sleepMinutes??null,target=d.sleepTarget??DEFAULT_SLEEP_TARGET;
    if(sleep!==null&&!validSleepMinutes(sleep))throw Error("Durée du sommeil invalide");
    if(!Number.isInteger(target)||target<360||target>540||target%30!==0)throw Error("Objectif de sommeil invalide");
    if(version>=2&&d.closed&&sleep===null)throw Error("Sommeil manquant pour une journée clôturée");
    return {date:d.date,scoreVersion:version,sleepMinutes:sleep,sleepTarget:target,checks:Object.fromEntries(CHECKS.filter(k=>d.checks[k]!==undefined).map(k=>[k,d.checks[k]===true])),weight:d.weight,waist:d.waist,bloating:d.bloating,pain:d.pain,wine:d.wine,chocolate:d.chocolate,menus:Object.fromEntries(Object.keys(MENUS).map(k=>[k,d.menus[k]])),plan:{week:p.week,minutes:p.minutes,intensity:p.intensity,bike:p.bike,strength:p.strength},chocGrams:d.chocGrams,closed:d.closed,adapted:d.adapted===true};
  });
  return {days,settings};
}
function renderSettings(){
  const s=state.settings;setHeading("Paramètres","Ton programme et tes données locales");
  const dayNames=[[1,"L","Lundi"],[2,"M","Mardi"],[3,"M","Mercredi"],[4,"J","Jeudi"],[5,"V","Vendredi"],[6,"S","Samedi"],[0,"D","Dimanche"]];
  const choice=(key)=>dayNames.map(([n,l,name])=>'<label class="check" title="'+name+'" style="min-height:34px"><input type="checkbox" aria-label="'+name+'" data-schedule="'+key+'" value="'+n+'" '+(s[key].includes(n)?"checked":"")+'>'+l+'</label>').join("");
  const panels=state.settingsPanels??(state.settingsPanels={program:true,preferences:false,points:false,backup:false,privacy:false});
  const panel=(key,title)=>'<details class="card settings-panel" data-settings-panel="'+key+'"'+(panels[key]?" open":"")+'><summary>'+title+'<span class="settings-chevron" aria-hidden="true"></span></summary><div class="settings-body">';
  const endPanel='</div></details>';
  content.innerHTML='<div class="setting-grid settings-accordion">'+panel("program","Programme sportif")+'<div class="field"><label for="startDate" class="field-label">Date de début</label><input type="date" id="startDate" max="'+localISO()+'" value="'+s.start+'"></div><div class="field"><div class="field-label">Jours de vélo</div><div class="actions">'+choice("bikeDays")+'</div></div><div class="field"><div class="field-label">Jours de renforcement (chaise, mollets, pompes, haltères, élastiques)</div><div class="actions">'+choice("strengthDays")+'</div></div><div class="notice">Semaine actuelle : '+getPlan(localISO(),s).week+' · '+getPlan(localISO(),s).minutes+' min. La progression est un repère : ne monte de niveau que si tu récupères bien.</div><button id="delay" class="btn secondary">Prolonger le niveau de 2 semaines</button><p class="small-line" style="margin-top:7px">Décalage cumulé : '+effectiveDelay(s,localISO())+' jours. Les jours déjà enregistrés restent inchangés.</p>'+endPanel+panel("preferences","Préférences")+' <div class="field"><label class="field-label" for="sleepTarget">Objectif de sommeil</label><select id="sleepTarget">'+[360,390,420,450,480,510,540].map(v=>'<option value="'+v+'" '+(v===(s.sleepTarget??DEFAULT_SLEEP_TARGET)?"selected":"")+'>'+formatDuration(v)+'</option>').join("")+'</select><p class="small-line">Les nouveaux jours utilisent cet objectif. Les anciens gardent le leur.</p></div><div class="field"><label class="field-label" for="chocGrams">Portion de chocolat (g)</label><input id="chocGrams" type="number" min="1" max="250" step="1" value="'+s.chocGrams+'"></div><p class="small-line">Les menus sont des idées, pas des prescriptions. Ajuste les quantités à tes besoins et à ta faim. Les médicaments restent ceux prescrits par ton médecin.</p>'+endPanel+panel("points","Barème de notation")+' <div class="table-wrap score-table"><table><tbody><tr><td>Sommeil</td><td>2</td></tr><tr><td>Chaque repas</td><td>1</td></tr><tr><td>Abdos / mollets / gainage / pompes</td><td>0,25 chacun</td></tr><tr><td>Ceinture abdominale (20 min)</td><td>0,25</td></tr><tr><td>Chaise / haltères / élastiques</td><td>0,5 chacun</td></tr><tr><td>Vélo</td><td>1,25</td></tr><tr><td>Vin : 0 / 1 / 2+</td><td>0,75 / 0,375 / 0</td></tr><tr><td>Chocolat : 0 / 1 / 2+</td><td>0,25 / 0,25 / 0</td></tr></tbody></table></div><p class="small-line">Sommeil 20 %, alimentation 40 %, sport 40 % les jours de programme complet. Poids, compléments et médicaments : suivis sans points. La note mesure le suivi de la routine, pas l’efficacité d’un exercice. Note ramenée sur 10 selon les activités prévues. Les anciennes journées conservent leur barème. La note n’est pas un indicateur médical.</p>'+endPanel+panel("backup","Sauvegarde et restauration")+' <p class="muted">'+state.days.size+' journée(s) conservée(s) dans ce navigateur.</p><div class="settings-actions"><button class="btn" id="saveJSON">Exporter une sauvegarde JSON</button><button class="btn secondary" id="saveCSV">Exporter pour Excel (CSV)</button><button class="btn secondary" id="importJSON">Restaurer une sauvegarde JSON</button><input type="file" id="backupFile" accept=".json,application/json" hidden><button class="btn secondary" id="persistent">Demander la conservation durable</button></div><p class="notice">Sauvegarde régulièrement. Effacer les données du navigateur ou changer d’appareil efface ou sépare ton historique. Les fichiers exportés contiennent des données personnelles.</p>'+endPanel+panel("privacy","Installation et confidentialité")+' <p>Aucune connexion, aucun compte et aucun transfert de tes données. Les fichiers de l’application sont mis en cache pour fonctionner hors ligne après un premier chargement réussi.</p><p class="small-line">Sur smartphone, ouvre la version HTTPS dans ton navigateur puis utilise « Ajouter à l’écran d’accueil » ou « Installer l’application ». Sur PC, utilise l’option d’installation de ton navigateur si disponible.</p>'+endPanel+'</div><p class="footer-note settings-version">Version 1.3.0 · Usage personnel</p>';
  $$("[data-settings-panel]").forEach(el=>el.addEventListener("toggle",()=>{panels[el.dataset.settingsPanel]=el.open;}));
  $("#startDate").onchange=e=>{if(validDate(e.target.value)&&e.target.value<=localISO()){state.settings.start=e.target.value;state.settings.delay=0;state.settings.holdStart=null;state.settings.holdDays=0;persistSettings();renderSettings();}};
  $$("[data-schedule]").forEach(input=>input.onchange=()=>{const k=input.dataset.schedule;state.settings[k]=$$('[data-schedule="'+k+'"]').filter(x=>x.checked).map(x=>Number(x.value));persistSettings();});
  $("#delay").onclick=()=>{const cfg=state.settings,today=localISO();const elapsed=cfg.holdStart?Math.max(0,daysBetween(cfg.holdStart,today)):0;const remaining=Math.max(0,(cfg.holdDays||0)-elapsed);const accumulated=effectiveDelay(cfg,today);if(accumulated+remaining+14>3650)return;cfg.delay=accumulated;cfg.holdStart=today;cfg.holdDays=remaining+14;persistSettings();renderSettings();};
  $("#sleepTarget").onchange=e=>{state.settings.sleepTarget=Number(e.target.value);persistSettings();};
  $("#chocGrams").onchange=e=>{if(!e.target.validity.valid||!Number.isInteger(e.target.valueAsNumber))return;state.settings.chocGrams=e.target.valueAsNumber;persistSettings();};
  $("#saveJSON").onclick=exportJSON;$("#saveCSV").onclick=exportCSV;
  $("#importJSON").onclick=()=>$("#backupFile").click();
  $("#backupFile").onchange=async e=>{const file=e.target.files[0];if(!file)return;try{
    if(file.size>25*1024*1024)throw Error("Fichier trop volumineux.");
    const b=validateBackup(JSON.parse(await file.text()));
    if(!confirm("Restaurer "+b.days.length+" journée(s) ? Cette action remplace les données actuellement enregistrées. Exporte une sauvegarde avant de continuer."))return;
    await queue;await enqueue(()=>DB.restore(b.days,b.settings));state.settings=b.settings;state.days=new Map(b.days.map(d=>[d.date,d]));failed=false;notice("");saveStatus("✓ Données restaurées","ok");renderSettings();
  }catch(err){notice("Restauration impossible : "+err.message);}};
  $("#persistent").onclick=async()=>{try{if(!navigator.storage?.persist)throw Error("Fonction indisponible dans ce navigateur.");const kept=await navigator.storage.persist();notice(kept?"Le navigateur a accordé la conservation durable. Continue à faire des sauvegardes.":"Le navigateur n’a pas accordé la conservation durable. Fais des sauvegardes régulières.");}catch(err){notice(err.message);}};
}
$$(".nav").forEach(b=>b.onclick=()=>{if(b.dataset.view==="today")state.date=localISO();nav(b.dataset.view);});
(async()=>{try{
  await DB.open();const [days,settings]=await Promise.all([DB.days(),DB.settings()]);state.days=new Map(days.map(d=>[d.date,d]));state.settings=settings?{...settings,sleepTarget:settings.sleepTarget??DEFAULT_SLEEP_TARGET}:defaults();if(!settings)await DB.putSettings(state.settings);saveStatus("✓ Base locale prête","ok");nav("today");
  if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost"||location.hostname==="127.0.0.1"))navigator.serviceWorker.register("./sw.js").catch(()=>notice("Le cache hors ligne n’a pas pu être activé. La base locale reste disponible."));
}catch(err){saveStatus("Base inaccessible","bad");notice("Impossible d’ouvrir IndexedDB : "+err.message+". Vérifie que le stockage du navigateur est autorisé.");content.innerHTML="<p>Impossible d’utiliser MyHealth sans base de données locale.</p>";$$(".nav").forEach(b=>b.disabled=true);}})();
