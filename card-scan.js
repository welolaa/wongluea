// Local suggestions only. Look for a printed rank just above a suit on a light card.
// Never infer game state here. The operator confirms each match in the picker.
var wlCardScan=(function(){
  "use strict";
  const size=24,templates=[];
  // Normalize ink density in each cell so narrow and wide indices can match.
  function grid(mask,w,box){
    const cells=new Float32Array(size*size);
    for(let y=0;y<box.h;y++){
      const row=Math.floor(y*size/box.h)*size;
      for(let x=0;x<box.w;x++)if(mask[(box.y+y)*w+box.x+x])cells[row+Math.floor(x*size/box.w)]++;
    }
    const blur=new Float32Array(cells.length);
    let sum=0;
    for(let i=0;i<cells.length;i++){
      const v=cells[i]*2+(i%size?cells[i-1]:0)+(i%size<size-1?cells[i+1]:0)+(cells[i-size]||0)+(cells[i+size]||0);
      blur[i]=v;sum+=v*v;
    }
    return {cells:blur,norm:Math.sqrt(sum)};
  }
  function train(){
    const c=document.createElement("canvas");
    c.width=240;c.height=160;
    const ctx=c.getContext("2d",{willReadFrequently:true});
    for(const font of ["Arial","Times New Roman","Georgia","Cambria","Trebuchet MS","Verdana","Courier New","sans-serif"]){
      for(const weight of [400,700]){
        ctx.textAlign="center";
        for(const value of "23456789TJQKAshdc"){
          ctx.font=weight+("shdc".includes(value)?" 58px ":" 108px ")+font;
          ctx.clearRect(0,0,c.width,c.height);
          ctx.fillText(({T:"10",s:"♠",h:"♥",d:"♦",c:"♣"})[value]||value,120,112);
          const data=ctx.getImageData(0,0,c.width,c.height).data,mask=new Uint8Array(data.length/4);
          let x=c.width,y=c.height,r=0,b=0;
          for(let i=0;i<mask.length;i++)if(data[i*4+3]>100){
            mask[i]=1;
            const xx=i%c.width,yy=Math.floor(i/c.width);
            x=Math.min(x,xx);y=Math.min(y,yy);r=Math.max(r,xx);b=Math.max(b,yy);
          }
          if(r>x&&b>y)templates.push({value,shape:grid(mask,c.width,{x,y,w:r-x+1,h:b-y+1})});
        }
      }
    }
  }
  function match(shape,allowed){
    const scores={};
    for(const t of templates){
      if(!allowed.includes(t.value))continue;
      let dot=0;
      for(let i=0;i<shape.cells.length;i++)dot+=shape.cells[i]*t.shape.cells[i];
      const score=dot/(shape.norm*t.shape.norm);
      scores[t.value]=Math.max(scores[t.value]||0,score);
    }
    return Object.entries(scores).sort((a,b)=>b[1]-a[1]);
  }
  function parts(mask,w,h,pixels){
    const seen=mask.slice(),stack=new Int32Array(mask.length),boxes=[];
    for(let i=0;i<mask.length;i++)if(seen[i]){
      let x=w,y=h,r=0,b=0,length=1,red=0,count=0;
      stack[0]=i;seen[i]=0;
      while(length){
        const n=stack[--length],xx=n%w,yy=Math.floor(n/w);
        count++;
        if(pixels[n*4]-Math.max(pixels[n*4+1],pixels[n*4+2])>36)red++;
        x=Math.min(x,xx);y=Math.min(y,yy);r=Math.max(r,xx);b=Math.max(b,yy);
        for(let j=yy-1;j<=yy+1;j++)for(let k=xx-1;k<=xx+1;k++){
          const at=j*w+k;
          if(k>=0&&k<w&&seen[at]){seen[at]=0;stack[length++]=at;}
        }
      }
      if(x&&y&&r<w-1&&b<h-1&&b-y>=10&&r-x>=3&&count>=25&&count<.93*(r-x+1)*(b-y+1)){
        boxes.push({x,y,w:r-x+1,h:b-y+1,red:red/count>.35});
        if(boxes.length>450)return [];
      }
    }
    return boxes;
  }
  return function(canvas){
    if(!templates.length)train();
    const w=canvas.width,h=canvas.height,ctx=canvas.getContext("2d",{willReadFrequently:true});
    const data=ctx.getImageData(0,0,w,h).data,mask=new Uint8Array(w*h),hist=new Uint32Array(256);
    for(let i=0;i<mask.length;i++){
      const v=Math.round((data[i*4+1]*3+data[i*4+2])/4);
      hist[v]++;mask[i]=v;
    }
    let white=255,n=0;
    while(white>60&&n<mask.length*.04)n+=hist[white--];
    for(let i=0;i<mask.length;i++)mask[i]=mask[i]<white*.63?1:0;
    const boxes=parts(mask,w,h,data),hits=[];
    // In a printed 10 the two digits are usually disconnected.
    const ranks=boxes.slice();
    for(const a of boxes)if(a.w<a.h*.86)for(const b of boxes){
      const gap=b.x-a.x-a.w;
      if(a.red===b.red&&gap>=0&&gap<.38*a.h&&Math.abs(a.y-b.y)<a.h*.15&&Math.abs(a.h-b.h)<a.h*.18)
        ranks.push({x:a.x,y:Math.min(a.y,b.y),w:b.x+b.w-a.x,h:Math.max(a.h,b.h),red:a.red,ten:true});
    }
    for(const a of ranks)for(const b of boxes){
      const gap=b.y-a.y-a.h,dx=Math.abs(a.x+a.w/2-b.x-b.w/2)/a.h;
      if(a.red!==b.red||gap<-.05*a.h||gap>.78*a.h||dx>.36||b.h<.34*a.h||b.h>a.h*1.32||
        b.w<b.h*.39||b.w>b.h*1.45||a.w<a.h*.23||a.w>a.h*(a.ten?2.25:1.65))continue;
      const rank=match(grid(mask,w,a),a.ten?"T":"23456789TJQKA"),suit=match(grid(mask,w,b),a.red?"hd":"sc");
      if(!rank.length||!suit.length||rank[0][1]<.63||suit[0][1]<.67)continue;
      const options=[rank[0][0]+suit[0][0]];
      if(rank.length>1)options.push(rank[1][0]+suit[0][0]);
      if(suit.length>1)options.push(rank[0][0]+suit[1][0]);
      hits.push({x:Math.min(a.x,b.x),y:a.y,r:Math.max(a.x+a.w,b.x+b.w),b:b.y+b.h,
        score:rank[0][1]+suit[0][1]-dx*.4+(a.ten ? .1 : 0),options});
    }
    return hits.sort((a,b)=>b.score-a.score).slice(0,60);
  };
})();
