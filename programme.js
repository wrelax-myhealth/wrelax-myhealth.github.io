"use strict";
const POINTS={abs:.5,breakfast:1,lunch:1,core:.5,weights:.5,bands:.5,bike:2,dinner:1,wine:2,chocolate:1};
const CHECKS=["abs","breakfast","medAM","lunch","core","weights","bands","bike","dinner","medPM"];
const defaults=()=>({start:localISO(),delay:0,holdStart:null,holdDays:0,bikeDays:[1,2,4,5,6],strengthDays:[1,4,6],chocGrams:20});
function localISO(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
function daysBetween(a,b){return Math.round((Date.parse(b+"T00:00:00Z")-Date.parse(a+"T00:00:00Z"))/86400000);}
function addDays(date,n){const d=new Date(date+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function weekday(date){return new Date(date+"T12:00:00Z").getUTCDay();}
function effectiveDelay(s,date){return s.delay+(s.holdStart?Math.min(s.holdDays,Math.max(0,daysBetween(s.holdStart,date))):0);}
function getPlan(date,s){const elapsed=daysBetween(s.start,date);const week=Math.max(1,Math.floor((elapsed-effectiveDelay(s,date))/7)+1);const level=Math.min(5,Math.floor((week-1)/2));return {week,minutes:[15,20,25,30,35,40][level],intensity:["Très faible","Faible","Faible","Faible à modérée","Modérée","Modérée"][level],bike:elapsed>=0&&s.bikeDays.includes(weekday(date)),strength:elapsed>=0&&s.strengthDays.includes(weekday(date))};}
function freshDay(date,s){return {date,checks:{},weight:null,waist:null,bloating:null,pain:null,wine:0,chocolate:0,menus:initialMenus(date),plan:getPlan(date,s),chocGrams:s.chocGrams,closed:false};}
function applicable(day,key){if(day.adapted&&["abs","core","weights","bands","bike"].includes(key))return false;if(key==="bike")return day.plan.bike;if(key==="weights"||key==="bands")return day.plan.strength;return true;}
function scoreDetails(day){
  let total=0,earned=0;
  for(const [key,max] of Object.entries(POINTS)){
    if(!applicable(day,key))continue;
    total+=max;
    if(key==="wine"){if(day.wine===0)earned+=2;else if(day.wine===1)earned+=1;}
    else if(key==="chocolate"){if(day.chocolate===0)earned+=1;else if(day.chocolate===1)earned+=.5;}
    else if(day.checks[key])earned+=max;
  }
  return {score:Math.round(earned/total*100)/10,total,earned,countsKnown:day.wine!==null&&day.chocolate!==null};
}
function scoreForHistory(day){return day.closed&&scoreDetails(day).countsKnown?scoreDetails(day).score:null;}
function validDate(d){return typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T00:00:00Z"))&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d;}
