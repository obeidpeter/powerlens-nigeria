import {newWeek} from './gudu-week-model.mjs';
export function openDiaryDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('powerlens-gudu-private',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('weeks',{keyPath:'start'});
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(Error('Close the diary in other tabs and try again.'));
  });
}
export function savedWeeks(db) {
  return new Promise((resolve,reject)=>{
    const req=db.transaction('weeks').objectStore('weeks').getAllKeys();
    req.onsuccess=()=>resolve(req.result.sort().reverse());
    req.onerror=()=>reject(req.error);
  });
}
export function loadWeek(db,start) {
  return new Promise((resolve,reject)=>{
    const req=db.transaction('weeks').objectStore('weeks').get(start);
    req.onsuccess=()=>resolve(req.result || newWeek(start));
    req.onerror=()=>reject(req.error);
  });
}
export function updateWeek(db,start,update){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('weeks','readwrite'),store=tx.objectStore('weeks'),req=store.get(start);
    let next,problem;
    req.onsuccess=()=>{
      try {next=update(req.result || newWeek(start)); store.put(next);}
      catch(error){problem=error;tx.abort();}
    };
    tx.oncomplete=()=>resolve(next);
    tx.onabort=()=>reject(problem || tx.error || Error('Device storage unavailable.'));
    tx.onerror=()=>{};
  });
}
