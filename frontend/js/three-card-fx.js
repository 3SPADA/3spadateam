import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const cards = [...document.querySelectorAll('.spade-card-wrap')];

function roundedRectPoints(w, h, r, count = 44) {
  const corners = [
    {cx:w/2-r, cy:-h/2+r, a:-Math.PI/2, b:0},
    {cx:w/2-r, cy:h/2-r, a:0, b:Math.PI/2},
    {cx:-w/2+r, cy:h/2-r, a:Math.PI/2, b:Math.PI},
    {cx:-w/2+r, cy:-h/2+r, a:Math.PI, b:Math.PI*1.5}
  ];
  const points=[];
  corners.forEach(c=>{
    for(let i=0;i<count/4;i++){
      const t=i/(count/4-1), a=c.a+(c.b-c.a)*t;
      points.push(new THREE.Vector3(c.cx+Math.cos(a)*r,c.cy+Math.sin(a)*r,0));
    }
  });
  return points;
}

function createChainLayer(wrapper) {
  const canvas=document.createElement('canvas');
  canvas.className='spade-three-layer';
  canvas.setAttribute('aria-hidden','true');
  wrapper.appendChild(canvas);

  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  renderer.setSize(wrapper.clientWidth*1.09,wrapper.clientHeight*1.09,false);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.35;

  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(32,wrapper.clientWidth/wrapper.clientHeight,.1,100);
  camera.position.set(0,0,7.2);
  scene.add(new THREE.AmbientLight(0xffffff,1.45));
  const key=new THREE.DirectionalLight(0xffffff,3.1);key.position.set(-3,4,6);scene.add(key);
  const red=new THREE.PointLight(0xff2447,18,8);red.position.set(2,-2,3);scene.add(red);
  const cool=new THREE.PointLight(0x9eb8ff,10,8);cool.position.set(-3,1,2);scene.add(cool);

  const group=new THREE.Group();scene.add(group);
  const points=roundedRectPoints(2.22,3.18,.19,52);
  const steel=new THREE.MeshStandardMaterial({color:0xcbd0d9,metalness:.94,roughness:.2});
  const darkSteel=new THREE.MeshStandardMaterial({color:0x343943,metalness:.9,roughness:.28});
  points.forEach((p,i)=>{
    const next=points[(i+1)%points.length], tangent=next.clone().sub(p).normalize();
    const link=new THREE.Mesh(new THREE.TorusGeometry(.075,.021,8,18),i%2?steel:darkSteel);
    link.position.copy(p);link.position.z=i%2?.14:-.08;
    link.rotation.z=Math.atan2(tangent.y,tangent.x);
    link.rotation.x=(i%2?-.34:.34);
    link.scale.set(1.34,.78,1);
    group.add(link);
  });

  const resize=()=>{
    const w=wrapper.clientWidth,h=wrapper.clientHeight;
    renderer.setSize(w*1.09,h*1.09,false);
    camera.aspect=w/h;camera.updateProjectionMatrix();
  };
  const observer=new ResizeObserver(resize);observer.observe(wrapper);
  let frame=0;
  const render=()=>{
    if(!document.body.contains(wrapper)){observer.disconnect();renderer.dispose();return;}
    if(!reduceMotion){group.rotation.y=Math.sin(performance.now()*.00055)*.035;group.rotation.x=Math.sin(performance.now()*.0007)*.018;}
    renderer.render(scene,camera);
    if(!reduceMotion) frame=requestAnimationFrame(render);
  };
  render();
  if(reduceMotion) renderer.render(scene,camera);
  return ()=>{cancelAnimationFrame(frame);observer.disconnect();renderer.dispose();};
}

if (window.WebGLRenderingContext) cards.forEach(createChainLayer);
