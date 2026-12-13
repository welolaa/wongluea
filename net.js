/* Multi-phone rooms without accounts, for the stand-alone site.
   Phones connect directly (WebRTC via PeerJS). The host phone owns the room:
   it collects everyone's presence and sends a private view to each phone.
   Same shape as the subset of Claude's room API the game uses:
   join(name, {host, name}) -> {peers, presence, onPeers, connected, leave}. */
(function(){
  // Both the WebSocket relay and PeerJS need the same classic-game visibility rules.
  // Only the host processes individual actions (secret votes and anonymous answers).
  function guestView(pres,viewer){
    // Keep a plain object for PeerJS binary serialization.
    var view={...pres};
    Object.keys(pres).forEach(function(id){
      var member=view[id]=Object.assign({},pres[id]);
      delete member.act;
      if(!member.st)return;
      var st=member.st=Object.assign({},member.st);
      if(st.spy&&st.spy.w){
        var words=st.spy.w;
        st.spy=Object.assign({},st.spy,{w:{}});
        if(Object.prototype.hasOwnProperty.call(words,viewer))st.spy.w[viewer]=words[viewer];
      }
      // In PeerJS poker, only non-folded hands at showdown become public.
      var p=st.poker;
      if(p&&p.hands){
        st.poker=Object.assign({},p,{hands:{}});
        Object.keys(p.hands).forEach(function(seat){
          if(seat===viewer||(p.res&&p.res.show&&Array.isArray(p.folded)&&!p.folded.includes(seat)))
            st.poker.hands[seat]=p.hands[seat];
        });
      }
    });
    return view;
  }
  if(typeof window==="undefined"&&typeof module!=="undefined"){module.exports={guestView:guestView};return}
  if(window.WLPhone&&window.WLNet){window.WLPhone.guestView=guestView;return}
  var PREFIX = "wongluea-v1-";
  var PEER_OPTS = { debug: 0, config: { iceServers: [
    { urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" } ] } };
  function norm(s){ return String(s || "").trim().toLowerCase(); }
  function clone(o){ return JSON.parse(JSON.stringify(o || {})); }

  function join(roomName, opts){
    opts = opts || {};
    var code = String(roomName).replace(/^wl-/, ""), isHost = !!opts.host, myName = String(opts.name || "");
    var me = null, peer = null, conns = {}, pres = {}, mine = {}, handlers = [], errHandlers = [];
    var hostConn = null, closed = false, isConnected = false, snap = Object.freeze([]), settled = false;

    function snapshot(){
      snap = Object.freeze(Object.keys(pres).map(function(id){
        return Object.freeze({ peer: id, by: null, isMe: id === me, sameTab: id === me, kind: "viewer",
          guest: false, presence: Object.freeze(pres[id] || {}), updatedAt: Date.now() });
      }));
      return snap;
    }
    function changed(){
      snapshot(); var ch = { peers: snap, joined: [], left: [], updated: [] };
      setTimeout(function(){ handlers.slice().forEach(function(h){ try{ h(ch); }catch(e){ console.error(e); } }); }, 0);
    }
    function fail(code){
      errHandlers.slice().forEach(function(h){ try{ h && h({ code: code, message: code }); }catch(e){} });
    }
    function broadcast(){
      Object.keys(conns).forEach(function(id){ try{ conns[id].send({t:"all",pres:guestView(pres,id)}); }catch(e){} });
    }
    function nameTaken(id, nm){
      return Object.keys(pres).some(function(k){ return k !== id && pres[k] && norm(pres[k].nm) === norm(nm) && norm(nm); });
    }

    var api = {
      name: roomName, isPeer: true,
      peers: function(){ return snap; },
      connected: function(){ return isConnected; },
      onPeers: function(h, onErr){
        handlers.push(h); errHandlers.push(onErr);
        setTimeout(function(){ try{ h({ peers: snapshot(), joined: [], left: [], updated: [] }); }catch(e){} }, 0);
        return function(){ handlers = handlers.filter(function(x){ return x !== h; }); };
      },
      presence: function(patch){
        for (var k in patch){ if (patch[k] === null) delete mine[k]; else mine[k] = clone({ v: patch[k] }).v; }
        if (me) pres[me] = clone(mine);
        changed();
        if (isHost) broadcast();
        else if (hostConn && isConnected){ try{ hostConn.send({ t: "pres", p: mine }); }catch(e){} }
        return Promise.resolve();
      },
      leave: function(){
        closed = true; isConnected = false;
        try{ Object.keys(conns).forEach(function(id){ conns[id].close(); }); }catch(e){}
        try{ hostConn && hostConn.close(); }catch(e){}
        try{ peer && peer.destroy(); }catch(e){}
        return Promise.resolve();
      }
    };

    return new Promise(function(resolve, reject){
      function done(ok, val){ if (settled) return; settled = true; (ok ? resolve : reject)(val); }
      setTimeout(function(){ if (!settled){ try{ peer && peer.destroy(); }catch(e){} done(false, { code: "timeout" }); } }, 15000);

      if (isHost){
        peer = new window.Peer(PREFIX + code, PEER_OPTS);
        peer.on("open", function(id){ me = id; isConnected = true; pres[me] = clone(mine); snapshot(); done(true, api); });
        peer.on("connection", function(conn){
          conn.on("data", function(d){
            if (!d || d.t !== "pres" || typeof d.p !== "object") return;
            if (JSON.stringify(d.p).length > 4096) return;
            if (!conns[conn.peer] && nameTaken(conn.peer, d.p.nm)){
              try{ conn.send({ t: "reject", why: "name" }); }catch(e){}
              setTimeout(function(){ try{ conn.close(); }catch(e){} }, 400); return;
            }
            conns[conn.peer] = conn; pres[conn.peer] = d.p; changed(); broadcast();
          });
          conn.on("close", function(){ if (conns[conn.peer]){ delete conns[conn.peer]; delete pres[conn.peer]; changed(); broadcast(); } });
          conn.on("error", function(){});
        });
        peer.on("disconnected", function(){ if (!closed) try{ peer.reconnect(); }catch(e){} });
        peer.on("error", function(err){
          if (err && err.type === "unavailable-id") done(false, { code: "room_taken" });
          else if (!settled) done(false, { code: (err && err.type) || "error" });
        });
      } else {
        mine = { nm: myName, c: code };
        peer = new window.Peer(undefined, PEER_OPTS);
        var tries = 0;
        function connect(){
          if (closed) return;
          tries++;
          hostConn = peer.connect(PREFIX + code, { reliable: true });
          hostConn.on("open", function(){ isConnected = true; hostConn.send({ t: "pres", p: mine }); });
          hostConn.on("data", function(d){
            if (!d) return;
            if (d.t === "reject"){ closed = true; isConnected = false; done(false, { code: "name_taken" }); fail("name_taken"); return; }
            if (d.t === "all" && d.pres && typeof d.pres === "object"){
              pres = d.pres; pres[me] = clone(mine); changed(); done(true, api);
            }
          });
          hostConn.on("close", function(){
            isConnected = false;
            if (closed) return;
            pres = {}; pres[me] = clone(mine); changed();
            setTimeout(connect, 3000);
          });
          hostConn.on("error", function(){});
        }
        peer.on("open", function(id){ me = id; pres[me] = clone(mine); connect(); });
        peer.on("disconnected", function(){ if (!closed) try{ peer.reconnect(); }catch(e){} });
        peer.on("error", function(err){
          var t = err && err.type;
          if (t === "peer-unavailable"){
            if (!settled){ done(false, { code: "no_room" }); try{ peer.destroy(); }catch(e){} }
            else if (!closed) setTimeout(connect, 3000);
          } else if (!settled) done(false, { code: t || "error" });
        });
      }
    });
  }
  window.WLNet = { isPeer: true, join: join };
})();
