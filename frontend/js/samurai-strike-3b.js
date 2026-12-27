let teksTerakhir='',statusTerakhir='';
function gambar(dt){
  let selesaiJalan=false;
  if(jalan){jalan.t+=dt;selesaiJalan=jalan.t>=jalan.lama;}
  // satu nilai untuk bar DAN posisi samurai
  const angka=jalan?jalan.dari+clamp01(jalan.t/jalan.lama):strike;
  const tier=NAMA.reduce((n,v,i)=>angka>=v[0]?i:n,0),len=PEDANG[tier];
  const next=NAMA[tier+1],p=next?(angka-NAMA[tier][0])/(next[0]-NAMA[tier][0]):1;
  const x0=130+p*500;
  if(selesaiJalan){jalan=null;const jenisDuel=ARSENAL[pilihS>=0?pilihS:(strike-1)%10][0],jauh=LEMPAR[jenisDuel]||0;
    heroAktif=jauh?HERO_J:HERO;
    fxAktif=jauh?MUSUH_J.map(m=>[m.kena,'tebas',nilai(m.k,m.kena).x,88,Math.sign(m.pental[0])*.4,66]):FX;
    const daftar=[jauh?1:0];duel={jauh,daftar,i:0,t:RONDE[daftar[0]][0],masuk:0,pulang:0,transit:0,x:x0};tombol.textContent='Duel berlangsung';}
  let t=0,v=0,r=RONDE[0],base=x0,pulang=0,lompatMundur=0;
  if(duel){
    v=duel.daftar[duel.i];r=RONDE[v];
    const akhirGelombang=duel.i===duel.daftar.length-1;
    if(beku>0)beku-=dt;
    else if(duel.masuk<MASUK)duel.masuk+=dt;
    else if(duel.t<r[1]){
      const sebelum=duel.t;duel.t+=dt*(duel.t>7.2&&duel.t<7.9?.45:1);
      for(const f of fxAktif)if(f[0]>sebelum&&f[0]<=duel.t&&f[0]<r[1]&&f[1]!=='debu'){beku=f[1]==='garis'?.2:.085;duel.t=f[0]+.001;break;}
    }else if(akhirGelombang)duel.pulang+=dt;
    else duel.transit+=dt;
    t=Math.min(duel.t,r[1]);pulang=ease01(0,KELUAR,duel.pulang);
    const awal=nilai(heroAktif,r[0]).x,akhir=nilai(heroAktif,r[1]).x;
    base=lerp(duel.x,390,ease01(0,MASUK,duel.masuk))-awal;
    if(pulang>0)base=lerp(390-awal,duel.x-akhir,pulang);
    if(duel.transit>0){ // lompat mundur, siap menyambut lawan berikutnya
      lompatMundur=clamp01(duel.transit/.55);
      base=lerp(250+akhir-awal,250,ease01(0,1,lompatMundur))-akhir;
      if(lompatMundur>=1){duel.i++;duel.t=RONDE[duel.daftar[duel.i]][0];duel.transit=0;}
    }
    if(duel.pulang>=KELUAR+.3){duel=null;t=0;pulang=0;base=x0;tombol.disabled=true;tombol.textContent='Sudah absen hari ini';ritual=0;jamIdle=0;}
  }
  let guncang=0;if(duel&&!diam)for(const f of fxAktif){if(f[0]<r[0]||f[0]>=r[1])continue;const d=t-f[0];if(d>=0&&d<.25&&f[1]!=='debu')guncang=Math.max(guncang,1-d/.25);}
  let z=1.14,fx=x0+110,fy=215,cepat=3;
  if(jalan){z=1.28;fx=x0+80;fy=225;}
  if(duel){
    const sm=nilai(heroAktif,t),hx=base+sm.x;
    fx=lerp(hx,430,.45);z=1.17;fy=232-sm.y*.45;cepat=4;
    if(!duel.jauh&&t>5.6&&t<6.2){z=1.55;fx=hx+40;}
    if(!duel.jauh&&t>6.5&&t<7.2){z=1.8;fx=hx+40;fy=235;cepat=7;}
    if(!duel.jauh&&t>=7.2&&t<8){z=1.2;fx=hx-80;cepat=14;}
    if(duel.pulang>0){z=1.18;fx=hx+60;fy=220;cepat=3;}
  }
  if(!duel&&!jalan&&ritual<2.4){z=1.1;fx=470;fy=180;cepat=4;}
  const k=1-Math.exp(-dt*cepat);kam.z+=((diam?1:z)-kam.z)*k;kam.x+=(fx-kam.x)*k;kam.y+=(fy-kam.y)*k;
  const Z=kam.z+guncang*.09,KX=Math.max(450/Z,Math.min(900-450/Z,kam.x)),KY=Math.max(180/Z,Math.min(360-180/Z,kam.y));
  c.save();c.translate(450+Math.sin(jam*70)*guncang*7,180+Math.cos(jam*57)*guncang*5);c.scale(Z,Z);
  c.rotate(diam?0:Math.sin(jam*43)*guncang*.012);c.translate(-KX,-KY);
  latar(jam);
  suasana(tier,dt);
  if(duel&&t>6.7&&t<8.1){c.fillStyle=`rgba(8,0,6,${.55*ease01(6.7,7,t)*(1-ease01(7.8,8.1,t))})`;c.fillRect(-20,-20,940,400);}
  const dasar=duel&&duel.masuk>=MASUK?390-nilai(heroAktif,r[0]).x:base; // musuh tidak ikut bergeser
  const ambilH=u=>{const s=nilai(heroAktif,u);return[s,base+s.x];};
  if(duel)(duel.jauh?MUSUH_J:MUSUH).forEach(m=>{
    const tk=t+duel.pulang,s=keadaanMusuh(m,t,tk);if(!s)return;
    s.al*=1-ease01(.3,1,pulang);
    const sk=m.besar||1,o={musuh:true,aksen:m.warna,senjata:m.senjata,len:m.len,skala:sk};
    darah(m,dasar,s.luka||0,s.al);
    if(s.al<=0)return;
    figur(s,dasar+s.x,{...o,luka:s.luka},jam);
    if(t<m.kena&&duel.t<r[1])jejak(u=>{const q=keadaanMusuh(m,u);return q&&[q,dasar+q.x];},t,m.len,sk,m.warna);
  });
  const s=duel?nilai(heroAktif,t):{x:0,y:0,pose:P.siaga.slice(),hadap:1,putar:0};
  let ucap=null;
  if(!duel&&!jalan){jamIdle+=dt;ucap=idle(s);}else{jamIdle=0;if(jalan)ucap=['Siap, berangkat!',1];}
  const [jenis,namaSenjata,tambah]=ARSENAL[pilihS>=0?pilihS:strike?(strike-1)%10:0],pj=len+tambah;
  drama=pilihD||Math.max(1,Math.min(10,Math.ceil(strike/3)));
  const nyala=['#ff3355','#ff3b57','#ff8a1f','#b44bff','#ffc21a'][tier];warnaTebas=nyala;
  const o={badan:'#08080f',gelap:'#211e2c',aksen:'#e31c3b',senjata:jenis,len:pj,angin:.6,nyala,t:jam};
  if(duel&&!diam){const v=Math.abs(s.x-nilai(heroAktif,t-.05).x);
    if(v>25)for(let i=3;i;i--){const g=nilai(heroAktif,t-i*.025);figur(g,base+g.x,{...o,redup:.22-i*.05,bayang:true},jam);}}
  const X=base+s.x,geser=X-xLama;xLama=X;
  const bergerak=(jalan||(duel&&(duel.masuk<MASUK||duel.pulang>0)))&&Math.abs(geser)>.05&&Math.abs(geser)<30;
  if(bergerak){langkah+=Math.abs(geser)/66;arahJalan=Math.sign(geser);}
  bobot+=((bergerak?1:0)-bobot)*Math.min(1,dt*9);
  if(bobot>.02){
    const kaki=u=>{u=((u%1)+1)%1;
      if(u<.6){const q=u/.6;return[20-40*q,0,q<.2?-.35*(1-q*5):q>.7?(q-.7)*2:0];} // tumit, tapak, jinjit
      const q=(u-.6)/.4;return[-20+40*q*q*(3-2*q),-Math.sin(q*Math.PI)*15,lerp(.6,-.35,q)];};
    const A=kaki(langkah),B=kaki(langkah+.5),ay=Math.sin(langkah*Math.PI*2);
    const w=[0,-72+Math.cos((langkah-.3)*Math.PI*4)*2.5,.12,A[0],A[1],B[0],B[1],4-ay*17,-80-Math.abs(ay)*3,12+ay*14,-84,1.25,A[2],B[2]];
    s.pose=w.map((n,i)=>lerp(s.pose[i]||0,n,bobot));
    if(bergerak)s.hadap=arahJalan;
  }
  o.aksen=WARNA_AURA[tier][tier?0:1];if(!tier)o.aksen='#e31c3b';
  if(s.hadap!==arah){arah=s.hadap;putaran=0;}
  putaran=Math.min(1,putaran+dt/.3);
  if(putaran<1){const k=Math.cos(Math.PI*(1-ease01(0,1,putaran)));
    s.hadap=arah*(Math.abs(k)<.3?(k<0?-.3:.3):k);
    s.pose=s.pose.slice();const d=Math.sin(putaran*Math.PI);s.pose[1]+=d*13;s.pose[2]+=d*.25;s.pose[11]+=d*1.3;}
  aura(X,G-s.y,angka,tier,jam,false);
  if(lompatMundur>0){s.pose=P.udara.slice();s.y=Math.sin(lompatMundur*Math.PI)*42;s.hadap=1;s.putar=0;
    for(let k=3;k;k--)figur(s,X+k*14*(1-lompatMundur),{...o,redup:.2-k*.04,bayang:true},jam);}
  const melesat=duel&&duel.jauh&&MUSUH_J.some(m=>t>m.kena-TERBANG&&t<m.kena+.25);
  figur(s,X,melesat&&duel.jauh===2?{...o,senjata:null}:o,jam);
  if(melesat)proyektil(t,base,dasar,o);
  aura(X,G-s.y,angka,tier,jam,true);if(putaran<1)putarBalik(X,G-s.y,putaran,nyala);ledakanNaik(X,G,tier,dt);
  if(duel){
    if(!duel.jauh&&duel.masuk>=MASUK&&duel.t<r[1])jejak(ambilH,t,pj,1,nyala);
    efek(t,base,r);
  }
  atmosfer(jam);
  c.restore();
  if(duel&&!diam)for(const at of[1.8,4.2,7.2]){const d=t-at;if(d>=0&&d<.05){c.fillStyle=`rgba(255,255,255,${.5*(1-d/.05)})`;c.fillRect(0,0,900,360);}}
  if(duel){const h=26*ease01(0,MASUK,duel.masuk)*(1-ease01(0,.5,duel.pulang));c.fillStyle='#000';c.fillRect(0,0,900,h);c.fillRect(0,360-h,900,h);}
  if(ucap)balon((xLama-KX)*Z+450,(G-s.y-158-KY)*Z+180,ucap[0],ucap[1]);
  darahBar(p,dt);
  const labelTeks=`${NAMA[tier][1]} · ${strike} strike · ${namaSenjata} · drama ${drama}`;
  if(labelTeks!==teksTerakhir){document.getElementById('teks').textContent=labelTeks;teksTerakhir=labelTeks;}
  const labelStatus=duel?'Duel berlangsung':'Siap duel';
  if(labelStatus!==statusTerakhir){document.getElementById('status').textContent=labelStatus;statusTerakhir=labelStatus;}
}
