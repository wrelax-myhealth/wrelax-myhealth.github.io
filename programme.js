"use strict";

// Le barème de chaque journée reste associé à sa version.
const POINTS_V1={abs:.5,breakfast:1,lunch:1,core:.5,weights:.5,bands:.5,bike:2,dinner:1,wine:2,chocolate:1};
const POINTS_V2={sleep:2,abs:.25,breakfast:1,lunch:1,chair:.5,core:.5,pushups:.25,weights:.5,bands:.5,bike:1.5,dinner:1,wine:.75,chocolate:.25};
const POINTS_V3={sleep:2,abs:.25,breakfast:1,lunch:1,chair:.5,calves:.25,core:.5,pushups:.25,weights:.5,bands:.5,bike:1.25,dinner:1,wine:.75,chocolate:.25};
const POINTS_V4={...POINTS_V3,belt:.25,core:.25};
const CHECKS=["abs","belt","breakfast","supplements","medAM","lunch","chair","calves","core","pushups","weights","bands","bike","dinner","medPM"];
const STRENGTH_KEYS=["chair","calves","pushups","weights","bands"];
const SPORT_KEYS=["abs","belt","core","bike",...STRENGTH_KEYS];
const DEFAULT_SLEEP_TARGET=420;
const defaults=()=>({start:localISO(),delay:0,holdStart:null,holdDays:0,bikeDays:[1,2,4,5,6],strengthDays:[1,4,6],chocGrams:20,sleepTarget:DEFAULT_SLEEP_TARGET});
function localISO(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
function daysBetween(a,b){return Math.round((Date.parse(b+"T00:00:00Z")-Date.parse(a+"T00:00:00Z"))/86400000);}
function addDays(date,n){const d=new Date(date+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function weekday(date){return new Date(date+"T12:00:00Z").getUTCDay();}
function effectiveDelay(s,date){return s.delay+(s.holdStart?Math.min(s.holdDays,Math.max(0,daysBetween(s.holdStart,date))):0);}
function getPlan(date,s){const elapsed=daysBetween(s.start,date);const week=Math.max(1,Math.floor((elapsed-effectiveDelay(s,date))/7)+1);const level=Math.min(5,Math.floor((week-1)/2));return {week,minutes:[15,20,25,30,35,40][level],intensity:["Très faible","Faible","Faible","Faible à modérée","Modérée","Modérée"][level],bike:elapsed>=0&&s.bikeDays.includes(weekday(date)),strength:elapsed>=0&&s.strengthDays.includes(weekday(date))};}
function freshDay(date,s){return {date,scoreVersion:4,sleepMinutes:null,sleepTarget:s.sleepTarget??DEFAULT_SLEEP_TARGET,checks:{},weight:null,waist:null,bloating:null,pain:null,wine:0,chocolate:0,menus:initialMenus(date),plan:getPlan(date,s),chocGrams:s.chocGrams,closed:false};}
function scoreVersion(day){return day.scoreVersion===4?4:day.scoreVersion===3?3:day.scoreVersion===2?2:1;}
function validSleepMinutes(v){return Number.isInteger(v)&&v>=0&&v<=1440;}
function formatDuration(minutes){if(!validSleepMinutes(minutes))return "—";return Math.floor(minutes/60)+" h "+String(minutes%60).padStart(2,"0");}
function applicable(day,key){if(day.adapted&&SPORT_KEYS.includes(key))return false;if(key==="bike")return day.plan.bike;if(STRENGTH_KEYS.includes(key))return day.plan.strength;return true;}
function scoreDetails(day){
  const version=scoreVersion(day),points=version===4?POINTS_V4:version===3?POINTS_V3:version===2?POINTS_V2:POINTS_V1;
  const groups={sleep:{earned:0,total:0},food:{earned:0,total:0},sport:{earned:0,total:0}};
  let total=0,earned=0;
  for(const [key,max] of Object.entries(points)){
    if(!applicable(day,key))continue;
    const group=groups[key==="sleep"?"sleep":SPORT_KEYS.includes(key)?"sport":"food"];
    total+=max;group.total+=max;
    let value=0;
    if(key==="sleep"){
      if(validSleepMinutes(day.sleepMinutes))value=max*Math.min(1,day.sleepMinutes/(day.sleepTarget??DEFAULT_SLEEP_TARGET));
    }else if(key==="wine"){
      if(day.wine===0)value=max;
      else if(day.wine===1)value=max/2;
    }else if(key==="chocolate"){
      if(day.chocolate===0)value=max;
      else if(day.chocolate===1)value=version>=2?max:max/2;
    }else if(day.checks[key])value=max;
    earned+=value;group.earned+=value;
  }
  const countsKnown=day.wine!==null&&day.wine!==undefined&&day.chocolate!==null&&day.chocolate!==undefined;
  const sleepKnown=version===1||validSleepMinutes(day.sleepMinutes);
  return {score:Math.round(earned/total*100)/10,total,earned,groups,countsKnown,sleepKnown,ready:countsKnown&&sleepKnown};
}
function scoreForHistory(day){const s=scoreDetails(day);return day.closed&&s.ready?s.score:null;}
function validDate(d){return typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T00:00:00Z"))&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d;}
