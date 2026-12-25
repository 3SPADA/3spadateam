import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const cards = [...document.querySelectorAll('.spade-card-wrap')];
const rigs = new Map();

function roundedRectPoints(w,h,r,count=64){
  const corners=[
    {x:w/2-r,y:-h/2+r,a:-Math.PI/2,b:0},
    {x:w/2-r,y:h/2-r,a:0,b:Math.PI/2},
    {x:-w/2+r,y:h/2-r,a:Math.PI/2,b:Math.PI},
    {x:-w/2+r,y:-h/2+r,a:Math.PI,b:Math.PI*1.5}
  ];
  const out=[];
  corners.forEach(c=>{for(let i=0;i<count/4;i++){const a=c.a+(c.b-c.a)*i/(count/4-1);out.push(new THREE.Vector3(c.x+Math.cos(a)*r,c.y+Math.sin(a)*r,0));}});
  return out;
}
function makeOvalLink(){
  const curve=new THREE.CatmullRomCurve3(Array.from({length:32},(_,i)=>{
    const a=i/32*Math.PI*2;
    return new THREE.Vector3(Math.cos(a)*.105,Math.sin(a)*.058,0);
  }),true,'centripetal');
  return new THREE.TubeGeometry(curve,48,.018,8,true);
}
function createLock(group,steel){
  const lock=new THREE.Group();
  const body=new THREE.Mesh(new THREE.BoxGeometry(.22,.19,.075),new THREE.MeshStandardMaterial({color:0xb8bec8,metalness:.92,roughness:.22}));
  body.position.y=-.045;lock.add(body);
  const shackleCurve=new THREE.CatmullRomCurve3([
    new THREE.Vector3(-.065,.02,0),new THREE.Vector3(-.065,.105,0),
    new THREE.Vector3(0,.16,0),new THREE.Vector3(.065,.105,0),new THREE.Vector3(.065,.02,0)
  ]);
  const shackle=new THREE.Mesh(new THREE.TubeGeometry(shackleCurve,24,.018,8,false),steel);
  lock.add(shackle);
  const keyhole=new THREE.Mesh(new THREE.CircleGeometry(.022,16),new THREE.MeshBasicMaterial({color:0x25252b}));
  keyhole.position.set(0,-.055,.041);lock.add(keyhole);
  lock.position.set(0,0,.48);group.add(lock);
  return {lock,shackle};
}
function createRig(wrapper){
  const canvas=document.createElement('canvas');canvas.className='spade-three-layer';canvas.setAttribute('aria-hidden','true');wrapper.appendChild(canvas);
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(32,1,.1,100);camera.position.z=7.3;
  scene.add(new THREE.AmbientLight(0xffffff,1.25));
  const key=new THREE.DirectionalLight(0xffffff,3.4);key.position.set(-3,4,6);scene.add(key);
  const red=new THREE.PointLight(0xff2447,22,8);red.position.set(2,-2,3);scene.add(red);
  const cool=new THREE.PointLight(0x9eb8ff,12,8);cool.position.set(-3,1,2);scene.add(cool);
  const chainGroup=new THREE.Group();scene.add(chainGroup);
  const silver=new THREE.MeshStandardMaterial({color:0xd5d9e1,metalness:.96,roughness:.19});
  const gunmetal=new THREE.MeshStandardMaterial({color:0x59616d,metalness:.94,roughness:.24});
  const chainPaths=[
    [new THREE.Vector3(-1.08,.92,.22),new THREE.Vector3(-.78,.48,.28),new THREE.Vector3(-.38,.18,.34),new THREE.Vector3(0,0,.42),new THREE.Vector3(.38,-.18,.34),new THREE.Vector3(.78,-.48,.28),new THREE.Vector3(1.08,-.92,.22)],
    [new THREE.Vector3(-1.08,-.92,.16),new THREE.Vector3(-.78,-.48,.24),new THREE.Vector3(-.38,-.18,.32),new THREE.Vector3(0,0,.43),new THREE.Vector3(.38,.18,.32),new THREE.Vector3(.78,.48,.24),new THREE.Vector3(1.08,.92,.16)]
  ];
  chainPaths.forEach((path,pathIndex)=>{
    const curve=new THREE.CatmullRomCurve3(path);
    const length=curve.getLength(), count=Math.floor(length/.145);
    for(let i=0;i<count;i++){
      const t=(i+.5)/count, p=curve.getPoint(t), tangent=curve.getTangent(t);
      const link=new THREE.Mesh(makeOvalLink(),(i+pathIndex)%2?silver:gunmetal);
      link.position.copy(p);
      link.rotation.z=Math.atan2(tangent.y,tangent.x);
      link.rotation.x=(i%2?-.78:.78)+(pathIndex?Math.PI/2:0);
      link.scale.set(1.12,.92,1);
      chainGroup.add(link);
    }
  });
  const {lock,shackle}=createLock(chainGroup,silver);
  const sparks=new THREE.Group();scene.add(sparks);
  const sparkMat=new THREE.MeshBasicMaterial({color:0xffb2bd});
  for(let i=0;i<28;i++){
    const s=new THREE.Mesh(new THREE.SphereGeometry(.012+Math.random()*.012,6,6),sparkMat);
    s.visible=false;sparks.add(s);
  }
  const resize=()=>{const w=wrapper.clientWidth,h=wrapper.clientHeight;renderer.setSize(w*1.09,h*1.09,false);camera.aspect=w/h;camera.updateProjectionMatrix();};
  const observer=new ResizeObserver(resize);observer.observe(wrapper);resize();
  let releaseAt=0,raf=0;
  const release=()=>{releaseAt=performance.now();lock.userData.openAt=releaseAt;};
  const onUnlock=e=>{if(e.detail?.card===wrapper.querySelector('.spade-card'))release();};
  window.addEventListener('spade-card-unlock',onUnlock);
  const render=()=>{
    if(!document.body.contains(wrapper)){observer.disconnect();window.removeEventListener('spade-card-unlock',onUnlock);renderer.dispose();return;}
    const now=performance.now();
    if(releaseAt){
      const t=Math.min(1,(now-releaseAt)/720),ease=1-Math.pow(1-t,3);
      chainGroup.position.y=-ease*.38;chainGroup.rotation.z=ease*.11;chainGroup.rotation.x=ease*.16;chainGroup.scale.setScalar(1+ease*.13);
      shackle.rotation.z=-ease*1.35;shackle.position.y+=0;
      if(t>.12&&t<.8){
        sparks.children.forEach((s,i)=>{s.visible=true;const a=i/28*Math.PI*2;const q=Math.max(0,1-t);s.position.set(Math.cos(a)*(.35+ease*.75),Math.sin(a)*(.45+ease*.8),.55);s.scale.setScalar(q);});
      }else sparks.children.forEach(s=>s.visible=false);
      if(t>=1){chainGroup.visible=false;releaseAt=0;}
    }
    if(!reduceMotion&&!releaseAt){chainGroup.rotation.y=Math.sin(now*.0006)*.025;}
    renderer.render(scene,camera);
    if(!reduceMotion)raf=requestAnimationFrame(render);
  };
  render();
  if(reduceMotion)renderer.render(scene,camera);
  rigs.set(wrapper,{dispose:()=>{cancelAnimationFrame(raf);observer.disconnect();window.removeEventListener('spade-card-unlock',onUnlock);renderer.dispose();}});
}
// Roster cards are rendered asynchronously after API data arrives.
const initialized = new WeakSet();
function scanForCards(){
  if(!window.WebGLRenderingContext) return;
  document.querySelectorAll('.spade-card-wrap').forEach(wrapper=>{
    if(initialized.has(wrapper)) return;
    initialized.add(wrapper);
    try { createRig(wrapper); }
    catch(error) {
      initialized.delete(wrapper);
      console.error('[3SPADA] Card 3D effect failed:', error);
    }
  });
}
scanForCards();
const rosterObserver = new MutationObserver(scanForCards);
rosterObserver.observe(document.body,{childList:true,subtree:true});
window.addEventListener('spade-roster-rendered',scanForCards);
