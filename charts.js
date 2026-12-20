"use strict";
function aggregate(days,period){
  const groups=new Map();
  for(const d of days){
    const key=period==="month"?d.date.slice(0,7):period==="week"?addDays(d.date,-((weekday(d.date)+6)%7)):d.date;
    if(!groups.has(key))groups.set(key,{key,w:[],s:[]});
    const g=groups.get(key);
    if(Number.isFinite(d.weight))g.w.push(d.weight);
    const score=scoreForHistory(d);if(score!==null)g.s.push(score);
  }
  const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
  const known=[...groups.values()].sort((a,b)=>a.key.localeCompare(b.key)).filter(g=>g.w.length||g.s.length);
  if(!known.length)return [];
  const result=[];let key=known[0].key;const last=known.at(-1).key;
  while(key<=last){const g=groups.get(key)||{key,w:[],s:[]};result.push({key,weight:mean(g.w),score:mean(g.s),weights:g.w.length,scores:g.s.length});if(period==="month"){const d=new Date(key+"-01T12:00:00Z");d.setUTCMonth(d.getUTCMonth()+1);key=d.toISOString().slice(0,7);}else key=addDays(key,period==="week"?7:1);}
  return result;
}
function periodLabel(key,period){
  if(period==="month")return new Date(key+"-15T12:00:00").toLocaleDateString("fr-CH",{month:"short",year:"2-digit"});
  const s=new Date(key+"T12:00:00").toLocaleDateString("fr-CH",{day:"2-digit",month:"2-digit"});
  return period==="week"?"Sem. "+s:s;
}
function drawChart(canvas,data,period){
  const rect=canvas.getBoundingClientRect(), w=Math.max(1,rect.width), h=Math.max(1,rect.height), scale=window.devicePixelRatio||1;
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);const c=canvas.getContext("2d");c.scale(scale,scale);
  const left=46,right=w-40,top=18,bottom=h-39;const blue="#c62828",green="#39836c",gray="#61746e";
  if(!data.length){c.fillStyle=gray;c.font="14px system-ui";c.textAlign="center";c.fillText("Aucune donnée à afficher",w/2,h/2);return;}
  const weights=data.map(d=>d.weight).filter(v=>v!==null);
  let lo=weights.length?Math.floor(Math.min(...weights)-.5):0,hi=weights.length?Math.ceil(Math.max(...weights)+.5):4;
  if(hi-lo<2){hi+=1;lo-=1;}
  const x=i=>data.length===1?(left+right)/2:left+(right-left)*i/(data.length-1);
  const yw=v=>bottom-(v-lo)/(hi-lo)*(bottom-top),ys=v=>bottom-v/10*(bottom-top);
  c.font="11px system-ui";
  for(let i=0;i<=5;i++){const y=bottom-(bottom-top)*i/5;c.strokeStyle="#dce5de";c.lineWidth=1;c.beginPath();c.moveTo(left,y);c.lineTo(right,y);c.stroke();c.textAlign="right";c.fillStyle=blue;if(weights.length)c.fillText((lo+(hi-lo)*i/5).toFixed(1),left-7,y+4);c.textAlign="left";c.fillStyle=green;c.fillText(String(i*2),right+7,y+4);}
  c.fillStyle=blue;c.textAlign="left";c.fillText("kg",2,10);c.fillStyle=green;c.textAlign="right";c.fillText("/10",w-3,10);
  function plot(key,y,color){c.strokeStyle=color;c.fillStyle=color;c.lineWidth=2.5;c.lineJoin="round";c.beginPath();let last=false;data.forEach((p,i)=>{if(p[key]===null){last=false;return;}if(last)c.lineTo(x(i),y(p[key]));else c.moveTo(x(i),y(p[key]));last=true;});c.stroke();for(let i=0;i<data.length;i++){if(data[i][key]===null)continue;c.beginPath();c.arc(x(i),y(data[i][key]),data.length>40?2:3.4,0,2*Math.PI);c.fill();}}
  plot("weight",yw,blue);plot("score",ys,green);
  const labels=Math.max(2,Math.floor((right-left)/70)),stride=Math.max(1,Math.ceil((data.length-1)/(labels-1)));c.textAlign="center";c.fillStyle=gray;
  data.forEach((d,i)=>{if(i%stride===0||i===data.length-1){if(i!==data.length-1&&data.length-1-i<stride/2)return;c.fillText(periodLabel(d.key,period),x(i),bottom+20);}});
}
