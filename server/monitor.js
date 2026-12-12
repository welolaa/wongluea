"use strict";
// Physical table only. No deck, hole cards, bets or virtual chip accounting.
const {PK_LEVELS}=require("../data.js");
const integer=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
function clean(s){
  return typeof s==="string"?s.normalize("NFC").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,"").trim().replace(/\s+/g," "):"";
}
function uniqueMembers(ids,allowed){
  return Array.isArray(ids)&&ids.length<=allowed.length&&new Set(ids).size===ids.length&&ids.every(i=>allowed.includes(i));
}
class Monitor{
  constructor(room,changed){
    this.room=room;this.changed=changed;this.monitor=true;this.active=false;
    this.rev=0;this.remote=null;this.saved=null;
  }
  start(d){
    if(!Array.isArray(d.names)||d.names.length<2||d.names.length>10)return false;
    const names=d.names.map(clean);
    if(names.some(n=>!n||n.length>20)||new Set(names.map(n=>n.toLowerCase())).size!==names.length)return false;
    if(!integer(d.sb,1,1000000)||!integer(d.bb,d.sb,2000000)||!integer(d.minutes,0,120)||
      !integer(d.dealer,0,names.length-1)||!integer(d.hand,1,99999))return false;
    this.since=Date.now();this.carried=0;this.paused=false;
    const all=names.map((_,i)=>i);
    this.p={monitor:true,names,all,seat:all,next:all,h:d.hand,dealer:d.dealer,
      sbBase:d.sb,bbBase:d.bb,minutes:d.minutes,level:0,levelStart:0,force:false,
      handStart:0,shot:null,wins:all.map(()=>0),history:[],count:0,action:"begin"};
    this.active=true;return true;
  }
  elapsed(now){return this.carried+(this.paused?0:Math.max(0,now-this.since));}
  pause(now){
    this.carried=this.elapsed(now);this.paused=true;
  }
  resume(now){this.paused=false;this.since=now;}
  blinds(time){
    const p=this.p,level=p.level,top=level===PK_LEVELS.length-1;
    const factor=PK_LEVELS[level],next=PK_LEVELS[top?level:level+1];
    const left=top||!p.minutes?null:Math.max(0,p.minutes*60000-(time-p.levelStart));
    return {sb:p.sbBase*factor,bb:p.bbBase*factor,nextSB:p.sbBase*next,nextBB:p.bbBase*next,
      left,top,due:!top&&(p.force||left===0)};
  }
  positions(){
    const {seat,dealer}=this.p,n=seat.length,at=offset=>seat[(seat.indexOf(dealer)+offset)%n];
    return {sbSeat:at(n===2?0:1),bbSeat:at(n===2?1:2),first:at(n===2?0:3),post:at(1)};
  }
  finish(d,now){
    const p=this.p,ids=d.winners;
    if(!uniqueMembers(ids,p.seat)||!["show","fold","skip"].includes(d.reason))return false;
    if(d.reason==="skip"?(ids.length||d.pot!=null):!ids.length)return false;
    if(d.reason==="fold"&&ids.length!==1)return false;
    if(d.rank!=null&&(d.reason!=="show"||!integer(d.rank,0,9)))return false;
    if(d.pot!=null&&!integer(d.pot,1,999999999))return false;
    const time=this.elapsed(now),b=this.blinds(time);
    // Keep exactly one undo point, including the expired level and any evicted entry.
    this.saved={...p,history:p.history.slice(),wins:p.wins.slice(),shot:null};
    const row={h:p.h,dealer:p.dealer,...this.positions(),sb:b.sb,bb:b.bb,winners:ids,
      reason:d.reason,rank:d.rank??null,pot:d.pot??null,seconds:Math.floor((time-p.handStart)/1000)};
    p.history.unshift(row);if(p.history.length>100)p.history.pop();
    for(const i of ids)p.wins[i]++;
    p.count++;p.h++;p.handStart=time;p.shot=null;
    if(b.due){p.level++;p.levelStart=time;}
    p.force=false;p.seat=p.next;
    p.dealer=p.seat.find(i=>i>p.dealer)??p.seat[0];
    return true;
  }
  command(member,d){
    const p=this.p,owner=member===this.room.owner,now=Date.now();
    if(!this.active||d.cmd!=="desk"||d.rev!==this.rev||(!owner&&member.id!==this.remote))return false;
    switch(d.op){
      case "remote":
        if(!owner||d.id!==null&&(d.id===member.id||!this.room.members.get(d.id)?.ws))return false;
        this.remote=d.id;break;
      case "pause":if(this.paused)return false;this.pause(now);break;
      case "resume":if(!this.paused)return false;this.resume(now);break;
      case "level":if(p.level===PK_LEVELS.length-1)return false;p.force=!p.force;break;
      case "shot":
        if(![0,30,60].includes(d.seconds)||this.paused&&d.seconds)return false;
        p.shot=d.seconds?this.elapsed(now)+d.seconds*1000:null;break;
      case "seats":
        if(!uniqueMembers(d.ids,p.all)||d.ids.length<2)return false;
        p.next=p.all.filter(i=>d.ids.includes(i));break;
      case "finish":if(!this.finish(d,now))return false;break;
      case "undo":
        if(!this.saved)return false;
        this.p=this.saved;this.saved=null;break;
      case "lobby":
        if(!owner)return false;
        this.stop();break;
      default:return false;
    }
    this.p.action=d.op;return true;
  }
  stop(){this.pause(Date.now());this.active=false;this.remote=null;}
  reopen(){this.resume(Date.now());this.active=true;this.p.action="resume";}
  connection(){}
  publish(){this.rev++;this.changed();}
  view(id){
    const time=this.elapsed(Date.now()),p=this.p;
    return {...p,...this.positions(),...this.blinds(time),rev:this.rev,elapsed:time,paused:this.paused,
      remote:this.remote,control:id===this.room.owner.id||id===this.remote,canUndo:!!this.saved};
  }
}
module.exports={Monitor};
