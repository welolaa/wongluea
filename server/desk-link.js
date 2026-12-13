"use strict";
// Optional one-to-one control link. No lobby, player account, or stored game.
// The tablet owns the monitor and checks all card actions and revisions.
const {WebSocketServer}=require("ws");
const {randomBytes,randomInt}=require("node:crypto");
const operations=new Set(["startDesk","countRiver","board","judge","duel","withdraw","reopen","cancelRiver","note","eraseNote","spotClock","gag","silence","recordWin","recordShow"]);
const secret=()=>randomBytes(24).toString("hex");
function deskLinks(){
  const wss=new WebSocketServer({noServer:true,maxPayload:12288});
  const waiting=new Map(),resume=new Map();
  const send=(ws,msg)=>{if(ws?.readyState===1)ws.send(JSON.stringify(msg))};
  const error=(ws,reason)=>{send(ws,{t:"error",reason});ws.close()};
  function end(pair,reason){
    if(pair.closed)return;
    pair.closed=true;
    clearTimeout(pair.timer);
    waiting.delete(pair.code);
    for(const role of ["tablet","phone"]){
      resume.delete(pair[role+"Key"]);
      const ws=pair[role];
      if(ws?.readyState===1)error(ws,reason);
    }
  }
  function online(pair){
    for(const role of ["tablet","phone"]){
      const ws=pair[role],key=pair[role+"Key"];
      if(!key)continue;
      send(ws,{t:pair.tablet&&pair.phone?"linked":"away",key});
    }
    if(pair.tablet&&pair.phone)clearTimeout(pair.timer);
  }
  function attach(ws,pair,role){
    const old=pair[role];
    pair[role]=ws;ws.pair=pair;ws.role=role;
    if(old&&old!==ws)old.close();
  }
  wss.on("connection",ws=>{
    let budget=30,at=Date.now();
    const idle=setTimeout(()=>{if(!ws.pair)ws.close()},12000);
    ws.on("message",(raw,binary)=>{
      if(ws.readyState!==1||binary)return;
      const now=Date.now();
      budget=Math.min(30,budget+(now-at)/100);at=now;
      if(--budget<0)return ws.close();
      let d;try{d=JSON.parse(raw)}catch{return}
      if(!d||typeof d!=="object")return;
      const pair=ws.pair;
      if(!pair){
        if(d.t==="open"){
          if(waiting.size>=1000)return error(ws,"busy");
          let code;
          do{code=String(randomInt(100000,1000000))}while(waiting.has(code));
          const p={code,tablet:null,phone:null,expires:now+120000};
          p.timer=setTimeout(()=>end(p,"expired"),120000);
          waiting.set(code,p);attach(ws,p,"tablet");
          return send(ws,{t:"code",code});
        }
        if(d.t==="join"){
          const p=waiting.get(d.code);
          if(!p||p.expires<=now||p.phone)return error(ws,"invalid");
          attach(ws,p,"phone");
          p.check=String(randomInt(1000,10000));
          for(const link of [ws,p.tablet])send(link,{t:"confirm",check:p.check});
          return;
        }
        if(d.t==="resume"){
          const saved=resume.get(d.key);
          if(!saved)return error(ws,"expired");
          attach(ws,saved.pair,saved.role);online(saved.pair);return;
        }
        return error(ws,"invalid");
      }
      if(pair.closed||ws!==pair[ws.role])return;
      if(d.t==="leave")return end(pair,"ended");
      if(!pair.tabletKey){
        if(ws!==pair.tablet||!pair.phone||d.t!=="accept"||d.check!==pair.check||now>=pair.expires)return;
        waiting.delete(pair.code);pair.code=null;
        for(const role of ["tablet","phone"]){
          const key=pair[role+"Key"]=secret();
          resume.set(key,{pair,role});
        }
        return online(pair);
      }
      if(ws===pair.tablet&&d.t==="state")send(pair.phone,{t:"state",view:d.view,error:d.error===true});
      if(ws===pair.phone&&d.t==="card"&&operations.has(d.op)&&Number.isSafeInteger(d.rev))
        send(pair.tablet,{t:"card",rev:d.rev,op:d.op,cards:d.cards,entries:d.entries,
          id:d.id,a:d.a,to:d.to,index:d.index,pot:d.pot,bluff:d.bluff});
    });
    ws.on("close",()=>{
      clearTimeout(idle);
      const p=ws.pair;
      if(!p||p.closed||p[ws.role]!==ws)return;
      p[ws.role]=null;
      if(!p.tabletKey)return end(p,"ended");
      clearTimeout(p.timer);
      p.timer=setTimeout(()=>end(p,"expired"),90000).unref();
      online(p);
    });
  });
  return {wss,count:()=>waiting.size+resume.size/2};
}
module.exports={deskLinks};
