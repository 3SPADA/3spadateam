function sendi(x1,y1,x2,y2,a,b,arah){ // IK dua tulang
  let dx=x2-x1,dy=y2-y1,d=Math.hypot(dx,dy)||1;const m=a+b-.5;
  if(d>m){x2=x1+dx*m/d;y2=y1+dy*m/d;dx=x2-x1;dy=y2-y1;d=m;}
  const l=(a*a-b*b+d*d)/(2*d),h=Math.sqrt(Math.max(0,a*a-l*l))*arah;
  return [x1+dx/d*l-dy/d*h,y1+dy/d*l+dx/d*h,x2,y2];
}
function otot(x1,y1,x2,y2,w1,w2,col){ // anggota badan meruncing
  const a=Math.atan2(y2-y1,x2-x1)+Math.PI/2,u=Math.cos(a),v=Math.sin(a);
  c.fillStyle=col;c.beginPath();
  c.moveTo(x1+u*w1,y1+v*w1);c.lineTo(x2+u*w2,y2+v*w2);
  c.arc(x2,y2,w2,a,a-Math.PI,true);c.lineTo(x1-u*w1,y1-v*w1);
  c.arc(x1,y1,w1,a-Math.PI,a,true);c.fill();
}
function kain(x,y,len,w,col,t,angin){ // syal / sabuk berkibar
  c.strokeStyle=col;c.lineCap='round';let px=x,py=y;
  for(let i=1;i<=7;i++){
    const nx=x-len*i/7*angin,ny=y+Math.sin(t*9-i*.9)*i*1.1+i*i*len/520*(1.3-angin);
    c.lineWidth=w*(1-i/8);c.beginPath();c.moveTo(px,py);c.lineTo(nx,ny);c.stroke();px=nx;py=ny;
  }
}
// ===== V32: syal kain (simulasi fisika) =====
const KAIN={};
function syalKain(id,x,y,len,lebar,warna,gelap,t,angin){
  const m=c.getTransform(),sk=Math.hypot(m.a,m.b),N=14;
  const ax=m.a*x+m.c*y+m.e,ay=m.b*x+m.d*y+m.f,arah=m.a<0?1:-1,seg=len*sk/N;
  let k=KAIN[id];
  if(!k||Math.abs(t-k.t)>.25||Math.hypot(ax-k.p[0].x,ay-k.p[0].y)>90){
    k=KAIN[id]={t,p:Array.from({length:N+1},(_,i)=>{const X=ax+arah*i*seg*.8,Y=ay+i*seg*.5;return{x:X,y:Y,ox:X,oy:Y};})};
  }
  const dt=Math.min(.05,Math.max(0,t-k.t)),p=k.p;k.t=t;
  p[0].x=ax;p[0].y=ay;
  if(dt>0){
    for(let i=1;i<=N;i++){
      const q=p[i],vx=(q.x-q.ox)*.9,vy=(q.y-q.oy)*.9,g=dt*dt*sk;q.ox=q.x;q.oy=q.y;
      q.x+=vx+arah*g*angin*(1100+450*Math.sin(t*2.3-i*.3));
      q.y+=vy+g*(750+Math.sin(t*8.5-i*.75)*1500*angin*(i/N));
    }
  }
  for(let n=0;n<5;n++)for(let i=1;i<=N;i++){
    const a=p[i-1],b=p[i],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1,f=(d-seg)/d;
    if(i===1){b.x-=dx*f;b.y-=dy*f;}else{a.x+=dx*f*.3;a.y+=dy*f*.3;b.x-=dx*f*.7;b.y-=dy*f*.7;}
  }
  const lembar=(skala,geser,col)=>{ // lebar berubah-ubah = kain terpelintir
    const atas=[],bawah=[];
    for(let i=0;i<=N;i++){
      const a=p[Math.max(0,i-1)],b=p[Math.min(N,i+1)],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
      const w=lebar*sk*skala*(.35+.65*Math.sin(Math.PI*(i/N*.8+.1)))*(.45+.55*Math.abs(Math.cos(t*3.4-i*.4+geser)))/2;
      atas.push([p[i].x-dy/d*w,p[i].y+dx/d*w]);bawah.push([p[i].x+dy/d*w,p[i].y-dx/d*w]);
    }
    const titik=atas.concat(bawah.reverse());
    c.fillStyle=col;c.beginPath();c.moveTo(...titik[0]);
    for(let i=1;i<titik.length;i++){const a=titik[i],b=titik[(i+1)%titik.length];
      c.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);}
    c.closePath();c.fill();
  };
  c.save();c.setTransform(1,0,0,1,0,0);
  lembar(1.15,1.4,gelap);lembar(.85,0,warna);
  c.restore();
}
function stik(q,o){
  const[hx,hy,ln,ax,ay,bx,by,cx,cy,dx,dy,sw]=q,sx=hx+Math.sin(ln)*44,sy=hy-Math.cos(ln)*44;
  const k1=sendi(hx,hy,ax,ay-3,39,39,-1),k2=sendi(hx,hy,bx,by-3,39,39,-1),t1=sendi(sx,sy+4,cx,cy,27,27,1),t2=sendi(sx,sy+4,dx,dy,27,27,1);
  const garis=(w,col,...p)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.stroke();};
  c.lineCap=c.lineJoin='round';
  for(const[w,col]of[[9,o.aksen],[5.5,'#07040a']]){
    garis(w,col,hx,hy,...k1);garis(w,col,hx,hy,...k2);garis(w,col,sx,sy+4,...t1);garis(w,col,hx,hy,sx,sy);garis(w,col,sx,sy+4,...t2);
    c.fillStyle=col;c.beginPath();c.arc(sx+Math.sin(ln)*16,sy-Math.cos(ln)*16,w>6?12:10.2,0,7);c.fill();}
  const u=Math.sin(sw),v=-Math.cos(sw),px=t2[2],py=t2[3],L=o.len;
  garis(3,'#d9d4e2',px-u*12,py-v*12,px+u*L,py+v*L);
  if(o.senjata==='gada')garis(11,'#d9d4e2',px+u*L*.7,py+v*L*.7,px+u*L,py+v*L);
  if(o.senjata==='sabit')garis(3,'#d9d4e2',px+u*L,py+v*L,px+u*(L-16)-v*30,py+v*(L-16)+u*30);
  if(o.luka>0){const a=ease01(0,.06,o.luka),mx=(hx+sx)/2,my=(hy+sy)/2;garis(3.5,o.luka<.15?'#fff':'#ff1f45',mx-13,my-13,mx-13+26*a,my-13+24*a);}
}
