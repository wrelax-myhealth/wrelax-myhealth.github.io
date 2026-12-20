"use strict";
const DB = (() => {
  let database;
  function open(){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open("MyHealth",1);
      req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains("days"))d.createObjectStore("days",{keyPath:"date"});if(!d.objectStoreNames.contains("settings"))d.createObjectStore("settings");};
      req.onsuccess=()=>{database=req.result;database.onversionchange=()=>database.close();resolve();};
      req.onerror=()=>reject(req.error);req.onblocked=()=>reject(new Error("Ferme les autres onglets MyHealth."));
    });
  }
  function read(store,key){
    return new Promise((resolve,reject)=>{const tx=database.transaction(store,"readonly");const req=key===undefined?tx.objectStore(store).getAll():tx.objectStore(store).get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  }
  function write(stores,fn){
    return new Promise((resolve,reject)=>{const tx=database.transaction(stores,"readwrite");tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error||new Error("Écriture annulée"));tx.onerror=()=>reject(tx.error);try{fn(tx);}catch(err){tx.abort();reject(err);}});
  }
  return {open,days:()=>read("days"),settings:()=>read("settings","config"),putDay:d=>write("days",t=>t.objectStore("days").put(d)),putSettings:s=>write("settings",t=>t.objectStore("settings").put(s,"config")),removeDay:d=>write("days",t=>t.objectStore("days").delete(d)),restore:(days,settings)=>write(["days","settings"],t=>{const o=t.objectStore("days");o.clear();days.forEach(d=>o.put(d));t.objectStore("settings").put(settings,"config");})};
})();
