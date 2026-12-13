"use strict";
// Opt-in direct LAN only. A public tunnel on loopback must never act as a Wi-Fi room.
const os=require("node:os");
const {isIPv4}=require("node:net");
function privateIP(ip){
  if(!isIPv4(ip))return false;
  const [a,b]=ip.split(".").map(Number);
  return a===10 || (a===192 && b===168) || (a===172 && b>=16 && b<32);
}
function interfaces(){
  return Object.values(os.networkInterfaces()).flat().filter(a=>!a.internal&&privateIP(a.address));
}
function host(arg){
  const choices=interfaces().map(a=>a.address);
  if(!arg&&choices.length===1)return choices[0];
  if(choices.includes(arg))return arg;
  throw Error("ระบุ IPv4 ของเครื่องที่ต่อ Wi-Fi ด้วย npm run lan -- <IP> เลือกจาก "+(choices.join(", ")||"ไม่พบเครือข่ายส่วนตัว"));
}
function direct(req,lanOnly,adapters){
  const {remoteAddress:peer,localAddress:here,localPort:port}=req.socket;
  const h=req.headers;
  if(h.forwarded||h["cf-connecting-ip"]||h["x-real-ip"]||Object.keys(h).some(k=>k.startsWith("x-forwarded-")))return false;
  const loop=here==="127.0.0.1"&&peer===here;
  const targets=[here,...(loop?["localhost"]:[])].map(ip=>ip+(port===80?"":":"+port));
  if(!targets.includes(h.host)|| (h.origin && h.origin!=="http://"+h.host))return false;
  if(loop)return !lanOnly;
  if(!lanOnly||!privateIP(peer)||!privateIP(here))return false;
  const nic=(adapters||interfaces()).find(a=>a.address===here);
  if(!nic||!isIPv4(nic.netmask)) return false;
  const mask=nic.netmask.split(".").map(Number),local=here.split(".");
  return peer.split(".").every((n,i)=>(n&mask[i])===(local[i]&mask[i]));
}
module.exports={direct,host};
