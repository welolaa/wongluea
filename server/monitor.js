"use strict";
// Physical table only. The board and voluntarily exposed showdown cards
// are entered by the operator. No deck, private cards or virtual chip balances.
const {PK_LEVELS,pkBest,pkCmp,pkName}=typeof module!=="undefined"?require("../data.js"):globalThis;
const {odds}=typeof module!=="undefined"?require("./odds.js"):globalThis.WLPhone;
const integer=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
function clean(s){
  return typeof s==="string"?s.normalize("NFC").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,"").trim().replace(/\s+/g," "):"";
}
function uniqueMembers(ids,allowed){
  return Array.isArray(ids)&&ids.length<=allowed.length&&new Set(ids).size===ids.length&&ids.every(i=>allowed.includes(i));
}
function publicCards(cards){
  return Array.isArray(cards)&&cards.every(c=>typeof c==="string"&&/^[2-9TJQKA][shdc]$/.test(c))
    &&new Set(cards).size===cards.length;
}
function validEntries(p,entries){
  if(!Array.isArray(entries)||entries.length<2||entries.length>p.seat.length)return null;
  const ids=entries.map(e=>e?.id);
  if(!uniqueMembers(ids,p.seat)||p.notes?.some(n=>n.a==="fold"&&ids.includes(n.id))||entries.some(e=>!Array.isArray(e.cards)||e.cards.length!==2))return null;
  return publicCards(p.board.concat(...entries.map(e=>e.cards)));
}
// Compare all 21 five-card combinations. Suits never break a tie.
function compare(p,entries){
  if(p.board.length!==5||!validEntries(p,entries))return null;
  let high=null,second=null,winners=[];
  const rows=entries.map(({id,cards})=>{
    const best=[],score=pkBest(p.board.concat(cards),best),diff=high?pkCmp(score,high):1;
    if(diff>0){second=high;high=score;winners=[];}
    else if(diff<0&&(!second||pkCmp(score,second)>0))second=score;
    if(diff>=0)winners.push(id);
    return {id,cards,best,label:pkName(score)};
  });
  winners.sort((a,b)=>p.order.indexOf(a)-p.order.indexOf(b));
  // Only call out an actual kicker, never a pair rank, straight or flush high card.
  const firstKicker=({0:2,1:2,2:3,3:2,7:2})[high[0]];
  const deciding=second&&high.findIndex((v,i)=>v!==second[i]);
  const kicker=winners.length===1&&firstKicker&&deciding>=firstKicker?[high[deciding],second[deciding]]:null;
  return {rows,winners,kicker,rank:high[0]===8&&high[1]===12?9:high[0],score:high,
    boardPlays:pkCmp(pkBest(p.board),high)===0};
}
class Monitor{
  constructor(room,changed){
    this.room=room;this.changed=changed;this.monitor=true;this.active=false;
    this.rev=0;this.remote=null;this.saved=null;this.pending=null;
  }
  start(d){
    if(!Array.isArray(d.names)||d.names.length<2||d.names.length>10)return false;
    const names=d.names.map(clean);
    if(names.some(n=>!n||n.length>20)||new Set(names.map(n=>n.toLowerCase())).size!==names.length)return false;
    if(!integer(d.sb,1,1000000)||!integer(d.bb,d.sb,2000000)||!integer(d.minutes,0,120)||
      !integer(d.dealer,0,names.length-1)||!integer(d.hand,1,99999))return false;
    this.since=Date.now();this.carried=0;this.paused=false;
    const all=names.map((_,i)=>i);
    this.around=d.around!==false;
    this.p={monitor:true,names,all,notes:[],faces:all,order:all,seat:all,next:all,h:d.hand,dealer:d.dealer,board:[],showdown:null,
      sbBase:d.sb,bbBase:d.bb,minutes:d.minutes,level:0,levelStart:0,force:false,
      handStart:0,shot:null,wins:all.map(()=>0),history:[],count:0,action:"begin",duel:null,
      stats:all.map(()=>({solo:0,shared:0,run:0,best:0,comebacks:0}))};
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
  // Do not put the river, winners or derived scores in any view during the countdown.
  cancelReveal(){
    if(this.pending)clearTimeout(this.pending.timer);
    this.pending=null;
  }
  reveal(){
    if(!this.pending||!this.active)return;
    const p=this.p;
    // Count down for a card still face down on the physical table. Nobody has to peek.
    if(!this.pending.cards){
      this.cancelReveal();p.turnOver=true;p.action="turnOver";this.publish();return;
    }
    p.board=this.pending.cards;
    this.cancelReveal();
    p.showdown=compare(p,p.duel.rows);
    p.action="river";this.publish();
  }
  // A real table may skip any action. Keep the operator's public notes, not chip balances.
  floor(){
    const p=this.p,street=p.board.length,notes=p.notes||[],pos=this.positions();
    const {sb,bb}=this.blinds(0),paid=p.names.map(()=>0),out=[],locked=[];
    // Each note is the total for this player on this street, not an increment.
    const stakes=new Map([[pos.sbSeat,sb],[pos.bbSeat,bb]]);
    if(!street){paid[pos.sbSeat]=sb;paid[pos.bbSeat]=bb}
    let next=street?pos.post:pos.first,high=street?0:bb,raised=false;
    for(const n of notes){
      if(n.a==="fold")out.push(n.id);
      if(n.a==="allin")locked.push(n.id);
      if(n.to)stakes.set(n.street*10+n.id,n.to);
      if(n.street!==street)continue;
      if(n.to>high){raised=true;high=n.to}
      if(n.to)paid[n.id]=n.to;
      next=p.seat[(p.seat.indexOf(n.id)+1)%p.seat.length];
    }
    const i=p.seat.indexOf(next);
    next=p.seat.slice(i).concat(p.seat.slice(0,i)).find(id=>!out.includes(id)&&!locked.includes(id))??null;
    const pot=Array.from(stakes.values()).reduce((sum,n)=>sum+n,0);
    return {pot,high,raised,paid,out,locked,next,last:notes.at(-1)||null,clock:p.shot==null?null:p.thinker??null};
  }
  note(d,now){
    const p=this.p,{id,a}=d,f=this.floor();
    if(p.showdown||p.duel||!p.seat.includes(id)||f.out.includes(id)||f.locked.includes(id)||
      !["call","raise","check","fold","allin"].includes(a)||(p.notes?.length||0)>=120)return false;
    const to=d.to??0;
    if(!integer(to,0,999999999)||p.seat.length-f.out.length<2)return false;
    if(a==="call"&&(!f.high||to!==f.high||f.paid[id]>=to))return false;
    if(a==="raise"&&to<=f.high||a==="allin"&&to<=f.paid[id])return false;
    if((a==="check"||a==="fold")&&to||a==="check"&&f.paid[id]<f.high)return false;
    const think=p.thinker===id&&p.shot!=null?Math.min(30,Math.max(0,Math.floor((this.elapsed(now)-p.shot+30000)/1000))):0;
    const n={id,a,to,think,street:p.board.length,up:a==="raise"&&f.raised};
    p.notes=(p.notes||[]).concat(n);
    p.shot=null;p.thinker=null;
    return true;
  }
  finish(d,now){
    const p=this.p,ids=d.winners;
    if(!uniqueMembers(ids,p.seat)||p.notes?.some(n=>n.a==="fold"&&ids.includes(n.id))||!["show","fold","skip"].includes(d.reason))return false;
    if(d.reason==="skip"?(ids.length||d.pot!=null):!ids.length)return false;
    if(d.reason==="fold"&&ids.length!==1)return false;
    if(d.rank!=null&&(d.reason!=="show"||!integer(d.rank,0,9)))return false;
    if(d.pot!=null&&!integer(d.pot,1,999999999))return false;
    const time=this.elapsed(now),b=this.blinds(time);
    // Keep exactly one undo point, including the expired level and any evicted entry.
    this.saved={...p,thinker:null,history:p.history.slice(),wins:p.wins.slice(),shot:null};
    const row={h:p.h,dealer:p.dealer,...this.positions(),sb:b.sb,bb:b.bb,winners:ids,
      board:p.board,showdown:p.showdown,allin:!!p.duel,
      notes:p.notes||[],played:p.seat,bluff:d.bluff===true&&d.reason==="fold",
      odds:p.duel?.rows.map(r=>({id:r.id,wins:r.wins,total:p.duel.total,leading:p.duel.leaders.includes(r.id)})),
      reason:d.reason,rank:d.rank??null,pot:d.pot??null,seconds:Math.floor((time-p.handStart)/1000)};
    p.history.unshift(row);if(p.history.length>100)p.history.pop();
    for(const i of ids)p.wins[i]++;
    // Replace the array so the previous night's totals remain intact for undo.
    p.stats=p.stats.map((s,id)=>{
      const won=ids.includes(id),solo=won&&ids.length===1,run=solo?s.run+1:0;
      return {solo:s.solo+Number(solo),shared:s.shared+Number(won&&!solo),run,best:Math.max(s.best,run),
        comebacks:s.comebacks+Number(!!(solo&&p.duel&&!p.duel.leaders.includes(id)))};
    });
    p.notes=[];p.thinker=null;p.count++;p.h++;p.handStart=time;p.shot=null;
    if(b.due){p.level++;p.levelStart=time;}
    p.force=false;p.seat=p.next;
    const start=p.order.indexOf(p.dealer)+1;
    p.dealer=p.order.slice(start).concat(p.order.slice(0,start)).find(id=>p.seat.includes(id));
    p.board=[];p.showdown=null;p.duel=null;p.turnOver=false;
    return true;
  }
  command(member,d){
    const p=this.p,owner=member===this.room.owner,now=Date.now();
    if(!this.active||d.cmd!=="desk"||d.rev!==this.rev||(!owner&&member.id!==this.remote))return false;
    if(this.pending&&d.op!=="cancelRiver"&&d.op!=="lobby")return false;
    switch(d.op){
      case "note":
        if(!this.note(d,now))return false;
        break;
      case "eraseNote":
        if(!p.notes?.length||p.showdown||p.duel)return false;
        p.notes=p.notes.slice(0,-1);break;
      case "spotClock":
        if(p.showdown||p.duel||d.id!==null&&(this.paused||!p.seat.includes(d.id)||this.floor().out.includes(d.id)||this.floor().locked.includes(d.id)))return false;
        p.thinker=d.id;p.shot=d.id===null?null:this.elapsed(now)+30000;break;
      case "gag":
        if(!integer(d.index,0,10))return false;
        p.gag=d.index;break;
      case "silence":break;
      case "recordWin":
        if(p.showdown||p.duel||!p.seat.includes(d.id)||this.floor().out.includes(d.id)||
           !this.finish({winners:[d.id],reason:"fold",pot:d.pot,bluff:d.bluff===true},now))return false;
        break;
      case "around":
        if(!owner||typeof d.value!=="boolean")return false;
        this.around=d.value;break;
      case "countRiver":
        if(!p.duel||p.board.length!==4||p.showdown||p.turnOver)return false;
        this.pending={cards:null,until:now+3200,timer:setTimeout(()=>this.reveal(),3200)};
        p.shot=null;break;
      case "cancelRiver":
        if(!this.pending)return false;
        this.cancelReveal();break;
      case "duel":
        if(p.showdown||p.board.length===5||!validEntries(p,d.entries))return false;
        p.duel=odds(p.board,d.entries);p.turnOver=false;p.shot=null;break;
      case "withdraw":
        if(!p.duel||p.showdown)return false;
        p.duel=null;p.turnOver=false;break;
      case "remote":
        if(!owner||d.id!==null&&(d.id===member.id||!this.room.members.get(d.id)?.ws))return false;
        this.remote=d.id;break;
      case "pause":if(this.paused)return false;this.pause(now);break;
      case "resume":if(!this.paused)return false;this.resume(now);break;
      case "level":if(p.level===PK_LEVELS.length-1)return false;p.force=!p.force;break;
      case "shot":
        if(![0,30,60].includes(d.seconds)||this.paused&&d.seconds)return false;
        p.thinker=null;
        p.shot=d.seconds?this.elapsed(now)+d.seconds*1000:null;break;
      case "seats":
        if(!uniqueMembers(d.ids,p.all)||d.ids.length<2)return false;
        p.next=p.order.filter(i=>d.ids.includes(i));break;
      case "layout":
        if(p.showdown||!uniqueMembers(d.order,p.all)||d.order.length!==p.all.length||!p.seat.includes(d.dealer))return false;
        if(p.notes?.length&&d.dealer!==p.dealer)return false;
        if(d.faces!=null){
          if(!Array.isArray(d.faces)||d.faces.length!==p.names.length||!d.faces.every(i=>integer(i,0,9)))return false;
          p.faces=d.faces.slice();
        }
        p.order=d.order.slice();p.seat=p.order.filter(id=>p.seat.includes(id));
        p.next=p.order.filter(id=>p.next.includes(id));p.dealer=d.dealer;break;
      case "board":
        if(p.showdown||!Array.isArray(d.cards)||![0,3,4,5].includes(d.cards.length)||!publicCards(d.cards)||p.notes?.some(n=>n.street>d.cards.length))return false;
        if(p.duel){
          if(!publicCards(d.cards.concat(...p.duel.rows.map(e=>e.cards))))return false;
          if(d.cards.length===5){
            if(p.board.length!==4||!p.board.every((c,i)=>d.cards[i]===c))return false;
            if(p.turnOver){
              p.board=d.cards.slice();p.turnOver=false;p.showdown=compare(p,p.duel.rows);
              p.action="river";return true;
            }
            this.pending={cards:d.cards.slice(),until:now+3200,timer:setTimeout(()=>this.reveal(),3200)};
            p.shot=null;break;
          }
          p.duel=odds(d.cards,p.duel.rows);p.turnOver=false;
        }
        if(p.board.length!==d.cards.length){p.shot=null;p.thinker=null}
        p.board=d.cards.slice();break;
      case "judge":{
        const result=compare(p,d.entries);
        if(!result)return false;
        if(p.duel)p.duel=odds(p.board.slice(0,4),d.entries);
        p.showdown=result;p.shot=null;break;
      }
      case "reopen":
        if(!p.showdown)return false;
        p.showdown=null;
        if(p.duel){p.board=p.board.slice(0,4);p.duel=odds(p.board,p.duel.rows)}
        break;
      case "recordShow":
      case "save":
        if(!p.showdown||!this.finish({winners:p.showdown.winners,rank:p.showdown.rank,reason:"show",pot:d.pot},now))return false;
        break;
      case "finish":if(p.showdown||p.duel||!this.finish(d,now))return false;break;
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
  stop(){this.cancelReveal();this.pause(Date.now());this.active=false;this.remote=null;}
  reopen(){this.resume(Date.now());this.active=true;this.p.action="resume";}
  connection(){}
  publish(){this.rev++;this.changed();}
  view(id){
    const time=this.elapsed(Date.now()),p=this.p;
    return {...p,floor:this.floor(),around:this.around,...this.positions(),...this.blinds(time),rev:this.rev,elapsed:time,paused:this.paused,
      revealLeft:this.pending?Math.max(1,this.pending.until-Date.now()):0,
      remote:this.remote,control:id===this.room.owner.id||id===this.remote,canUndo:!!this.saved};
  }
}
if(typeof module!=="undefined")module.exports={Monitor};
else Object.assign(globalThis.WLPhone,{Monitor});
