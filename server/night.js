"use strict";
const {WL_NIGHT}=typeof module!=="undefined"?require("../data"):globalThis;
const alibi=typeof module!=="undefined"?require("./alibi"):globalThis.WLPhone.alibi;
const {randomInt}=typeof module!=="undefined"?require("node:crypto"):globalThis.WLPhone;
const pick=a=>a[randomInt(a.length)];
const shuffled=a=>{
  const out=a.slice();
  for(let i=out.length-1;i>0;i--){const j=randomInt(i+1);[out[i],out[j]]=[out[j],out[i]]}
  return out;
};
const ranks="A23456789TJQK",suits="shdc";
const pairs=[
 ["อาบน้ำวันละกี่ครั้ง","เคยแอบชอบคนมากี่คน"],["ตื่นตอนกี่โมงในวันหยุด","ถ้าเลี้ยงแมวได้จะเลี้ยงกี่ตัว"],
 ["ถ้าไปเกาะร้างจะพกอะไร","ของอะไรหายบ่อยที่สุด"],["ของชิ้นแรกที่หยิบตอนตื่น","ของอะไรไม่อยากให้เพื่อนยืม"],
 ["คิดว่าเพื่อนในวงเหมือนสัตว์อะไร","อยากเกิดใหม่เป็นสัตว์อะไร"],["ไปสายได้กี่นาทีถึงจะรู้สึกผิด","ใช้เวลาเลือกชุดกี่นาที"],
 ["อาหารที่อยากกินตอนตีสอง","อาหารที่กลิ่นติดห้องที่สุด"],["เก็บอะไรไว้ใต้หมอน","ถ้าซ่อนสมบัติจะซ่อนอะไร"],
 ["ต้องทำงานกี่วันถึงอยากลา","อดเล่นมือถือได้กี่วัน"],["ถ้าล่องหนได้จะไปที่ไหน","ที่ไหนน่านอนที่สุด"],
 ["ถ้าได้หยุดหนึ่งเดือนอยากไปไหน","ที่ไหนรถติดจนน่าร้องไห้"],["คนในฝันควรมีนิสัยยังไง","หัวหน้าที่ดีควรมีนิสัยยังไง"],
 ["อีโมจิที่ใช้บ่อย","อีโมจิที่อยากส่งให้หัวหน้า"],["ถ้าเปิดร้านจะขายอะไร","ถ้าต้องกินเมนูเดิมทุกวันจะเลือกอะไร"],
 ["ของขวัญที่อยากได้","ของที่ไม่กล้าซื้อเอง"],["จะตั้งชื่อหมาว่าอะไร","จะตั้งชื่อร้านหมูกระทะว่าอะไร"],
 ["ใครในวงน่าจะรอดบนเกาะร้าง","ใครในวงน่าจะกินเสบียงหมดก่อน"],["สัตว์อะไรน่ากอด","สัตว์อะไรเสียงดังที่สุด"]
];
const topics="ของในเซเว่น|ชื่อผลไม้|ของที่อยู่ในห้องน้ำ|อาชีพในฝัน|ชื่อจังหวัดไทย|สัตว์สี่ขา|ของที่ทำหายบ่อย|ของบนโต๊ะทำงาน|ตัวการ์ตูน|เครื่องดื่มไม่มีแอลกอฮอล์|ชื่อดอกไม้|อุปกรณ์ทำครัว|ของที่พกไปทะเล|ชื่อเพลง|ซูเปอร์พลังที่อยากมี|เมนูตามสั่ง|ชื่อเล่นสองพยางค์|คำขึ้นต้นด้วย ก|อาหารเช้า|ของสีแดง|ขนมวัยเด็ก|ประเทศที่อยากไป|ของที่มีล้อ|สัตว์ที่ว่ายน้ำได้|ของในกระเป๋า|อาหารเส้น|ของในตู้เย็น|สิ่งที่ทำให้ตื่นสาย|ของที่พบในโรงเรียน|ข้ออ้างเวลามาสาย".split("|");
const cases="แอบกินหมูชิ้นสุดท้ายแล้วยัดผักไว้แทน|อ่านแชตครบทุกข้อความแต่ตอบเดือนหน้า|มาสายเกินครึ่งชั่วโมงแล้วถามว่าถึงกันยัง|แอบเปลี่ยนเพลงตอนเพื่อนกำลังจะขึ้นท่อนฮุก|ชวนเพื่อนออกกำลังกายแล้วสั่งชานมไข่มุก|ส่งมีมตอนตีสามแล้วบอกว่านอนเร็ว|บอกอะไรก็ได้แล้วปัดตกทุกร้าน|ตัดหน้าจองไมค์ห้าเพลงรวด|บอกอีกตาเดียวตั้งแต่สองชั่วโมงก่อน|ขอยืมที่ชาร์จแล้วทำเหมือนเป็นของตัวเอง|ชิมเฟรนช์ฟรายส์เพื่อนจนเหลือแต่เกลือ|ใส่รองเท้าแตะเพื่อนกลับบ้านแล้วทำเนียน|ตั้งนาฬิกาปลุกให้คนอื่นตื่นทั้งห้อง|ถ่ายรูปเพื่อนตอนเผลอแล้วตั้งเป็นรูปกลุ่ม".split("|");
const phrases="แมว สั่ง หมู กรอบ ไม่ ใส่ หมู|พรุ่งนี้ จะ ตื่น เช้า แต่ วันนี้ ขอ นอน ก่อน|ขับ รถ ไป ซื้อ ยาง ลบ แล้ว ลืม รถ|กด ส่ง ก่อน คิด ชีวิต เลย เปลี่ยน|ช้าง ชง ชา ช้า กว่า ชามะนาว|ตี สาม แล้ว ใคร สั่ง หมู กระทะ|ยิ้ม ให้ กล้อง แต่ เพื่อน ถ่าย วิดีโอ|หมอ บอก ให้ พัก เพื่อน ทัก ว่า อยู่ ไหน|กิน ผัก เพื่อ สุขภาพ แต่ ราด หมู กรอบ|นก น้อย นอน นับ เงิน ใน นิทาน|ฝน ตก รถ ติด เพื่อน ยัง ไม่ อาบน้ำ|ต้ม ยำ ทำ แกง จน เพื่อน งง|เน็ต หลุด ตอน จะ ชนะ ทุก ที|หมึก หก เลอะ เสื้อ แมว สี ส้ม".split("|");
const loot=[["หม้อหุงข้าวทองคำ",580],["ถุงเท้าข้างเดียว",-120],["บัตรกินฟรีทั้งซอย",440],["บิลค่าน้ำเพื่อน",-200],["ห่านออกไข่เป็นทอง",720],["คูปองชานม",180],["บ้านผีสิง",-320],["ตั๋วรถเที่ยวเดียว",90],["กล่องว่างพร้อมลายเซ็น",0],["กุญแจตู้เซฟ",350],["มงกุฎลูกรัก",880],["สัญญาทาสแมว",-160]];
const line=(s,n=80)=>typeof s==="string"?s.normalize("NFC").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,"").trim().replace(/\s+/g," ").slice(0,n):"";
const norm=s=>s.toLowerCase().normalize("NFKC").replace(/[\p{P}\p{Z}\s]/gu,"");
const top=map=>{
  const ids=Object.keys(map),high=Math.max(...Object.values(map));
  return ids.filter(id=>map[id]===high);
};
function voteBox(votes){
  const tally={};
  for(const id of Object.values(votes))tally[id]=(tally[id]||0)+1;
  return {tally,top:top(tally)};
}
function validDrawing(v){
  return typeof v==="string"&&v.length>4&&v.length<=4500&&v.split(".").length<=110&&
    v.split(".").every(s=>/^[0-6][a-f0-9]{4,}$/.test(s)&&(s.length-1)%4===0);
}
function standings(room){
  return [...room.members.values()].filter(m=>m.points).map(m=>({id:m.id,name:m.pres.nm,...m.points}))
    .sort((a,b)=>b.score-a.score||b.wins-a.wins);
}

// Bluff decisions use only the cards and claims visible to this seat.
function bluffMove(s){
  const {p,key:k}=s;
  if(k==="play"){
    const card=pick(s.mine.cards),rank=card[0];
    return {cards:s.mine.cards.filter(c=>c[0]===rank),rank:randomInt(4)?rank:pick([...ranks])};
  }
  if(k==="doubt"){
    const impossible=p.claim.count+s.mine.cards.filter(c=>c[0]===p.claim.rank).length>4;
    return impossible||randomInt(4)===0?"call":"trust";
  }
}

class Night{
  constructor(room,changed){
    this.room=room;this.changed=changed;this.night=true;this.active=false;this.rev=0;
  }
  start(d){
    const game=WL_NIGHT.find(g=>g.id===d.game);
    const count=d.bots===undefined?0:d.bots;
    if(!game||!Number.isSafeInteger(count)||count<0||count>5||(count>0&&game.id!=="bluff")||
       !Array.isArray(d.players)||!d.players.length||d.players.length+count<game.min||d.players.length+count>(game.max||12)||
       new Set(d.players).size!==d.players.length||d.players.some(id=>!this.room.members.get(id)?.ws))return false;
    if(game.id==="alibi"&&d.minutes!==undefined&&![2,4,6].includes(d.minutes))return false;
    this.minutes=d.minutes||4;
    this.game=game.id;this.ids=d.players.slice();this.active=true;this.round=0;
    this.bots=new Set();this.botTimers=[];
    this.names=Object.fromEntries(this.ids.map(id=>[id,this.room.members.get(id).pres.nm]));
    for(const id of this.ids){
      const m=this.room.members.get(id);
      m.points??={score:0,wins:0,played:0,sneak:0,betray:0,goat:0};
    }
    for(let i=0;i<count;i++){
      const id="bot"+i;
      let name="บอท"+["มะลิ","ข้าวปั้น","โกโก้","มีตังค์","จิ๋ว"][i];
      while(Object.values(this.names).includes(name))name+="·";
      this.ids.push(id);this.bots.add(id);this.names[id]=name;
    }
    this.reset();return true;
  }
  name(id){return this.room.members.get(id)?.pres.nm||this.names[id]||"เพื่อน"}
  online(id){return this.bots.has(id)||!!this.room.members.get(id)?.ws}
  stop(){clearTimeout(this.timer);this.clearBots();this.active=false}
  clearBots(){this.botTimers.forEach(clearTimeout);this.botTimers=[]}
  later(ms,fn){
    const seq=this.seq;
    const timer=setTimeout(()=>{
      if(this.active&&this.seq===seq)fn();
    },ms);
    timer.unref?.();this.botTimers.push(timer);
  }
  queueBots(){
    this.clearBots();
    if(this.game!=="bluff"||!["play","doubt"].includes(this.key))return;
    const id=this.pub.turn;
    if(!this.bots.has(id))return;
    this.later(randomInt(1250,3300),()=>{
      const view=this.view(id);
      if(!view.mine.can)return;
      const value=bluffMove(view);
      if(this.command({id},{cmd:"nightAct",seq:this.seq,op:"send",value}))this.publish();
    });
  }
  publish(){this.rev++;this.changed()}
  connection(){}
  // Each phase has a room-wide token. Concurrent answers can share it, stale taps cannot.
  phase(key,sec,expected=[],cue=key){
    clearTimeout(this.timer);
    this.room.nightSeq=(this.room.nightSeq||0)+1;
    this.seq=this.room.nightSeq;this.key=key;this.cue=cue;this.expected=expected;this.answers={};
    this.deadline=sec?Date.now()+sec*1000:0;
    if(sec)this.timer=setTimeout(()=>{
      if(!this.active)return;
      this.advance();this.publish();
    },Math.max(1,sec*1000));
    this.timer?.unref?.();
    this.queueBots();
  }
  reset(){
    const ids=this.ids,n=ids.length,order=shuffled(ids);
    this.round++;this.pub={};this.result=null;this.alive=ids.slice();this.personal={};
    this.delta=Object.fromEntries(ids.map(id=>[id,0]));
    const p=this.pub;
    switch(this.game){
      case "alibi":alibi.deal(this);break;
      case "fib":
        this.pair=this.fresh(pairs);this.odd=pick(ids);
        this.phase("ask",50,ids);break;
      case "fuse":
        p.topic=this.fresh(topics);p.turn=pick(ids);p.chain=[];
        this.boom=Date.now()+randomInt(24,47)*1000;this.fuseTurn();break;
      case "ink":
        this.books=ids.map(()=>[]);p.step=0;p.steps=Math.min(n%2?n:n+1,7);this.phase("seed",45,ids);break;
      case "village":
        this.roles=Object.fromEntries(order.map((id,i)=>[id,["คนทรยศ","หมอ","นักสืบ"][i]||"ชาวบ้าน"]));
        this.traitor=order[0];this.doctor=order[1];this.detective=order[2];p.day=0;p.events=[];this.nightfall();break;
      case "pact":
        p.pair=[ids[(this.round-1)%n],ids[this.round%n]];this.phase("deal",32,ids);break;
      case "court":
        p.case=this.fresh(cases);p.roles=order.slice(0,3);p.lines=[];this.phase("charge",35,[order[0]]);break;
      case "keys":
        this.sentence=this.fresh(phrases);this.phase("ready",3);break;
      case "box":
        p.cash=Object.fromEntries(ids.map(id=>[id,1000]));this.boxes=shuffled(loot).slice(0,5);p.history=[];this.bid();break;
      case "unique":
        p.lap=0;this.themes=shuffled(topics);this.unique();break;
      case "bluff":{
        const deck=shuffled([...ranks].flatMap(r=>[...suits].map(s=>r+s)));
        this.hands=Object.fromEntries(ids.map(id=>[id,[]]));deck.forEach((c,i)=>this.hands[ids[i%n]].push(c));
        this.pile=[];p.moves=0;p.turn=pick(ids);this.phase("play",35,[p.turn]);break;
      }
    }
  }
  fresh(list){
    const item=pick(list.filter(x=>x!==this.last));this.last=item;return item;
  }
  fuseTurn(){this.phase("hot",Math.max(.001,(this.boom-Date.now())/1000),[this.pub.turn],this.pub.chain.length?"pass":"hot")}
  bid(){this.pub.lot=this.pub.history.length+1;this.phase("bid",25,this.ids)}
  unique(){this.pub.topic=this.themes[this.pub.lap++];this.phase("write",32,this.alive)}
  nightfall(){
    this.pub.day++;this.personal={};
    this.phase("night",35,this.alive.filter(id=>id===this.traitor||id===this.doctor||id===this.detective));
  }
  book(id){return (this.ids.indexOf(id)-this.pub.step+this.ids.length*2)%this.ids.length}
  finish(winners,title,detail,cue="win",points=3){
    const p=this.pub;
    for(const id of this.ids){
      if(winners.includes(id))this.delta[id]+=points;
      const s=this.room.members.get(id)?.points;if(!s)continue;
      s.score+=this.delta[id];s.played++;if(winners.includes(id))s.wins++;
      if(this.game==="fib"&&id===this.odd&&winners.includes(id))s.sneak++;
      if(this.game==="fib"&&p.accused===id&&id!==this.odd)s.goat++;
      if(this.game==="pact"&&p.traitors.includes(id))s.betray++;
    }
    this.result={winners,title,detail,delta:this.delta};this.phase("end",0,[],cue);
  }
  command(m,d){
    if(!this.active||d.cmd!=="nightAct"||d.seq!==this.seq)return false;
    const host=m===this.room.owner,id=m.id,p=this.pub,k=this.key;
    if(host&&d.op==="lobby"){this.stop();return true}
    if(host&&d.op==="again"&&k==="end"&&this.ids.every(i=>this.online(i))){this.reset();return true}
    if(host&&d.op==="skip"&&["talk","day","gallery","auction","between","challenge"].includes(k)){this.advance();return true}
    if(this.deadline&&this.deadline<=Date.now()){this.advance();return true}
    if(this.game==="alibi"&&k!=="vote"){
      if(host&&d.op==="skip"&&["brief","trail","twist"].includes(k)){this.advance();return true}
      return alibi.action(this,id,d,host);
    }
    if(d.op!=="send"||!this.expected.includes(id)||Object.hasOwn(this.answers,id))return false;
    let v=d.value;
    if(k==="hot"){
      const answer=line(v?.text,40),target=v?.target;
      if(!norm(answer)||target===id||!this.ids.includes(target)||!this.room.members.get(target)?.ws||p.chain.some(t=>norm(t.text)===norm(answer)))return false;
      p.chain.push({id,text:answer});p.turn=target;this.fuseTurn();return true;
    }
    if(k==="race"){
      if(line(v).replace(/\s/g,"")!==this.sentence.replace(/\s/g,""))return false;
      this.finish([id],"นิ้วติดเทอร์โบ",this.name(id)+" พิมพ์ถูกใน "+((Date.now()-this.started)/1000).toFixed(2)+" วิ");return true;
    }
    if(k==="play"||k==="doubt")return this.cards(v);
    if(["ask","seed","guess","charge","defend","plea","write"].includes(k)){
      v=line(v,k==="write"?38:80);if(!norm(v))return false;
    }else if(k==="draw"){if(!validDrawing(v))return false}
    else if(k==="deal"){if(!Number.isInteger(v)||v<0||v>(p.pair.includes(id)?1:3))return false}
    else if(k==="bid"){if(!Number.isSafeInteger(v)||v<0||v>p.cash[id])return false}
    else if(k==="vote"&&this.game==="court"){if(!["yes","no"].includes(v))return false}
    else if(k==="night"||k==="vote"){
      if(!this.alive.includes(v)||v===id&&!(k==="night"&&id===this.doctor))return false;
    }else return false;
    this.answers[id]=v;
    if(this.expected.every(i=>Object.hasOwn(this.answers,i)))this.advance();
    return true;
  }
  advance(){
    const a=this.answers,k=this.key,p=this.pub,ids=this.ids,nm=id=>this.name(id);
    const vote=voteBox(k==="vote"?a:{});
    switch(this.game){
      case "alibi":alibi.advance(this,vote);return;
      case "fib":{
        if(k==="ask"){p.replies=a;p.question=this.pair[0];this.phase("talk",30);return}
        if(k==="talk"){this.phase("vote",25,ids);return}
        p.accused=vote.top.length===1?vote.top[0]:null;p.tally=vote.tally;p.odd=this.odd;p.alt=this.pair[1];
        const found=p.accused===this.odd;
        const winners=found?ids.filter(id=>a[id]===this.odd):[this.odd];
        this.finish(winners,found?"จับโป๊ะได้แล้ว":"รอดเฉยเลย",nm(this.odd)+" ได้โจทย์ “"+p.alt+"”"+(!p.accused?" · เสียงไม่ขาด จึงรอด":""),found?"win":"lose",found?2:4);return;
      }
      case "fuse":
        this.finish(ids.filter(id=>id!==p.turn),"ตู้ม! "+nm(p.turn),"ส่งต่อได้ "+p.chain.length+" ครั้ง · คนที่รอดได้คนละ 1 แต้ม","win",1);return;
      case "ink":{
        if(k==="gallery"){
          if(++p.page<this.books.length){this.phase("gallery",12,[],"");return}
          p.page=0;this.phase("vote",35,ids);return;
        }
        if(k==="vote"){
          p.tally=vote.tally;
          for(const id of vote.top){
            const artists=new Set(this.books[ids.indexOf(id)].filter(s=>s.draw&&s.value).map(s=>s.id));
            for(const artist of artists)this.delta[artist]++;
          }
          this.finish(vote.top,vote.top.length?"เพี้ยนได้ใจ":"ไม่มีคนโหวต","เจ้าของเรื่องชนะได้ 3 แต้ม คนวาดในเรื่องชนะได้อีก 1 แต้ม");return;
        }
        for(const id of ids)this.books[this.book(id)].push({id,draw:k==="draw",value:a[id]||""});
        if(++p.step===p.steps){p.page=0;this.phase("gallery",12);return}
        const draw=p.step%2===1;this.phase(draw?"draw":"guess",draw?70:40,ids);return;
      }
      case "village":{
        if(k==="day"){this.phase("vote",35,this.alive);return}
        let out=null;
        if(k==="night"){
          const target=a[this.traitor],check=a[this.detective];
          if(target&&target!==a[this.doctor])out=target;
          if(check)this.personal[this.detective]=nm(check)+(check===this.traitor?" คือคนทรยศ":" อยู่ฝ่ายชาวบ้าน");
          p.events.push("คืน "+p.day+" · "+(out?nm(out)+" ออกจากหมู่บ้าน":"ทุกคนปลอดภัย"));
        }else{
          if(vote.top.length===1)out=vote.top[0];
          p.events.push("มติ "+p.day+" · "+(out?"ให้ "+nm(out)+" ออก":"คะแนนไม่ขาด ไม่มีคนออก"));
        }
        if(out)this.alive=this.alive.filter(id=>id!==out);
        const caught=!this.alive.includes(this.traitor);
        if(caught||this.alive.length<=2||p.day>=6&&k==="vote"){
          p.roles=this.roles;
          this.finish(caught?ids.filter(id=>id!==this.traitor):[this.traitor],caught?"หมู่บ้านรอดแล้ว":"คนทรยศรอดตัว",nm(this.traitor)+" คือคนทรยศ",caught?"win":"lose",caught?3:6);return;
        }
        if(k==="night")this.phase("day",45);else this.nightfall();
        return;
      }
      case "pact":{
        const [x,y]=p.pair;
        if(a[x]==null||a[y]==null){
          p.traitors=[];this.finish([],"ไม่ครบคู่","หมดเวลาก่อนทั้งคู่ตัดสินใจ รอบนี้ไม่นับคะแนน","",0);return;
        }
        const index=a[x]+2*a[y];p.traitors=p.pair.filter(i=>a[i]);p.picks=a;
        const winners=index===3?[]:index===0?[x,y]:index===1?[x]:[y];
        for(const id of ids)if(!p.pair.includes(id)&&a[id]===index)this.delta[id]++;
        this.finish(winners,["ไว้ใจกันได้",nm(x)+" หักหลัง",nm(y)+" หักหลัง","หักหลังคู่"][index],"คนทายใจถูกได้ 1 แต้ม",["win","steal","steal","lose"][index],index?4:2);return;
      }
      case "court":{
        if(k!=="vote"){
          const who=p.roles[p.lines.length];p.lines.push({id:who,text:a[who]||"หมดเวลา"});
          if(k==="plea")this.phase("vote",25,ids.length===3?ids:ids.filter(i=>!p.roles.includes(i)));
          else this.phase(k==="charge"?"defend":"plea",35,[p.roles[p.lines.length]]);
          return;
        }
        const yes=vote.tally.yes||0,no=vote.tally.no||0;p.tally={yes,no};
        this.finish(yes>no?[p.roles[0]]:p.roles.slice(1),yes>no?"ผิดจริง!":"ยกฟ้อง","ผิด "+yes+" · ไม่ผิด "+no+" · เสมอยกฟ้อง");this.cue=yes>no?"lose":"win";return;
      }
      case "keys":
        if(k==="ready"){p.text=this.sentence;this.started=Date.now();this.phase("race",40,ids);return}
        this.finish([],"หมดเวลา","ไม่มีใครพิมพ์ถูกทันเวลา","lose");return;
      case "box":{
        if(k==="auction"){
          if(p.lot<5){this.bid();return}
          const rich=top(p.cash);
          this.finish(rich,"เศรษฐีประจำวง",rich.map(nm).join(" + ")+" · "+p.cash[rich[0]]+" เหรียญ","win",5);return;
        }
        const bid=Math.max(0,...Object.values(a)),buyer=bid?pick(top(a)):null;
        const [item,value]=this.boxes[p.lot-1];
        if(buyer)p.cash[buyer]=Math.max(0,p.cash[buyer]-bid+value);
        p.history.push({lot:p.lot,bids:a,buyer,bid,item,value});
        this.phase("auction",8,[],buyer?(value>0?"prize":"curse"):"pass");return;
      }
      case "unique":{
        if(k==="between"){this.unique();return}
        const groups=new Map(),survive=[];
        for(const id of this.alive)if(a[id]){
          const key=norm(a[id]);groups.set(key,1+(groups.get(key)||0));
        }
        for(const id of this.alive)if(a[id]&&groups.get(norm(a[id]))===1)survive.push(id);
        p.replies=this.alive.map(id=>({id,text:a[id]||"หมดเวลา",safe:survive.includes(id)}));
        const clean=survive.length===this.alive.length;
        if(survive.length||p.lap===5)this.alive=survive;
        if(this.alive.length<=1||p.lap===5){
          this.finish(this.alive,this.alive.length?"คิดต่าง รอดตัว":"ชนกันยกวง","ผ่าน "+p.lap+" รอบ",this.alive.length?"win":"lose");return;
        }
        this.phase("between",8,[],clean?"clean":survive.length?"round":"again");return;
      }
      case "bluff":
        if(k==="play")this.cards({cards:[this.hands[p.turn][0]],rank:this.hands[p.turn][0][0]});
        else if(k==="doubt")this.cards("trust");
        else this.nextPlay();
        return;
    }
  }
  nextPlay(){
    const p=this.pub;
    if(p.moves>=100){
      const short=Math.min(...this.ids.map(i=>this.hands[i].length));
      this.finish(this.ids.filter(i=>this.hands[i].length===short),"ครบ 100 ตา","ไพ่น้อยที่สุดชนะ","");return;
    }
    this.phase("play",35,[p.turn]);
  }
  cards(v){
    const p=this.pub,id=p.turn,hand=this.hands[id];
    if(this.key==="play"){
      const list=v?.cards;
      if(typeof v?.rank!=="string"||v.rank.length!==1||!ranks.includes(v.rank)||!Array.isArray(list)||
        !list.length||list.length>4||new Set(list).size!==list.length||list.some(c=>!hand.includes(c)))return false;
      p.moves++;p.claim={id,rank:v.rank,count:list.length};p.check=null;
      this.lastCards=list.slice();this.hands[id]=hand.filter(c=>!list.includes(c));this.pile.push(...list);
      p.turn=this.ids[(this.ids.indexOf(id)+1)%this.ids.length];this.phase("doubt",18,[p.turn]);return true;
    }
    if(!["trust","call"].includes(v))return false;
    const prev=p.claim.id;
    if(v==="call"){
      const lied=this.lastCards.some(c=>c[0]!==p.claim.rank),loser=lied?prev:id;
      p.check={lied,loser,cards:this.lastCards,count:this.pile.length};
      this.hands[loser].push(...this.pile);this.pile=[];
      p.turn=lied?id:prev;
    }
    if(!this.hands[prev].length)this.finish([prev],"ไพ่หมดมือ",this.name(prev)+" ผ่านด่านสุดท้าย");
    else if(v==="call")this.phase("challenge",6,[],p.check.lied?"caught":"honest");
    else this.nextPlay();
    return true;
  }
  view(id){
    const ids=this.ids,p=this.pub,k=this.key,playing=ids.includes(id);
    const mine={can:this.expected.includes(id)&&!Object.hasOwn(this.answers,id),sent:Object.hasOwn(this.answers,id)};
    if(playing){
      if(this.game==="alibi"&&!this.result)Object.assign(mine,this.personal[id]);
      if(k==="ask")mine.question=this.pair[id===this.odd?1:0];
      if(this.game==="village"){
        mine.role=this.roles[id];mine.investigation=this.personal[id];
      }
      if(k==="draw"||k==="guess")mine.previous=this.books[this.book(id)].at(-1);
      if(this.game==="bluff")mine.cards=this.hands[id];
    }
    const extra={};
    if(this.game==="ink"&&k==="gallery")extra.pages=[this.books[p.page]];
    if(this.game==="ink"&&(k==="vote"||k==="end"))extra.pages=this.books;
    if(this.game==="bluff"){
      extra.counts=Object.fromEntries(ids.map(i=>[i,this.hands[i].length]));extra.pile=this.pile.length;
    }
    return {night:true,game:this.game,round:this.round,seq:this.seq,rev:this.rev,key:k,cue:this.cue,ids,alive:this.alive,
      names:Object.fromEntries(ids.map(i=>[i,this.name(i)])),...(this.bots.size?{bots:[...this.bots]}:{}),offline:ids.filter(i=>!this.online(i)),
      playing,mine,p:{...p,...extra},result:this.result,score:standings(this.room),
      remaining:this.game!=="fuse"&&this.deadline?Math.max(0,this.deadline-Date.now()):null,
      progress:k==="night"||this.game==="fuse"?null:[Object.keys(this.answers).length,this.expected.length]};
  }
}
if(typeof module!=="undefined")module.exports={Night,standings};
else Object.assign(globalThis.WLPhone,{Night,standings});
