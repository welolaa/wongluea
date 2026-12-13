"use strict";
// Only the dealer holds the deck. Views below are built separately for every seat.
const { randomInt } = typeof module!=="undefined"?require("node:crypto"):globalThis.WLPhone;
const {
  PK_R,POKER_EVENTS,wlS,pkBest,pkCmp,pkName,pkNewHand,pkAct,pkSettle,pkCancel,
  pkClock,pkClockChange,pkClockLeft,pkClockNext,pkBlind,pkLive,pkToCall,
  pkNextStreet,pkResultInfo,pkMinRaiseTo,pkCanRaise,pkRebuy,pkPot
} = typeof module!=="undefined"?require("../data.js"):globalThis;
const deck = [..."shdc"].flatMap(s=>[...PK_R].map(r=>r+s));
const styles=["tight","bold","bluff"];
const botNames=["ปิง","มีนา","ต้น","บัว","เก้า"];
const pick=(v,values,fallback)=>values.includes(v)?v:fallback;
const seats=room=>[...room.members.values()].filter(m=>m.ws);
const int=(n,min,max,def)=>Number.isInteger(n)&&n>=min&&n<=max?n:def;
function settings(d){
  return {
    start:pick(d.start,[500,1000,2000,5000,10000],1000),
    denoms:Array.isArray(d.denoms)&&d.denoms.length?[...new Set(d.denoms.filter(n=>[1,5,10,20,25,50,100,500,1000].includes(n)))]:[5,10,25,100],
    minutes:int(d.minutes,0,120,10),sb:int(d.sb,1,5000,5),seconds:pick(d.seconds,[0,15,30,60],30),
    bots:int(d.bots,0,5,0),style:pick(d.style,styles,"mixed"),auto:!!d.auto,sober:!!d.sober
  };
}
function shuffled(){
  const cards=deck.slice();
  for(let i=cards.length-1;i;i--){const j=randomInt(i+1);[cards[i],cards[j]]=[cards[j],cards[i]];}
  return cards;
}

// Use only public cards and exposed hands. Split ties equally. Never sample
// the actual hidden runout or use folded cards as information.
function equity(hands,board,outs){
  const ids=Object.keys(hands), share=Object.fromEntries(ids.map(id=>[id,0]));
  const used=new Set(board.concat(...Object.values(hands)));
  const unseen=deck.filter(c=>!used.has(c)), count=5-board.length;
  const n=count===0?1:count===1?unseen.length:Math.max(100,Math.floor(680/ids.length));
  let seed=328057;
  for(let i=0;i<n;i++){
    const run=board.slice();
    if(count===1)run.push(unseen[i]);
    else for(let j=0;j<count;j++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      const k=j+Math.floor(seed/4294967296*(unseen.length-j));
      [unseen[j],unseen[k]]=[unseen[k],unseen[j]];run.push(unseen[j]);
    }
    let winners=[],best;
    for(const id of ids){
      const sc=pkBest(hands[id].concat(run)), cmp=best?pkCmp(sc,best):1;
      if(cmp>0){best=sc;winners=[];}
      if(cmp>=0)winners.push(id);
    }
    if(outs&&count===1&&winners.length===1)outs[winners[0]].push(run[4]);
    for(const id of winners) share[id]+=1/winners.length;
  }
  for(const id of ids)share[id]=Math.round(share[id]*1000/n)/10;
  return share;
}
function decide(cards,board,style,call,bb,stack,raised){
  const ranks=cards.map(c=>PK_R.indexOf(c[0]));
  const made=board.length>=3?pkBest(cards.concat(board))[0]:0;
  const power=board.length>=3?Math.min(1,made*.29+Math.max(...ranks)*.018):
    ranks[0]===ranks[1]?.77:(ranks[0]+ranks[1])/35+(cards[0][1]===cards[1][1]?.12:0);
  const bold=style==="bold", bluff=style==="bluff"&&Math.random()<.28;
  if(!raised&&(bluff||power+Math.random()*.38>(bold?.54:.87)))return "raise";
  if(!call)return "check";
  if(bluff||power+(bold?.36:style==="tight"?0:.15)>Math.min(.9,call/Math.max(stack,bb)+.18))return call===stack?"allin":"call";
  return "fold";
}
class Table{
  constructor(room,config,changed){
    this.room=room;this.cfg=settings(config);this.cfg.around=config.around===true;this.changed=changed;
    this.away=new Set();this.stats={};this.names={};this.history=[];this.rev=0;this.bots={};this.active=false;
    if(!this.cfg.denoms.length)this.cfg.denoms=[5,10,25,100];
    this.cfg.sb=Math.min(this.cfg.sb,Math.floor(this.cfg.start/2));
    for(let i=0;i<this.cfg.bots;i++){
      const id="bot"+i;
      this.bots[id]=this.cfg.style==="mixed"?styles[i%3]:this.cfg.style;
      this.names[id]="บอต"+botNames[i];
    }
  }
  namesNow(){
    for(const m of this.room.members.values())this.names[m.id]=m.pres.nm;
  }
  lineup(prev){
    const people=seats(this.room).filter(m=>!this.away.has(m.id)).map(m=>m.id);
    if(!people.length||people.length>8||prev&&people.every(id=>prev.stacks[id]===0))return [];
    return people.concat(Object.keys(this.bots)).slice(0,8);
  }
  handClock(prev,now){
    const cfg=this.cfg;
    const clock=prev?pkClockNext(prev.clock,now):pkClock(cfg.sb,cfg.minutes,now);
    if(clock.auto){pkClockChange(clock,"resume",now);delete clock.auto;}
    clock.up=!!prev&&prev.clock.i!==clock.i;
    return clock;
  }
  start(){
    const prev=this.p,cfg=this.cfg;
    if(prev&&!prev.res)return false;
    const ids=this.lineup(prev);
    if(ids.length<2)return false;
    const clock=this.handClock(prev,Date.now()),sb=pkBlind(clock),cards=shuffled();
    const p=pkNewHand(prev,ids,{start:cfg.start,sb,bb:sb*2},cards);
    if(!p)return false;
    this.namesNow();
    this.board=cards.slice(-5).reverse();
    this.p=p;this.moves=[];this.active=true;this.awarded=false;this.raiser=null;
    Object.assign(p,{around:cfg.around,start:cfg.start,denoms:cfg.denoms,clock,sb_:cfg.sober,seconds:cfg.seconds,bank:{},auto:cfg.auto});
    if(p.h%5===0){
      const list=POKER_EVENTS.filter(t=>!t.includes("blind"));
      p.ev=wlS(list[randomInt(list.length)],cfg.sober);
    }
    for(const id of p.seat)this.stats[id]??={hands:0,wins:0,folds:0,streak:0,run:0,buys:0,big:0,best:null,steals:0,lost:0,badBeats:0};
    this.advance();return true;
  }
  record(){
    if(this.awarded)return;
    this.awarded=true;
    const p=this.p, res=p.res, info=pkResultInfo(p), ids=info?info.ids:res.win;
    if(!res.cancel){
      for(const id of p.seat){
        const s=this.stats[id];s.hands++;
        if(p.folded.includes(id))s.folds++;
        s.lost+=Math.max(0,-res.net[id]);
        if(!res.show&&ids.includes(id)&&this.raiser===id)s.steals++;
        if(p.beforeRiver?.[id]>=65&&res.net[id]<0&&!ids.includes(id))s.badBeats++;
        if(ids.includes(id)){
          s.wins++;s.streak++;s.run=Math.max(s.run,s.streak);s.big=Math.max(s.big,pkPot(p));
        }else s.streak=0;
        if(res.show&&!p.folded.includes(id)){
          const sc=pkBest(p.hands[id].concat(p.board));
          if(!s.best||pkCmp(sc,s.best)>0)s.best=sc;
        }
      }
      if(p.beforeRiver&&ids.length===1&&p.beforeRiver[ids[0]]<35)p.upset=true;
    }
    this.history.unshift({h:p.h,board:p.board.slice(),pot:pkPot(p),ids,hand:info?pkName(info.score):"",cancel:!!res.cancel,
      moves:this.moves.slice(-80),net:res.net});
    this.history.length=Math.min(30,this.history.length);
  }
  move(id,action,to,timeout=false){
    const p=this.p;
    if(!["check","call","fold","raise","allin"].includes(action)||p.toAct!==id)return false;
    if(action==="raise"&&(!Number.isSafeInteger(to)||to<=0))return false;
    const price=p.cur;
    if(!pkAct(p,id,action,to))return false;
    if(p.cur>price)this.raiser=id;
    p.last.timeout=timeout;
    this.moves.push([p.street,id,p.last.a,p.last.to,timeout]);
    if(this.moves.length>80)this.moves.shift();
    this.advance();return true;
  }
  // No remaining decision is possible once at most one live seat has chips
  // and the last outstanding bet has been matched.
  advance(){
    // The next published snapshot starts a new decision. Later clock, bank
    // and auto-deal updates change the revision but leave that decision intact.
    this.decisionRev=this.rev+1;
    const p=this.p;
    if(p.ready==="win")pkSettle(p,this.board);
    if(p.res){
      this.record();
    }else if(p.ready&&pkLive(p).filter(id=>p.stacks[id]>0).length<=1){
      p.open=true;
      if(p.board.length===5&&p.odds)p.beforeRiver=p.odds;
      const ids=pkLive(p),outs=p.board.length===4&&ids.length===2?Object.fromEntries(ids.map(id=>[id,[]])):null;
      p.odds=equity(Object.fromEntries(ids.map(id=>[id,p.hands[id]])),p.board,outs);
      delete p.chase;
      if(outs){
        const id=ids.find(id=>p.odds[id]<50&&outs[id].length>0&&outs[id].length<=6);
        if(id)p.chase={id,outs:outs[id]};
      }
    }
    this.schedule();
  }
  deal(){
    const p=this.p;
    if(p.res||!p.ready)return false;
    if(p.ready==="show")pkSettle(p,this.board);
    else if(p.open&&p.board.length<2)p.board.push(this.board[p.board.length]);
    else {this.raiser=null;pkNextStreet(p,this.board);}
    this.advance();return true;
  }
  schedule(){
    clearTimeout(this.timer);
    const p=this.p,id=p.toAct;
    this.shortened=false;
    let delay=0;
    if(p.res){
      const people=seats(this.room).filter(m=>!this.away.has(m.id)&&(p.stacks[m.id]===undefined||p.stacks[m.id]>0));
      if(!p.res.cancel&&p.auto&&people.length&&people.length+Object.keys(this.bots).filter(k=>p.stacks[k]>0).length>=2)delay=12000;
    }else if(p.ready)delay=p.open?(p.board.length===4?4800:2350):1800;
    else if(this.bots[id])delay=950+randomInt(700);
    else if(this.away.has(id))delay=700;
    else if(!this.room.members.get(id)?.ws){
      this.oldDeadline=Date.now()+p.seconds*1000;this.shortened=true;delay=8000;
    }
    else delay=p.seconds*1000;
    this.arm(delay);
  }
  arm(delay){
    clearTimeout(this.timer);this.deadline=delay?Date.now()+delay:0;
    if(delay)this.timer=setTimeout(()=>this.tick(),delay);
  }
  botTurn(p,id){
    const a=decide(p.hands[id],p.board,this.bots[id],pkToCall(p,id),p.bbAmt,p.stacks[id],p.acted.includes(id)||p.cur>=6*p.bbAmt);
    const action=a==="raise"&&!pkCanRaise(p,id)?"call":a;
    this.move(id,action,Math.min(pkMinRaiseTo(p),(p.bets[id]||0)+p.stacks[id]));
  }
  tick(){
    if(!this.active)return;
    const p=this.p,id=p.toAct;
    this.deadline=0;
    if(p.res){if(p.auto)this.start();}
    else if(p.ready)this.deal();
    else if(this.bots[id])this.botTurn(p,id);
    else this.move(id,pkToCall(p,id)?"fold":"check",0,!this.away.has(id));
    this.publish();
  }
  connection(id,online){
    if(!this.active)return;
    const p=this.p;
    if(p.res&&!seats(this.room).length)this.arm(0);
    if(p.toAct!==id||this.away.has(id))return;
    if(online&&this.shortened){
      this.arm(p.seconds?Math.max(5000,this.oldDeadline-Date.now()):0);
      this.shortened=false;
    }else if(!online&&(!this.deadline||this.deadline>Date.now()+8000)){
      this.shortened=true;this.oldDeadline=this.deadline;this.arm(8000);
    }
  }
  command(member,d){
    const p=this.p,id=member.id, now=Date.now();
    if(!this.active)return false;
    if(d.cmd==="away"&&typeof d.value==="boolean"&&this.away.has(id)!==d.value){
      if(d.value)this.away.add(id);else this.away.delete(id);
      if(!p.res&&p.toAct===id&&d.value){
        this.move(id,pkToCall(p,id)?"fold":"check",0);return true;
      }
      if(p.res&&p.auto&&!this.deadline)this.schedule();
      return true;
    }
    // The real result and history remain unchanged. No board preview before
    // settlement, and only the sole winner may volunteer their own cards.
    if(p.res&&!p.res.show&&!p.res.cancel&&d.h===p.h&&p.res.win.length===1){
      if(d.cmd==="rabbit"&&!p.rabbit&&p.board.length<5&&p.seat.includes(id)){
        p.rabbit=this.board.slice(p.board.length);return true;
      }
      if(d.cmd==="flash"&&p.res.win[0]===id&&[1,2,3].includes(d.mask)){
        const next=(p.flash||0)|d.mask;
        if(p.flash===next)return false;
        p.flash=next;return true;
      }
    }
    const sameDecision=d.cmd==="move"&&Number.isInteger(d.rev)&&d.rev>=this.decisionRev&&d.rev<this.rev;
    if(d.rev!==this.rev&&!sameDecision)return false;
    if(d.cmd==="move"&&!this.away.has(id))return this.move(id,d.action,d.to);
    if(d.cmd==="bank"&&!this.away.has(id)&&id===p.toAct&&p.seconds&&!p.bank[id]&&this.deadline>now){
      p.bank[id]=true;this.arm(this.deadline-now+15000);return true;
    }
    if(member!==this.room.owner)return false;
    if(d.cmd==="around"&&typeof d.value==="boolean"){
      p.around=this.cfg.around=d.value;return true;
    }
    if(d.cmd==="next"&&p.res)return this.start();
    if(d.cmd==="deal"&&!p.open)return this.deal();
    if(d.cmd==="clock"&&p.clock.min&&["pause","resume","next"].includes(d.op)){
      pkClockChange(p.clock,d.op,now);return true;
    }
    if(d.cmd==="auto"){
      p.auto=this.cfg.auto=!p.auto;if(p.res)this.schedule();return true;
    }
    if(d.cmd==="cancel"&&!p.res&&!p.open){
      pkCancel(p);this.advance();return true;
    }
    if(d.cmd==="rebuy"&&p.res&&typeof d.id==="string"&&(this.room.members.has(d.id)||this.bots[d.id])&&p.stacks[d.id]===0){
      pkRebuy(p,d.id,p.start);this.stats[d.id].buys++;this.schedule();return true;
    }
    if(d.cmd==="lobby"&&p.res){
      this.stop();
      if(!p.clock.paused){pkClockChange(p.clock,"pause",now);p.clock.auto=true;}
      return true;
    }
    return false;
  }
  publish(){this.rev++;this.changed();}
  stop(){clearTimeout(this.timer);this.deadline=0;this.active=false;}
  view(id){
    this.namesNow();
    const p=this.p,now=Date.now(),hands={};
    if(p.hands[id])hands[id]=p.hands[id];
    if(p.flash){
      const winner=p.res.win[0];
      if(id!==winner)hands[winner]=p.hands[winner].map((card,i)=>p.flash&(1<<i)?card:null);
    }
    if(p.open||p.res?.show)for(const key of pkLive(p))hands[key]=p.hands[key];
    return {...p,hands,away:[...this.away],rev:this.rev,party:true,bots:this.bots,names:this.names,
      clock:{...p.clock,left:pkClockLeft(p.clock,now)},remaining:this.deadline?Math.max(0,this.deadline-now):null,
      stats:this.stats,history:this.history,moves:this.moves.slice(-8),offline:p.seat.filter(key=>!this.bots[key]&&!this.room.members.get(key)?.ws)};
  }
}
if(typeof module!=="undefined")module.exports={Table,equity,decide};
else Object.assign(globalThis.WLPhone,{Table,equity,decide});
