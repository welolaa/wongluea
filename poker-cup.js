/* Solo freezeout. Reuse the exact dealer used by LAN and the online server.
   A bot receives a copy of its own cards and public observations only. */
(function(root){
  "use strict";
  const node=typeof module!=="undefined"&&module.exports;
  const rules=node?require("./data.js"):root;
  const clip=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
  const pack=[..."shdc"].flatMap(s=>[..."23456789TJQKA"].map(r=>r+s));
  // Temperament: aggression, willingness to call, bluff, initial distrust, learning rate.
  const cast=[
    ["ส้มจี๊ด",8,"สายบุก","ชอบเกเปิดเกม ยิ่งได้พูดทีหลังยิ่งกล้าขโมยบลายด์",.92,.53,.21,.44,.8],
    ["คุณชาย",17,"รอของ","เลือกไพ่ก่อนสู้ ถ้าเกกลับมักมีของในมือ",.35,.18,.035,.17,.48],
    ["นักสืบ",2,"จับบลัฟ","จำคนที่เกบ่อย เจอพิรุธแล้วกล้าตามถึงริเวอร์",.43,.73,.06,.66,1.28],
    ["มะลิ",4,"วางกับดัก","มีไพ่ใหญ่ชอบเช็กให้คนอื่นเปิดก่อน ค่อยเกสวน",.56,.48,.08,.31,.7],
    ["เสี่ยโมจิ",7,"ใจถึง","ชอบลุ้นไพ่ใบถัดไป ราคาพอไหวก็ตาม",.32,.96,.04,.57,.51],
    ["เฮียหมึก",9,"บลัฟจัด","ชอบกดดันตอนกองใหญ่ จับทางยากเวลาเหลือสองคน",.83,.44,.36,.48,1.04],
    ["พริกไทย",11,"ล่าชิป","ถ้าชิปนำจะบีบคนที่เหลือน้อย ไม่ชอบปล่อยให้ดูไพ่ฟรี",.77,.39,.16,.36,.92],
    ["ไข่ตุ๋น",14,"นักคำนวณ","เทียบโอกาสชนะกับค่าตาม ถ้าแพงไปก็ปล่อย",.42,.38,.07,.24,.62],
    ["ชานม",6,"เกสวน","จับตาคนเปิดเดิมพัน พอเริ่มระแวงก็พร้อมเกทับ",.87,.55,.18,.53,1.16],
    ["ลูน่า",19,"ใจเย็น","ดูเชิงก่อนฟลอป ชอบทุ่มตอนชิปเหลือน้อย",.54,.3,.12,.28,.55]
  ].map(([name,cat,style,bio,attack,loose,bluff,doubt,learn])=>({name,cat,style,bio,attack,loose,bluff,doubt,learn}));
  function draw(size,watch,cat,name,rand=Math.random){
    if(![4,6,8].includes(size))throw RangeError("Invalid tournament size");
    // Preserve a mix of pressure, patience and bluff-catchers even at four seats.
    const pool=cast.filter(c=>c.cat!==cat&&c.name!==name),chosen=[];
    function take(filter){
      const options=pool.filter(filter),c=options[Math.floor(rand()*options.length)];
      if(c){chosen.push(c);pool.splice(pool.indexOf(c),1)}
    }
    take(c=>c.attack>.73);take(c=>c.loose<.4);take(c=>c.loose>.65);
    while(chosen.length<size-(watch?0:1))take(()=>true);
    for(let i=chosen.length-1;i>0;i--){
      const j=Math.floor(rand()*(i+1));
      [chosen[i],chosen[j]]=[chosen[j],chosen[i]];
    }
    return chosen;
  }
  function mind(profile){return {profile,reads:{}}}
  function distrust(brain,target){return brain.reads[target]??brain.profile.doubt}
  function observe(brain,target,change){
    const b=brain.profile;
    brain.reads[target]=clip(distrust(brain,target)+change*b.learn,.04,.96);
  }
  function decay(brain){
    const b=brain.profile;
    for(const id in brain.reads)brain.reads[id]=b.doubt+(brain.reads[id]-b.doubt)*.9;
  }
  function situation(p,id,raiser){
    const {pkToCall,pkPot,pkLive,pkMinRaiseTo,pkCanRaise}=rules;
    const rivals=pkLive(p).filter(k=>k!==id);
    const bet=p.bets[id]||0,stack=p.stacks[id],bb=p.bbAmt;
    return {cards:p.hands[id].slice(),board:p.board.slice(),rivals:rivals.length,raiser,
      stack,bet,bb,call:pkToCall(p,id),pot:pkPot(p),price:p.cur,min:pkMinRaiseTo(p),
      canRaise:pkCanRaise(p,id),late:id===p.dealer||rivals.length===1,
      covers:rivals.every(k=>p.stacks[k]<stack),acted:p.acted.includes(id),
      reRaised:p.cur>=bb*6||p.street>0&&p.cur>0};
  }
  // Sample unknown hands/runouts from a fresh pack. Never consult the dealer's
  // remaining deck or any unexposed player's hand, even after that player folds.
  function chance(s,rand){
    const {pkBest,pkCmp}=rules;
    const known=s.cards.concat(s.board),unseen=pack.filter(c=>!known.includes(c));
    const runs=s.rivals>3?32:52;
    let share=0;
    for(let run=0;run<runs;run++){
      let cursor=0;
      function next(){
        const i=cursor+Math.floor(rand()*(unseen.length-cursor));
        [unseen[cursor],unseen[i]]=[unseen[i],unseen[cursor]];
        return unseen[cursor++];
      }
      const board=s.board.slice();
      while(board.length<5)board.push(next());
      const mine=pkBest(s.cards.concat(board));
      let ties=1;
      for(let n=0;n<s.rivals;n++){
        const cmp=pkCmp(mine,pkBest([next(),next(),...board]));
        if(cmp<0){ties=0;break}
        if(!cmp)ties++;
      }
      if(ties)share+=1/ties;
    }
    return share/runs;
  }
  function decide(brain,s,rand=Math.random){
    const b=brain.profile,pre=!s.board.length,blind=s.stack/s.bb;
    const read=s.raiser?distrust(brain,s.raiser):b.doubt;
    const odds=s.call/(s.pot+s.call),risk=s.call/s.stack,heads=s.rivals===1;
    const eq=chance(s,rand),fair=1/(s.rivals+1);
    const edge=eq-fair,pressure=s.reRaised ? .055 : 0;
    const trust=(read-.45)*(s.raiser ? .35 : .09);
    const margin=eq-odds+trust+(b.loose-.5)*.23-pressure-.14*risk+(rand()-.5)*.07;
    const monster=eq>.78||edge>.32,short=blind<9;
    const trap=b.style==="วางกับดัก"&&monster&&s.board.length<5&&rand()<.65;
    const bully=b.style==="ล่าชิป"&&s.covers;
    const counter=b.style==="เกสวน"&&s.raiser&&read>.57;
    const steal=(s.late?1.4:.74)*(heads?1.3:1)*(bully?1.55:1);
    const bluff=!s.acted&&risk<.34&&!s.reRaised&&rand()<b.bluff*steal;
    const push=short&&(edge>.02||eq>.47||s.late&&blind<5&&eq>fair*.7);
    const value=monster||edge>(pre ? .11 : .17)-b.attack*.1&&margin>0;
    const raiseRate=monster ? .84 : b.attack*(s.acted ? .42 : 1)+(counter ? .31 : 0);
    if(s.canRaise&&!trap&&(push||bluff||value&&rand()<raiseRate)){
      const fraction=.32+.52*b.attack+rand()*.27;
      const target=pre&&s.price<=s.bb?s.bb*(2+b.attack+rand()):s.price+(s.pot+s.call)*fraction;
      const to=Math.max(s.min,Math.round(target)),max=s.bet+s.stack;
      if(push||to>=max*.74||monster&&blind<16&&rand()<b.attack)return {action:"allin"};
      return {action:"raise",to};
    }
    if(!s.call)return {action:"check"};
    const speculative=pre&&s.price<=s.bb&&blind>7&&edge>-.045&&rand()<b.loose;
    if(!monster&&!speculative&&(margin<0||pre&&!s.raiser&&edge<-.06&&rand()>b.loose))return {action:"fold"};
    return {action:risk===1?"allin":"call"};
  }
  function tournament(Table){
    return class Cup extends Table{
      constructor(config,refresh){
        const me={id:"hero",ws:true,pres:{nm:config.name}};
        super({members:new Map([[me.id,me]]),owner:me},{start:1000,sb:10,auto:true,seconds:0,minutes:0,sober:true},refresh);
        this.fast=false;this.paused=false;this.interval=config.turbo?3:5;
        this.brains={};this.order=[];this.ranks={};this.out=[];this.continueWatching=false;
        this.watch=!!config.watch;this.aggressor=null;
        if(!this.watch)this.order.push(me.id);
        for(const [i,profile] of config.bots.entries()){
          const id="bot"+i;
          this.order.push(id);this.bots[id]=profile.style;this.names[id]=profile.name;
          this.brains[id]=mind(profile);
        }
        if(![4,6,8].includes(this.order.length))throw RangeError("Invalid tournament size");
        // Draw the first button uniformly. Seat order then stays fixed.
        const cut=Math.floor(Math.random()*this.order.length);
        this.order=this.order.slice(cut).concat(this.order.slice(0,cut));
      }
      lineup(){return this.order.filter(id=>!this.ranks[id])}
      handClock(prev,now){
        const c=super.handClock(prev,now);
        c.i=Math.min(rules.PK_LEVELS.length-1,Math.floor((prev?.h||0)/this.interval));
        c.up=!!prev&&c.i!==prev.clock.i;
        return c;
      }
      start(){
        if(this.p&&(!this.p.res||this.champion||this.waiting))return false;
        this.out=[];this.aggressor=null;this.raises={};
        for(const brain of Object.values(this.brains))decay(brain);
        const ok=super.start();
        if(ok)delete this.p.ev;
        return ok;
      }
      readAction(actor,change){
        for(const [id,brain] of Object.entries(this.brains))if(id!==actor)observe(brain,actor,change);
      }
      move(id,action,to){
        const p=this.p,price=p.cur;
        if(!super.move(id,action,to))return false;
        if(p.last.to>price){
          this.aggressor=id;
          this.raises[id]=(this.raises[id]||0)+1;
          this.readAction(id,this.raises[id]>1 ? .1 : .055);
        }else if(action==="fold")this.readAction(id,-.026);
        return true;
      }
      deal(){
        const street=this.p.street,ok=super.deal();
        if(this.p.street!==street)this.aggressor=null;
        return ok;
      }
      botTurn(p,id){
        const result=decide(this.brains[id],situation(p,id,this.aggressor));
        if(!this.move(id,result.action,result.to))this.move(id,rules.pkToCall(p,id)?"fold":"check");
      }
      record(){
        if(this.awarded)return;
        super.record();
        const p=this.p;
        // Adjust reads only on a real showdown. A muck is never evidence.
        if(p.res.show)for(const id of rules.pkLive(p)){
          if(!this.raises[id])continue;
          const rank=rules.pkBest(p.hands[id].concat(p.board))[0];
          if(rank<2&&!p.res.pay[id])this.readAction(id,.19);
          else if(rank>=2)this.readAction(id,-.16);
        }
        const lost=p.seat.filter(id=>!p.stacks[id]);
        const remain=p.seat.length-lost.length;
        // On simultaneous busts the larger starting stack finishes higher.
        this.out=lost.sort((a,b)=>p.total[b]-p.total[a]);
        for(const [i,id] of lost.entries())this.ranks[id]=i&&p.total[id]===p.total[lost[i-1]]?this.ranks[lost[i-1]]:remain+i+1;
        if(remain===1){
          this.champion=p.seat.find(id=>p.stacks[id]>0);
          this.ranks[this.champion]=1;
        }
        this.waiting=!this.champion&&lost.includes("hero");
      }
      schedule(){
        const p=this.p;
        let delay=0;
        if(p.res){
          if(!this.champion&&!this.waiting)delay=this.fast?1600:6500;
        }else if(p.ready)delay=this.fast?420:p.open?(p.board.length===4?4600:2050):1350;
        else if(this.bots[p.toAct]){
          const temperament=this.brains[p.toAct].profile;
          delay=this.fast?340:Math.round(850+(1-temperament.attack)*380+Math.random()*540);
          if(!p.seq&&!this.fast)delay+=850;
        }
        this.left=delay;this.arm(this.paused?0:delay);
      }
      pause(value){
        if(this.paused===value||!this.active)return;
        if(value){
          this.left=this.deadline?Math.max(1,this.deadline-Date.now()):0;
          this.arm(0);
        }else this.arm(this.left);
        this.paused=value;
      }
      tick(){if(this.active&&!this.paused&&this.deadline)super.tick()}
      play(cmd,args={}){
        if(!this.active||this.paused)return false;
        if(cmd==="watch"&&this.waiting){
          this.waiting=false;this.continueWatching=true;this.start();
        }else if(cmd==="speed"){
          this.fast=!this.fast;this.schedule();
        }else if(!["move","next","flash","rabbit"].includes(cmd)||
          !super.command(this.room.owner,{...args,rev:this.rev,cmd}))return false;
        this.publish();return true;
      }
      snapshot(){
        const v=super.view("hero");
        const live=this.order.filter(id=>!this.ranks[id]||this.ranks[id]===1);
        const leader=live.slice().sort((a,b)=>v.stacks[b]-v.stacks[a])[0];
        const profiles={};
        for(const [id,brain] of Object.entries(this.brains)){
          const {cat,style,bio}=brain.profile;
          const target=this.watch||this.continueWatching?live.filter(k=>k!==id).sort((a,b)=>distrust(brain,b)-distrust(brain,a))[0]:"hero";
          profiles[id]={cat,style,bio,target,doubt:Math.round(distrust(brain,target)*100)};
        }
        const next=this.interval-((v.h-1)%this.interval)-(v.res?1:0);
        v.cup={profiles,order:this.order.slice(),ranks:{...this.ranks},count:live.length,leader,fast:this.fast,
          watch:this.watch||this.continueWatching,champion:this.champion,waiting:this.waiting,out:this.out.slice(),
          level:v.clock.i+1,next:v.clock.i===rules.PK_LEVELS.length-1?null:next};
        return v;
      }
    };
  }
  const api={draw};
  if(node)module.exports={...api,cast,mind,distrust,observe,situation,chance,decide,Cup:tournament(require("./server/poker.js").Table)};
  else {
    api.prepare=async function(){
      if(api.Cup)return;
      if(!root.WLPhone?.randomInt)await import("./net-phone.js?v=035b621b4122");
      const base=location.hostname.endsWith(".github.io")?"./server/":"./phone-engine/";
      if(!root.WLPhone.Table)await import(base+"poker.js?v=ac9e83e825a9");
      api.Cup=tournament(root.WLPhone.Table);
    };
    root.MeowCup=api;
  }
})(globalThis);
