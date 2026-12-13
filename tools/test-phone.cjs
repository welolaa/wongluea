"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {once}=require("node:events");
const {createRequire}=require("node:module");
const WS=createRequire(require.resolve("../server/package.json"))("ws");
const app=require("../server/server");

test("phone pairing stays separate from the online game server", {timeout:10000},async t=>{
  const sockets=[];
  t.after(()=>{for(const ws of sockets)ws.terminate();app.close()});
  app.listen(0,"127.0.0.1");await once(app,"listening");
  const host="127.0.0.1:"+app.address().port,origin="http://"+host;
  const info=async path=>(await fetch(origin+path)).json();
  async function connect(ip="192.0.2.1",site=origin){
    const ws=new WS("ws://"+host+"/ws?phone=1",{origin:site,headers:{"cf-connecting-ip":ip}});
    sockets.push(ws);
    const queue=[],waiters=[];
    ws.on("message",raw=>{
      const data=JSON.parse(raw);
      if(waiters.length)waiters.shift()(data);else queue.push(data);
    });
    await once(ws,"open");
    return {
      send:data=>ws.send(JSON.stringify(data)),
      read:()=>queue.length?Promise.resolve(queue.shift()):new Promise(resolve=>waiters.push(resolve)),
      close:()=>ws.close()
    };
  }
  await assert.rejects(connect(undefined,"https://elsewhere.invalid"));
  const watcher=await connect(),a=await connect(),b=await connect(),other=await connect("192.0.2.2");
  watcher.send({t:"watch"});
  assert.deepEqual(await watcher.read(),{t:"rooms",rooms:[]});
  const code="5246";
  a.send({t:"host",host:"โฮสต์",avatar:9,locked:true,code,pin:"0000",resume:"hidden"});
  assert.deepEqual(await a.read(),{t:"ready"});
  assert.deepEqual(await watcher.read(),{t:"rooms",rooms:[{host:"โฮสต์",avatar:9,code,locked:true,count:1,playing:false}]});
  assert.equal((await info("/server.json")).rooms,1);
  assert.deepEqual((await info("/rooms.json")).rooms,[]);
  other.send({t:"watch"});
  assert.deepEqual(await other.read(),{t:"rooms",rooms:[]});
  other.send({t:"dial",code});
  assert.deepEqual(await other.read(),{t:"err",code:"no_room"});
  b.send({t:"host",code,host:"ผู้เล่น"});
  assert.deepEqual(await b.read(),{t:"err",code:"room_taken"});
  b.send({t:"dial",code});
  const {t:type,id}=await a.read();
  assert.equal(type,"dial");assert.ok(id);
  const sdp="v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n";
  a.send({t:"offer",id,sdp:sdp+"m=audio 9 RTP/AVP 0\r\n"});
  a.send({t:"offer",id,sdp,pin:"0000"});
  assert.deepEqual(await b.read(),{t:"offer",sdp});
  b.send({t:"answer",sdp,resume:"hidden"});
  assert.deepEqual(await a.read(),{t:"answer",id,sdp});
  a.send({t:"offer",id,sdp});
  a.send({t:"info",playing:true,count:2,avatar:"ignore",hands:["private"]});
  const state=await watcher.read();
  assert.deepEqual(state.rooms,[{host:"โฮสต์",avatar:9,code,locked:true,playing:true,count:2,monitor:false}]);
  a.close();
  assert.deepEqual(await b.read(),{t:"err",code:"room_closed"});
  assert.deepEqual(await watcher.read(),{t:"rooms",rooms:[]});
  assert.equal((await info("/server.json")).rooms,0);
  const ipv6=await connect("2001:db8:a:b::1"),same=await connect("2001:db8:a:b:ff::2");
  ipv6.send({t:"host",code,host:"มือถือ"});
  assert.equal((await ipv6.read()).t,"ready");
  same.send({t:"watch"});assert.equal((await same.read()).rooms[0].code,code);
  watcher.send({t:"watch"});assert.deepEqual((await watcher.read()).rooms,[]);
  for(const name of ["alibi","poker","night","monitor","odds"]){
    const res=await fetch(origin+"/phone-engine/"+name+".js");
    assert.equal(res.status,200);assert.match(res.headers.get("content-type"),/javascript/);await res.text();
  }
  for(const url of ["/server/accounts.js","/phone-engine/accounts.js","/phone-engine/server.js","/phone-engine/phone.js"]){
    assert.equal((await fetch(origin+url)).status,404);
  }
});
