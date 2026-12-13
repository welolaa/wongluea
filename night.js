// One public screen and one private control surface per participant.
// A view contains only information the receiving player is allowed to see.
"use strict";
window.WLNight=function({mp,esc,box,load,save,say,stop,tone,clip,callName,motion,hideGif,guide}){

  const $=id=>document.getElementById(id), find=id=>WL_NIGHT.find(g=>g.id===id);
  let last="",lastSound="",on=false,voice=false,privateOpen=false,draw=null,selected=[];
  let jokes=load("wl-night-jokes",true)!==false;
  const current=()=>mp.room?.table?.night?mp.room.table:null;
  const me=()=>mp.me, name=(s,id)=>esc(s.names[id]||"เพื่อน");
  function btn(action,label,value="",css="",disabled=false){
    return '<button type="button" class="ngBtn '+css+'" data-ng="'+action+'" data-value="'+esc(String(value))+'"'+(disabled?" disabled":"")+'>'+label+'</button>';
  }
  function start(id){
    const g=find(id);if(!g||!mp.host)return;
    const players=mp.room.peers().filter(m=>m.presence?.nm&&m.presence.c===mp.code);
    const bluff=id==="bluff";
    const botsPicker=bluff?'<label>เพิ่มบอท <select name="bots">'+[0,1,2,3,4,5].map(n=>'<option value="'+n+'">'+(n?n+' ตัว':'ไม่เพิ่ม')+'</option>').join("")+'</select></label>':"";

    const setup=id==="alibi"?'<div class="abSetup">'+siteImgCover+'<label>เวลาคุยรวมสองช่วง<select name="minutes"><option value="2">2 นาที</option><option value="4" selected>4 นาที</option><option value="6">6 นาที</option></select></label></div>':"";
    box("night",g.icon+" "+g.t,setup+'<p>'+g.rule+'</p><div class="coachRow"><button type="button" class="guideLink" data-guide="'+id+'">อ่านหรือฟังกติกา</button>'+botsPicker+'</div><p class="hint">เลือกผู้เล่น'+(bluff?'รวมบอท':'')+' '+g.min+'–'+(g.max||12)+' คน ถ้าใช้ทีวีเป็นจอกลาง ให้เอาเครื่องหมายถูกออกจากชื่อทีวี คนที่เข้าทีหลังจะดูได้อย่างเดียว</p>'+
      '<div class="lmSelect">'+players.map((m,i)=>'<label><input name="player" type="checkbox" value="'+esc(m.peer)+'" '+(i<(g.max||12)?'checked':'')+'><span>'+esc(m.presence.nm)+(m.sameTab?' · คุณ':'')+'</span></label>').join("")+'</div>'+
      '<button type="submit" class="lmBtn hot" id="ngGo">เริ่มเกม</button>',fd=>{
        const ids=fd.getAll("player"),bots=bluff?+fd.get("bots"):0;
        if(bluff&&!ids.length)return "เลือกผู้เล่นจริงอย่างน้อยหนึ่งคน";
        if(ids.length+bots<g.min||ids.length+bots>(g.max||12))return (bluff?"เลือกผู้เล่นรวมบอท ":"เลือกผู้เล่น ")+g.min+"–"+(g.max||12)+" คน";
        mp.room.play("nightStart",{game:id,players:ids,...(bots?{bots}:{}),...(id==="alibi"?{minutes:+fd.get("minutes")}:{})});
      });
  }
  function board(rows){
    if(!rows.length)return '<p class="hint">เล่นเกมปาร์ตี้ให้จบรอบก่อน แล้วมาดูคะแนนที่นี่</p>';
    const awards=[["score","เจ้าวง"],["sneak","จอมตอแหล"],["betray","เพื่อนที่ไว้ใจไม่ได้"],["goat","แพะรับบาป"]].map(([key,title])=>{
      const best=Math.max(...rows.map(r=>r[key]));
      return best?'<div><small>'+title+'</small><b>'+rows.filter(r=>r[key]===best).map(r=>esc(r.name)).join(" + ")+' · '+best+'</b></div>':"";
    }).join("");
    return '<section class="ngAwards">'+awards+'</section><div class="ngList">'+rows.map((r,i)=>'<div><b>'+(i+1)+'. '+esc(r.name)+'</b><span>ชนะ '+r.wins+' / '+r.played+' รอบ</span><strong>'+r.score+' แต้ม</strong></div>').join("")+'</div>';
  }
  function scores(){
    box("night","คะแนนคืนนี้",board(current()?.score||mp.room?.nightScores||[])+
      '<p class="hint">สะสมจาก '+WL_NIGHT.length+' เกมในห้องนี้ จนออกจากห้องหรือปิดห้อง</p><a class="ngCredit" href="reactions/credits.html" target="_blank" rel="noopener">เครดิตภาพและเสียง</a>');
  }
  function send(value,op="send"){
    const s=current();if(!s||!mp.room.connected())return;
    mp.room.play("nightAct",{op,seq:s.seq,value});
  }
  function submit(label="ส่งคำตอบ",hint="พิมพ์ที่นี่",max=80){
    return '<form id="ngForm"><input id="ngText" maxlength="'+max+'" required autocomplete="off" enterkeyhint="send" placeholder="'+hint+'" aria-label="'+hint+'"><button type="submit" class="ngBtn ngHot">'+label+'</button></form>';
  }
  const title=(small,text)=>'<div class="ngTitle"><small>'+small+'</small><h2>'+text+'</h2></div>';
  const choice=(s,ids=s.alive.filter(i=>i!==me()),action="pick")=>'<div class="ngGrid">'+ids.map(i=>btn(action,name(s,i),i,"ngOption")).join("")+'</div>';
  const wait=(s,copy="รอเพื่อนส่งคำตอบ")=>'<div class="ngWait">'+(!s.playing?"จอกลาง · "+copy:s.mine.sent?"✓ ส่งแล้ว · "+copy:copy)+'</div>';
  const list=rows=>'<div class="ngList">'+rows.map(t=>'<div>'+t+'</div>').join("")+'</div>';
  const face=c=>(c[0]==="T"?"10":c[0])+"♠♥♦♣"["shdc".indexOf(c[1])];
  const chip=c=>'<strong class="ngCard '+("hd".includes(c[1])?"red":"")+'">'+face(c)+'</strong>';
  const prompt=t=>'<div class="ngQuote">'+esc(t)+'</div>';
  const secret=(t,label="แตะดูข้อมูลลับ")=>'<div class="ngSecret">'+btn("peek",label,"", "ngPeek")+'<div id="ngHidden" hidden>'+t+'</div></div>';
  const tag=(s,id)=>s.offline.includes(id)?" · หลุดชั่วคราว":id===me()?" · คุณ":"";
  function inkBook(s,book){
    return '<div class="ngBook">'+book.map(row=>'<article><small>'+name(s,row.id)+'</small>'+
      (!row.value?"ข้าม":row.draw?'<canvas width="480" height="320" data-art="'+esc(row.value)+'"></canvas>':'<b>'+esc(row.value)+'</b>')+'</article>').join("")+'</div>';
  }
  function drawing(){
    return '<div class="ngSketch"><canvas id="ngCanvas" width="480" height="320" aria-label="กระดานวาดภาพ"></canvas><div class="ngColors">'+
      palette.map((color,i)=>btn("ink",'<i style="background:'+color+'"></i>',i,"ngSwatch")).join("")+
      btn("undo","เลิกทำ")+'</div><div class="ngRow"><small id="ngLeft"></small>'+btn("draw","ส่งรูป","","ngHot")+'</div></div>';
  }
  // The full atlas is public. Only the server associates a place with this round.
  const siteImg=i=>'<img src="places/'+i+'.webp" alt="" width="600" height="400">';
  function atlas(s,guess){
    const allow=guess&&s.mine.agent&&["trail","twist"].includes(s.key);
    const tiles=WL_PLACES.map((t,i)=>{
      const art=siteImg(i)+'<b>'+esc(t)+'</b>';
      return allow?'<label><input type="radio" value="'+i+'" name="where"><span>'+art+'</span></label>':'<div>'+art+'</div>';
    }).join("");
    box("night",allow?"เดาได้ครั้งเดียว":"เลือกจาก 30 สถานที่",
      '<div id="abAtlas">'+tiles+'</div>'+(allow?'<div class="abConfirm"><small>เดาถูกชนะทันที เดาผิดคนในชนะ</small><button type="submit" class="lmBtn hot" id="abSend" disabled>เลือกสถานที่ก่อน</button></div>':""),
      fd=>{
        if(!allow||s.seq!==current()?.seq||!fd.has("where"))return;
        send(Number(fd.get("where")),"locate");
      });
    if(allow)$("abAtlas").onchange=e=>{
      $("abSend").disabled=false;
      $("abSend").textContent="ยืนยันว่าเป็น"+WL_PLACES[+e.target.value];
    };
  }
  function interview(s){
    const p=s.p;
    if(s.key==="trail")return WL_INTERVIEW[(p.offset+p.turn)%WL_INTERVIEW.length];
    if(p.turn===p.switchAt)return p.twist;
    return WL_FOLLOWUP[(p.offset+p.turn-p.switchAt-1)%WL_FOLLOWUP.length];
  }
  function caseFile(s){
    const {key:k,p,mine:m}=s,talking=k==="trail"||k==="twist";
    const photo=i=>'<figure class="abPhoto">'+siteImg(i)+'<figcaption>'+esc(WL_PLACES[i])+'</figcaption></figure>';
    if(s.result){
      return '<section class="abReveal">'+photo(p.place)+'<div><div class="abAgent">สายลับคือ '+name(s,p.agent)+'</div>'+
        list(s.ids.map(id=>'<b>'+name(s,id)+'</b><span>'+esc(p.roles[id])+'</span>'+(p.tally?'<em>'+(p.tally[id]||0)+' เสียง</em>':"")))+'</div></section>';
    }
    let body="";
    if(k==="brief"){
      body+=title("ภารกิจลับ · "+p.minutes+" นาที","เปิดดูบทให้พ้นสายตาเพื่อน");
    }else if(talking){
      const a=p.order[p.turn%s.ids.length],b=p.order[(p.turn+1)%s.ids.length];
      const canPass=mp.host||a===me();
      body+='<section class="abTalk"><small>'+(k==="trail"?"ช่วง 1 / 2 · ถามตามบท":"ช่วง 2 / 2 · เหตุป่วน")+'</small>'+
        '<div class="abPair"><strong class="'+(a===me()?'abYou':'')+'">'+name(s,a)+'</strong><span>ถาม →</span><strong class="'+(b===me()?'abYou':'')+'">'+name(s,b)+'</strong></div>'+
        '<div class="abMeter" aria-hidden="true"><i id="abTime"></i></div>'+
        (k==="twist"&&p.turn!==p.switchAt?'<small>'+esc(p.twist)+'</small>':"")+
        '<p>'+esc(interview(s))+'</p>'+
        (s.playing?'<small>'+(a===me()?"ตาคุณถาม · ใช้คำถามนี้หรือคิดเองก็ได้":b===me()?"ตาคุณตอบ · อย่าหลุดชื่อสถานที่":"ฟังดี ๆ ใครตอบไม่เข้ากับที่นี่?")+'</small>':"")+
        (canPass?btn("passMic","ส่งไมค์ให้ "+name(s,b),p.turn,"ngHot"):'<small>เมื่อตอบจบ ให้คนถามกดส่งไมค์</small>')+'</section>';
    }else if(k==="vote"){
      body+=title("ลงคะแนนลับ · เลือกได้ครั้งเดียว","ใครคือสายลับ?")+(m.can?choice(s):wait(s,"รอผลโหวต"));
    }
    if(s.playing){
      const card=m.agent?'<div class="abCovert">'+siteImgCover+'<b>คุณคือสายลับ</b><p>คุณไม่รู้ว่าอยู่ที่ไหน ฟังคำใบ้แล้วสวมบทให้เนียน</p>'+
        (talking?btn("locate","เลือกสถานที่เพื่อทาย","","ngHot"):k==="brief"?"เริ่มคุยแล้วจะเดาได้ครั้งเดียว":"หมดเวลาเดาแล้ว")+'</div>':
        photo(m.place)+'<div class="abRole"><small>บทของคุณ</small><b>'+esc(m.role)+'</b><p>'+esc(m.note)+'</p></div>';
      body+=secret(card,talking?"ดูบทลับ / เดาสถานที่":"แตะดูบทลับ");
      if(k==="brief")body+=m.sent?wait(s,"รอเพื่อนดูบท"):btn("pick","จำบทแล้ว พร้อมเล่น","ready","ngHot");
    }else if(k==="brief")body+='<div class="abLobby">'+siteImgCover+'<p>จอกลาง · รอผู้เล่นเปิดดูบทบนมือถือ</p></div>';
    return body+btn("atlas","ดูภาพทั้ง 30 สถานที่","","abMap");
  }
  const siteImgCover='<img src="covers/alibi.webp" alt="" width="600" height="400">';
  function content(s){
    const {key:k,p,mine:m,ids,game}=s,can=m.can,end=k==="end",user=me();
    let h="";
    switch(game){
      case "alibi":return caseFile(s);
      case "fib":
        if(k==="ask")return title("แอบอ่านคำถาม แล้วพิมพ์คำตอบ","ใครได้คำถามต่างจากเพื่อน?")+(can?secret(prompt(m.question))+submit() :wait(s));
        h=title(end?"คำถามของคนส่วนใหญ่":"โจทย์หลัก · เปิดคำตอบ",esc(p.question));
        h+=list(ids.map(i=>'<b>'+name(s,i)+(end&&p.odd===i?" 🎭":"")+'</b><span>'+esc(p.replies[i]||"ไม่ตอบ")+'</span>'+(end?'<em>'+(p.tally[i]||0)+' เสียง</em>':"")));
        if(k==="talk")return h+prompt("คุยกันก่อนโหวต ใครน่าจะได้คำถามต่างจากเพื่อน?");
        return h+(end?"":can?title("โหวตลับ","ใครได้โจทย์ต่าง?")+choice(s):wait(s,"รอผลโหวต"));
      case "fuse":
        h=title(end?"ระเบิดแล้ว":"หมวด · "+esc(p.topic),name(s,p.turn)+(end?" รับเต็ม ๆ":" ถือระเบิด"))+
          '<div class="ngBomb" aria-hidden="true">'+(end?"💥":"💣")+'</div>';
        if(!end)h+=can?'<input id="ngText" maxlength="40" placeholder="พิมพ์คำใหม่ แล้วแตะชื่อเพื่อน" autocomplete="off" aria-label="คำตอบ">'+choice(s,ids.filter(i=>i!==user&&!s.offline.includes(i)),"pass"):wait(s,"รอลุ้นว่าใครจะได้รับ");
        return h+list(p.chain.slice(-5).reverse().map(t=>'<b>'+name(s,t.id)+'</b><span>'+esc(t.text)+'</span>'));
      case "ink":
        if(k==="gallery")return title("เรื่องที่ "+(p.page+1)+" / "+ids.length,"จากประโยคแรกกลายเป็นอะไร?")+inkBook(s,p.pages[0]);
        if(k==="vote"||end)return title("รวมผลงาน",end?"ผลงานทั้งวง":"โหวตเรื่องที่เพี้ยนที่สุด")+
          (can?"":end?"":wait(s,"รอผลโหวต"))+p.pages.map((chain,i)=>'<details class="ngChain" '+(i===0?"open":"")+'><summary>เรื่องของ '+name(s,ids[i])+(end?" · "+(p.tally[ids[i]]||0)+" เสียง":"")+'</summary>'+inkBook(s,chain)+
          (can&&user!==ids[i]?btn("pick","โหวตเรื่องนี้",ids[i],"ngHot"):"")+'</details>').join("");
        h=title("ขั้น "+(p.step+1)+" / "+p.steps,({seed:"แต่งประโยคตั้งต้น",draw:"วาดตามประโยค",guess:"รูปนี้คืออะไร?"})[k]);
        if(!can)return h+wait(s);
        if(m.previous)h+=!m.previous.value?prompt("เพื่อนส่งไม่ทัน ลองคิดต่อเองได้เลย"):m.previous.draw?
          '<canvas class="ngPicture" width="480" height="320" data-art="'+esc(m.previous.value)+'"></canvas>':prompt(m.previous.value);
        return h+(k==="draw"?drawing():submit("ส่งต่อ",k==="seed"?"เช่น แมวขี่ช้างไปตลาด":"เดามาเลย"));
      case "village":{
        h=title((k==="night"?"คืน":"วัน")+"ที่ "+p.day+" · เหลือ "+s.alive.length+" คน",end?"เปิดบทบาท":k==="night"?"🌙 หมู่บ้านหลับแล้ว":k==="day"?"ตามหาคนทรยศ":"โหวตคนออก");
        if(end)return h+list(ids.map(i=>'<b>'+name(s,i)+'</b><span>'+esc(p.roles[i])+'</span>'))+list(p.events.map(esc));
        if(m.role){
          const text=m.role==="คนทรยศ"?"เลือกคนออกจากหมู่บ้าน":m.role==="หมอ"?"เลือกคนที่จะช่วย เลือกตัวเองได้":m.role==="นักสืบ"?"เลือกเพื่อน 1 คนเพื่อดูว่าอยู่ฝ่ายไหน":"พักผ่อน รอให้ถึงเช้า";
          h+=secret(prompt(m.role)+(m.investigation?prompt(m.investigation):"")+(k==="night"&&can?'<p>'+text+'</p>'+choice(s,s.alive.filter(i=>i!==user||m.role==="หมอ")):""));
        }
        if(k==="vote"&&can)h+=choice(s);
        else if(k==="night")h+=wait(s,s.alive.includes(user)?"รอให้ถึงตอนเช้า":"นั่งชมจากนอกหมู่บ้าน");
        else h+=prompt(s.alive.map(i=>s.names[i]).join(" · "));
        return h+list(p.events.slice(-4).reverse().map(esc));
      }
      case "pact":{
        const [x,y]=p.pair,player=p.pair.includes(user);
        h=title(end?"เปิดคำตอบ":player?"เลือกให้ดี เพื่อนกำลังมองอยู่":"ทายใจคู่นี้",name(s,x)+" × "+name(s,y));
        if(end&&p.picks)return h+list(p.pair.map(i=>'<b>'+name(s,i)+'</b><span>'+(p.picks[i]?"💔 หักหลัง":"🤝 จับมือ")+'</span>'));
        if(!can)return h+(end?"":wait(s,"รอเปิดพร้อมกัน"));
        const options=player?["🤝 จับมือ","💔 หักหลัง"]:["จับมือทั้งคู่",name(s,x)+" หักหลัง",name(s,y)+" หักหลัง","หักหลังทั้งคู่"];
        return h+'<div class="ngGrid">'+options.map((t,i)=>btn("num",t,i,"ngOption")).join("")+'</div>'+prompt(find(game).rule);
      }
      case "court":{
        const roles=["อัยการ","ทนาย","จำเลย"],i=p.lines.length;
        h=title("จำเลย · "+name(s,p.roles[2]),esc(p.case))+list(p.lines.map((row,j)=>'<b>'+roles[j]+' · '+name(s,row.id)+'</b><span>'+esc(row.text)+'</span>'));
        if(end)return h;
        if(k==="vote")return h+(can?'<div class="ngGrid">'+btn("pick","ผิดจริง","yes","ngOption")+btn("pick","ยกฟ้อง","no","ngOption")+'</div>':wait(s,"รอลูกขุนตัดสิน"));
        h+=title("ถึงตาพูดหรือพิมพ์",roles[i]+" · "+name(s,p.roles[i]));
        return h+(can?submit("แถลง","คำแถลงสั้น ๆ")+btn("pick","พูดจบแล้ว ไปต่อ","แถลงด้วยวาจา"):wait(s,"ฟังคำแถลงก่อน"));
      }
      case "keys":
        if(k==="ready")return title("ปุ่มคำจะสลับที่ทุกครั้งที่แตะ","เตรียมนิ้วให้พร้อม");
        h=title("พิมพ์หรือแตะคำตามนี้ แล้วกดส่ง",esc(p.text));
        return h+(can?submit("ส่ง","เว้นวรรคหรือไม่ก็ได้")+'<div id="ngKeys" class="ngWords"></div>'+btn("erase","ลบคำล่าสุด"):"");
      case "box":{
        h=title("กล่อง "+p.lot+" / 5",k==="bid"?"🎁 จะเสนอราคากี่เหรียญ?":end?"สรุปการประมูล":"เปิดกล่องแล้ว");
        if(can)h+='<form id="ngForm"><input id="ngText" type="number" min="0" step="1" max="'+p.cash[user]+'" required inputmode="numeric" placeholder="สูงสุด '+p.cash[user]+'" aria-label="ราคาเสนอ"><button class="ngBtn ngHot">เสนอราคา</button></form>'+btn("num","ผ่านกล่องนี้",0);
        else if(k==="bid")h+=wait(s,"รอเปิดราคา");
        const last=p.history.at(-1);
        if(last&&k!=="bid")h+=prompt((last.buyer?s.names[last.buyer]+" จ่าย "+last.bid+" เหรียญ":"ไม่มีคนซื้อ")+" · "+last.item+" "+(last.value>0?"+":"")+last.value);
        return h+list(ids.slice().sort((a,b)=>p.cash[b]-p.cash[a]).map(i=>'<b>'+name(s,i)+'</b>'+(k!=="bid"?'<span>เสนอ '+(last.bids[i]||0)+'</span>':"")+'<em>'+p.cash[i]+' เหรียญ</em>'));
      }
      case "unique":
        h=title("รอบ "+p.lap+" / 5 · เหลือ "+s.alive.length+" คน",esc(p.topic));
        if(k==="write")return h+(can?submit("ส่ง","พิมพ์คำในหมวดนี้ให้ไม่ซ้ำ",38):wait(s,s.alive.includes(user)?"รอเพื่อนตอบ":"ตกรอบแล้ว ลุ้นเพื่อนต่อ"));
        if(!end&&s.cue==="again")h+=prompt("รอบนี้ไม่มีใครผ่าน ทุกคนในรอบนี้ได้ลองใหม่");
        return h+list(p.replies.map(r=>'<b>'+name(s,r.id)+'</b><span>'+esc(r.text)+'</span><em>'+(r.safe?"ผ่าน":!end&&s.cue==="again"?"ลองใหม่":"ตกรอบ")+'</em>'));
      case "bluff":{
        const claim=p.claim;
        h=title("ไพ่กองกลาง "+p.pile+" ใบ · ตา "+p.moves,end?"จบเกม":k==="challenge"?"เปิดไพ่พิสูจน์":name(s,p.turn)+(k==="play"?" ลงไพ่":" จะเชื่อไหม?"));
        if(claim&&k!=="play")h+=prompt(s.names[claim.id]+" อ้างว่าเป็น "+(claim.rank==="T"?"10":claim.rank)+" จำนวน "+claim.count+" ใบ");
        if(p.check)h+='<div class="ngWords">'+p.check.cards.map(chip).join("")+'</div>'+prompt((p.check.lied?"โกหก! ":"พูดจริง! ")+s.names[p.check.loser]+" เก็บ "+p.check.count+" ใบ");
        if(can&&k==="doubt")h+='<div class="ngGrid">'+btn("pick","เชื่อ","trust","ngOption")+btn("pick","จับโกหก","call","ngHot")+'</div>';
        if(m.cards&&!end)h+=secret('<div class="ngHand">'+m.cards.map(c=>btn("card",chip(c),c,"ngFace",!can||k!=="play")).join("")+'</div>'+
          (can&&k==="play"?'<div class="ngRow"><label>บอกว่าเป็นไพ่ <select id="ngRank">'+[..."A23456789TJQK"].map(r=>'<option value="'+r+'">'+(r==="T"?"10":r)+'</option>').join("")+'</select></label>'+btn("lay","ลงไพ่ (0)","","ngHot",true)+'</div>':""),can&&k==="play"?"ดูไพ่แล้วเลือก 1–4 ใบ":"ดูไพ่ในมือ");
        return h+list(ids.map(i=>'<b>'+name(s,i)+'</b><span>'+p.counts[i]+' ใบ</span>'));
      }
    }
    return h;
  }
  const palette=["#152238","#f34857","#2968ec","#13a779","#fc9d14","#9848df","#ffffff"];
  function paint(canvas,strokes){
    const c=canvas.getContext("2d");
    c.fillStyle="#fff";c.fillRect(0,0,480,320);c.lineJoin="round";c.lineCap="round";
    for(const stroke of strokes){
      const color=Number(stroke[0]);c.strokeStyle=palette[color];c.lineWidth=color===6?23:5;c.beginPath();
      for(let i=1;i+3<stroke.length;i+=4){
        const x=parseInt(stroke.slice(i,i+2),16)*480/255,y=parseInt(stroke.slice(i+2,i+4),16)*320/255;
        if(i===1)c.moveTo(x+.1,y);c.lineTo(x,y);
      }
      c.stroke();
    }
  }
  function sketch(draft){
    const cv=$("ngCanvas"),paths=draft?draft.split("."):[];
    let color=0,pointer=null;
    const hex=n=>Math.min(255,Math.max(0,Math.round(n*255))).toString(16).padStart(2,"0");
    function change(){
      paint(cv,paths);
      $("ngLeft").textContent="พื้นที่เหลือ "+Math.floor((4500-paths.join(".").length)/45)+"%";
    }
    function point(e){
      if(pointer!==e.pointerId||!paths.length)return;
      if(paths.join(".").length>4496)return feedback("พื้นที่วาดเต็มแล้ว กดเลิกทำหรือส่งรูปนี้");
      const r=cv.getBoundingClientRect(),xy=hex((e.clientX-r.left)/r.width)+hex((e.clientY-r.top)/r.height);
      if(paths.at(-1).length>1&&paths.at(-1).endsWith(xy))return;
      paths[paths.length-1]+=xy;change();
    }
    cv.onpointerdown=e=>{
      if(pointer!==null)return;
      if(paths.length>=110||paths.join(".").length>4494)return feedback("พื้นที่วาดเต็มแล้ว กดเลิกทำหรือส่งรูปนี้");
      pointer=e.pointerId;cv.setPointerCapture(pointer);paths.push(String(color));point(e);
    };
    cv.onpointermove=point;cv.onlostpointercapture=cv.onpointercancel=cv.onpointerup=e=>{if(e.pointerId===pointer)pointer=null};
    draw={undo(){pointer=null;paths.pop();change()},value:()=>paths.join("."),pick(i){
      color=i;document.querySelectorAll(".ngSwatch").forEach((b,j)=>{b.setAttribute("aria-label",["ดำ","แดง","น้ำเงิน","เขียว","ส้ม","ม่วง","ยางลบ"][j]);b.setAttribute("aria-pressed",String(j===i))});
    }};
    draw.pick(0);change();
  }
  function shuffleKeys(s){
    const words=s.p.text.split(" ");
    for(let i=words.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[words[i],words[j]]=[words[j],words[i]]}
    $("ngKeys").innerHTML=words.map(w=>btn("word",esc(w),w)).join("");
  }
  const hasAnswer=text=>!!text.replace(/[\p{P}\p{Z}\s\u200b-\u200f\ufeff]/gu,"");
  function feedback(msg){
    const note=$("ngNote");if(note)note.textContent=msg;
  }
  function secretFlip(){
    privateOpen=!privateOpen;$("ngHidden").hidden=!privateOpen;
    const peek=document.querySelector(".ngPeek");
    if(privateOpen)peek.dataset.label=peek.textContent;
    peek.textContent=privateOpen?"ซ่อนข้อมูลลับ":peek.dataset.label;
  }
  function play(s,e){
    const b=e.target.closest("[data-ng]");if(!b||b.disabled||s.seq!==current()?.seq)return;
    const op=b.dataset.ng,v=b.dataset.value;
    feedback("");
    if(op==="atlas"||op==="locate")atlas(s,op==="locate"||privateOpen);
    else if(op==="passMic")send(+v,"passMic");
    else if(op==="pick")send(v);
    else if(op==="num")send(+v);
    else if(op==="peek")secretFlip();
    else if(op==="pass"){
      if(!hasAnswer($("ngText").value))return feedback("พิมพ์คำในหมวดนี้ก่อนแตะชื่อเพื่อน");
      send({target:v,text:$("ngText").value});
    }else if(op==="word"){$("ngText").value=($("ngText").value+" "+v).trim();shuffleKeys(s)}
    else if(op==="erase")$("ngText").value=$("ngText").value.trim().split(" ").slice(0,-1).join(" ");
    else if(op==="ink")draw.pick(+v);
    else if(op==="undo")draw.undo();
    else if(op==="draw"){if(!draw.value())return feedback("วาดอย่างน้อยหนึ่งเส้นก่อนส่ง");send(draw.value())}
    else if(op==="card"){
      if(selected.includes(v))selected=selected.filter(c=>c!==v);
      else if(selected.length<4)selected.push(v);
      else return feedback("ลงได้ครั้งละไม่เกิน 4 ใบ แตะไพ่ที่เลือกไว้เพื่อเอาออก");
      b.setAttribute("aria-pressed",String(selected.includes(v)));
      const lay=document.querySelector('[data-ng="lay"]');lay.disabled=!selected.length;lay.textContent="ลงไพ่ ("+selected.length+")";
    }else if(op==="lay"&&selected.length)send({cards:selected,rank:$("ngRank").value});
    else if(op==="scores")scores();
    else if(op==="info")guide(s.game);
    else if(op==="sound"){
      voice=!voice;stop();b.textContent=voice?"พากย์เปิด":"เปิดพากย์";if(voice)audio(s,true);
    }else if(op==="fun"){
      jokes=!jokes;save("wl-night-jokes",jokes);stop();b.textContent=jokes?"มีมเปิด":"เปิดมีม";
      const meme=$("ngMeme")||document.querySelector(".ngAudience");if(meme)meme.hidden=!jokes;
    }else if(op==="wide"){
      const room=$("mpRoom");
      if(document.fullscreenElement===room)document.exitFullscreen().catch(()=>{});
      else if(room.requestFullscreen)room.requestFullscreen().catch(()=>feedback("เครื่องนี้ไม่รองรับเต็มจอ"));
    }else if(op==="lobby"&&s.key!=="end"){
      box("night","กลับไปเลือกเกม?",'<p>รอบนี้จะจบโดยไม่ให้คะแนน คะแนนรอบก่อนยังอยู่</p><button type="submit" class="lmBtn hot">กลับไปเลือกเกม</button>',()=>{if(current()?.seq===s.seq)send(null,"lobby")});
    }else if(["again","lobby","skip"].includes(op))send(null,op);
  }
  const memes={
    fib:[4,"โป๊ะแตกแล้วหนึ่ง"],fuse:[8,"ส่งช้าไปนิดเดียว"],ink:[3,"ศิลปะต้องใช้ใจมอง"],village:[0,"เนียนเหมือนเรียนมา"],
    pact:[6,"มิตรภาพราคาสี่แต้ม"],court:[9,"ศาลไม่รับมุกนี้"],keys:[10,"นิ้วไวกว่าเน็ต"],box:[7,"ขอบคุณที่ประมูล"],
    unique:[1,"คนละความคิด ชีวิตรอด"],bluff:[4,"เชื่อเพื่อนก็แบบนี้"]
  };
  function joke(s){
    if(s.key==="auction")return s.cue==="curse"?["cat","ซื้อกล่อง ได้ภาระ"]:s.cue==="prize"?[10,"คุ้มไหม ถามใจดู"]:[8,"ไม่มีใครสู้ราคา"];
    if(s.key==="challenge")return s.p.check.lied?[5,"จับได้คาหนังคาเขา"]:["cat","เก็บทั้งกองเลยเพื่อน"];
    if(s.key==="between")return s.cue==="clean"?null:[4,"ใจตรงกันเกินไป"];
    if(!s.result)return null;
    if(s.game==="alibi")return ["hit","escaped"].includes(s.cue)?[1,"งานนี้เนียนกริบ"]:[4,"แผนแตกแล้วหนึ่ง"];
    if(s.game==="pact")return s.cue==="win"?[1,"เพื่อนแท้มีอยู่จริง"]:s.cue==="lose"?["cat","สภาพเพื่อนรัก"]:[6,"มิตรภาพราคาสี่แต้ม"];
    if(s.game==="court"&&s.cue==="win")return [1,"หลักฐานไม่พอ"];
    if(s.game==="village"&&s.cue==="win")return [10,"หมู่บ้านรอดแล้ว"];
    if(s.game==="fib"&&s.cue==="lose")return [0,"เนียนจนเพื่อนงง"];
    if(s.game==="bluff")return [1,"มือว่างแล้วจ้า"];
    if(!s.result.winners.length)return ["cat","สภาพ…"];
    return memes[s.game];
  }
  function meme(s){
    const m=joke(s);if(!m||hideGif())return "";
    const file=m[0]==="cat"||!motion()?"night-cat.jpg":m[0]+".webp";
    return '<div id="ngMeme" '+(jokes?"":"hidden")+'><img src="reactions/'+file+'" alt=""><b>'+m[1]+'</b></div>';
  }
  function audio(s,replay=false){
    if(!voice||document.hidden)return;
    const cue=find(s.game).cues[s.cue],j=joke(s),words=[];
    if(s.game==="fuse"&&s.key==="hot"&&s.p.chain.length)words.push(callName(s,s.p.turn),WL_NIGHT_CALLS[4]);
    else if(s.cue==="clean")words.push(WL_NIGHT_CALLS[10]);
    else if(cue)words.push(cue);
    if(s.game==="alibi"&&["trail","twist"].includes(s.key))words.push(interview(s));
    if(s.game==="alibi"&&s.result)words.push("ที่นี่คือ"+WL_PLACES[s.p.place]);
    if(s.result?.winners.length===1)words.push(WL_NIGHT_CALLS[3],callName(s,s.result.winners[0]));
    if(jokes&&s.result&&typeof WL_NIGHT_QUIPS==="object"){
      const variants=WL_NIGHT_QUIPS[s.game];
      if(s.game==="pact"){
        if(s.cue==="lose")words.push(variants[1]);
        if(s.cue==="steal")words.push(variants[0]);
      }else if(variants&&s.result.winners.length)words.push(variants[(s.round+s.ids.indexOf(s.result.winners[0]))%variants.length]);
    }
    if(words.length)say(words);
    if(!replay){
      if(j&&jokes)clip(j[0]);
      if(s.result)tone(s.result.winners.length?"win":"fold",2);
      else tone(s.game==="fuse"?"heartbeat":s.key==="night"?"suspense":"flip",2);
    }
  }
  let lastTick="";
  function tick(){
    const s=current(),el=$("ngTimer");if(!s||!el)return;
    const sec=Math.ceil(Math.max(0,s.remaining-(Date.now()-mp.room.sync))/1000);
    if(el.textContent!==sec+" วิ")el.textContent=sec+" วิ";
    el.classList.toggle("ngUrgent",sec<=5);
    const bar=$("abTime");
    if(bar)bar.style.transform="scaleX("+Math.min(1,sec/(s.p.minutes*30))+")";
    if(s.game==="alibi"&&s.key==="twist"&&sec===15&&lastTick!==s.seq+"-warn"){
      lastTick=s.seq+"-warn";if(voice)say([find(s.game).cues.warn]);
    }
    if(sec>0&&sec<=3&&lastTick!==s.seq+"-"+sec){
      lastTick=s.seq+"-"+sec;if(voice)tone("heartbeat",4-sec);
    }
  }
  setInterval(tick,180);
  function result(s){
    const r=s.result;
    if(!r)return "";
    return '<section class="ngResult">'+meme(s)+title("จบรอบ · "+s.round,esc(r.title))+
      '<p>'+esc(r.detail)+'</p><div class="ngWords">'+s.ids.filter(i=>r.delta[i]>0).map(i=>'<b>'+name(s,i)+' +'+r.delta[i]+'</b>').join("")+'</div></section>';
  }
  function render(s){
    const body=$("mpBody"),room=$("mpRoom"),g=find(s.game);
    if(!g)return;
    if(!on){
      on=true;mp.lastH="";mp.audioGame="night";voice=mp.host;stop();$("mpRename").hidden=true;room.classList.remove("atPoker");room.classList.add("ngRoom");
      if($("pkPanel").open)$("pkPanel").close();
    }
    const alibi=s.game==="alibi";
    if(alibi&&last&&$("ngPanel")?.dataset.host!==String(mp.host)){
      voice=mp.host;stop();lastSound="";
    }
    const signature=[s.seq,s.mine.sent,mp.host,alibi?s.p.turn:"",s.offline.join(","),mp.room.connected()].join("/");
    if(signature===last&&$("ngPanel")){
      if($("ngDone"))$("ngDone").textContent=s.progress[0]+" / "+s.progress[1];
      feedback(mp.err||"");tick();return;
    }
    const changed=lastSound!==s.seq;
    const passed=alibi&&!changed&&String(s.p.turn)!==$("ngPanel")?.dataset.turn;
    if(changed&&$("pkPanel").open)$("pkPanel").close();
    // An offline peer or host handover can redraw this phase before submission.
    const keepDraft=!changed&&s.mine.can&&s.playing;
    const textDraft=keepDraft&&$("ngText")?$("ngText").value:"";
    const handDraft=keepDraft&&$("ngRank")?{rank:$("ngRank").value,cards:selected.slice()}:null;
    const artDraft=keepDraft&&draw?draw.value():"";
    last=signature;privateOpen=false;draw=null;selected=[];
    const actions=mp.host?((s.result?btn("again","เล่นอีกครั้ง","","ngHot",s.offline.length>0):"")+
      (alibi&&["brief","trail","twist"].includes(s.key)?btn("skip",{brief:"เริ่มคุย",trail:"เข้าเหตุป่วน",twist:"เริ่มโหวต"}[s.key]):"")+
      (["talk","day","gallery","between","auction","challenge"].includes(s.key)?btn("skip",({talk:"เริ่มโหวต",day:"เริ่มโหวต",gallery:s.p.page+1<s.ids.length?"ดูเรื่องถัดไป":"เริ่มโหวต",between:"เริ่มรอบถัดไป",auction:s.p.lot<5?"เปิดประมูลกล่องถัดไป":"ดูผลรวม",challenge:"เล่นต่อ"})[s.key],"","ngHot"):"")+btn("lobby","เปลี่ยนเกม")):"";
    const extra=s.progress&&s.progress[1]>1?'<span id="ngDone">'+s.progress.join(" / ")+'</span>':"";
    const prompt=s.result?result(s):meme(s);
    const idle=!s.result&&!s.playing&&["ask","draw","seed","guess","deal","night","write","bid","ready"].includes(s.key);
    const sticker=idle&&!hideGif()&&jokes&&motion()?'<div class="ngAudience"><img alt="" src="reactions/'+({ask:4,draw:3,seed:8,guess:4,deal:7,night:0,write:8,bid:1,ready:10})[s.key]+'.webp"></div>':"";
    const players=!s.playing&&!s.result?'<div class="ngNames">'+s.ids.map(i=>'<span>'+name(s,i)+tag(s,i)+'</span>').join("")+'</div>':"";
    body.innerHTML='<section id="ngPanel" data-game="'+s.game+'" data-host="'+mp.host+'" data-turn="'+(alibi?s.p.turn:0)+'" style="--ng:'+g.color+'"><div class="ngTop"><div><small>รอบ '+s.round+' · '+(s.playing?name(s,me()):"จอกลาง")+'</small><b>'+g.icon+' '+g.t+'</b></div>'+extra+
      (s.remaining!=null&&s.game!=="fuse"?'<strong id="ngTimer"></strong>':"")+btn("info","กติกา")+'</div>'+
      (!mp.room.connected()?'<p>กำลังเชื่อมต่อใหม่…</p>':"")+
      (s.offline.length?'<small>รอกลับเข้าห้อง · '+s.offline.map(i=>name(s,i)).join(" + ")+'</small>':"")+
      '<p id="ngNote" role="alert">'+esc(mp.err||"")+'</p>'+
      '<main class="ngStage">'+sticker+prompt+content(s)+players+'</main>'+
      '<footer class="ngFoot">'+actions+btn("scores","คะแนน")+(alibi&&!mp.host?"":btn("sound",voice?"พากย์เปิด":"เปิดพากย์"))+btn("fun",jokes?"มีมเปิด":"เปิดมีม")+
      ($("mpRoom").requestFullscreen?btn("wide","เต็มจอ"):"")+'</footer></section>';
    $("ngPanel").onclick=e=>play(s,e);
    if($("ngForm"))$("ngForm").onsubmit=e=>{
      e.preventDefault();const t=$("ngText").value.trim();
      if(s.game==="keys"&&t.replace(/\s/g,"")!==s.p.text.replace(/\s/g,""))return feedback("ยังไม่ตรง ลองเช็กคำอีกที");
      if(!hasAnswer(t))return feedback("กรอกคำตอบก่อนกดส่ง");
      send(s.game==="box"?Number(t):t);
    };
    if($("ngKeys"))shuffleKeys(s);
    if(textDraft&&$("ngText"))$("ngText").value=textDraft;
    if(handDraft&&$("ngRank")){
      $("ngRank").value=handDraft.rank;
      body.querySelectorAll('[data-ng="card"]').forEach(b=>{if(handDraft.cards.includes(b.dataset.value))b.click()});
    }
    if($("ngCanvas"))sketch(artDraft);
    body.querySelectorAll("[data-art]").forEach(c=>paint(c,c.dataset.art.split(".")));
    if(changed){lastSound=s.seq;body.scrollTop=0;stop();audio(s)}
    else if(passed&&voice&&["trail","twist"].includes(s.key))say([interview(s)]);
    tick();
  }
  function reset(){
    if(!on)return;
    stop();on=false;last="";lastSound="";draw=null;lastTick="";
    $("mpRoom").classList.remove("ngRoom");
    if(document.fullscreenElement===$("mpRoom"))document.exitFullscreen().catch(()=>{});
  }
  document.addEventListener("visibilitychange",()=>{if(document.hidden){
    if(privateOpen&&$("ngHidden"))secretFlip();
    if($("abAtlas")&&$("pkPanel").open)$("pkPanel").close();
  }});
  return {find,start,render,reset,scores,alibi:typeof WL_PLACES!=="undefined"};
};
