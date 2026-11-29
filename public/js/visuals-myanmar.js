import * as THREE from 'three';

const mat = (c, metal=0, rough=.65, em=0) => new THREE.MeshStandardMaterial({
  color:c, metalness:metal, roughness:rough, emissive:c, emissiveIntensity:em
});
const box=(g,m,p,s)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(...s),m);o.position.set(...p);g.add(o);return o;};
const sphere=(g,m,p,s)=>{const o=new THREE.Mesh(new THREE.SphereGeometry(1,20,14),m);o.position.set(...p);o.scale.set(...s);g.add(o);return o;};
const cyl=(g,m,p,r,h)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,24),m);o.position.set(...p);g.add(o);return o;};

function person(parent, x, z, shirt, longyi, skin='#c98b68', hair='#17131c') {
  const root=new THREE.Group(); root.position.set(x,0,z); parent.add(root);
  box(root,mat(longyi),[0,.72,0],[.76,1.25,.48]);
  box(root,mat(shirt),[0,1.55,0],[.86,.85,.5]);
  sphere(root,mat(skin),[0,2.28,0],[.37,.42,.35]);
  sphere(root,mat(hair),[0,2.56,-.02],[.39,.18,.36]);
  const la=box(root,mat(shirt),[-.55,1.58,0],[.22,.82,.23]); la.rotation.z=-.08;
  const ra=box(root,mat(shirt),[.55,1.58,0],[.22,.82,.23]); ra.rotation.z=.08;
  box(root,mat('#332a2a'),[-.22,.12,0],[.25,.2,.52]);
  box(root,mat('#332a2a'),[.22,.12,0],[.25,.2,.52]);
  const eyeM=mat('#16131a');
  sphere(root,eyeM,[-.14,2.34,.34],[.045,.055,.025]);
  sphere(root,eyeM,[.14,2.34,.34],[.045,.055,.025]);
  return root;
}

function trishaw(parent){
  const r=new THREE.Group(); parent.add(r);
  const frame=mat('#e0aa35',.55,.28,.15), dark=mat('#171a24'), seat=mat('#8b2f3c');
  const wheelGeo=new THREE.TorusGeometry(.62,.09,10,30), wheelMat=mat('#111218',.25,.45);
  for(const [x,z] of [[-.82,.75],[.82,.75],[0,-1.05]]){const w=new THREE.Mesh(wheelGeo,wheelMat);w.position.set(x,.65,z);w.rotation.y=Math.PI/2;r.add(w);}
  box(r,frame,[0,.88,-.05],[1.5,.09,2.1]);
  box(r,seat,[0,1.18,.68],[1.3,.42,.72]);
  box(r,dark,[0,2.05,.72],[1.55,.08,.88]);
  for(const x of [-.72,.72]) box(r,frame,[x,1.56,.72],[.08,1,.08]);
  box(r,frame,[0,1.05,-1.3],[.08,.08,.75]);
  const bar=box(r,frame,[0,1.38,-1.62],[1.15,.07,.07]);
  return r;
}

function bicycle(parent){
  const b=new THREE.Group(); parent.add(b);
  const wm=mat('#121318'), fm=mat('#bd293f',.45,.25,.1);
  const wg=new THREE.TorusGeometry(.57,.07,8,28);
  for(const z of [-.9,.9]){const w=new THREE.Mesh(wg,wm);w.position.set(0,.58,z);w.rotation.y=Math.PI/2;b.add(w);}
  const frame=box(b,fm,[0,.83,0],[.07,.07,1.4]); frame.rotation.x=.17;
  box(b,fm,[0,1.12,.25],[.07,.75,.07]);
  box(b,fm,[0,1.25,.92],[.8,.06,.06]);
  box(b,mat('#2a1c18'),[0,1.23,-.34],[.45,.1,.28]);
  return b;
}

function mohingaCart(parent){
  const c=new THREE.Group(); parent.add(c);
  const wood=mat('#7a431d',0,.8), metal=mat('#a9b2bd',.72,.18,.06), soup=mat('#db8626',0,.55,.55);
  box(c,wood,[0,.78,0],[3.2,1.1,1.75]);
  box(c,mat('#412313'),[0,1.38,0],[3.45,.15,2]);
  const pot=cyl(c,metal,[.55,2.05,0],.85,1.25); pot.scale.z=.9;
  const top=cyl(c,soup,[.55,2.69,0],.75,.04); top.scale.z=.9;
  for(let i=0;i<10;i++){const s=sphere(c,mat('#f7eee1',0,.8,.05),[-.2+(i%5)*.18,2.15,-.6+Math.floor(i/5)*1.2],[.13,.13,.13]);}
  box(c,mat('#f4d35e',0,.55,.25),[-.75,2.15,0],[.75,.5,1.2]);
  return {root:c,pot,top};
}

function bus(parent,z,color='#2b85c5'){
  const b=new THREE.Group(); b.position.set(0,0,z); parent.add(b);
  box(b,mat(color,.35,.28),[0,1.35,0],[3.2,2.5,7]);
  box(b,mat('#8ed8ef',.15,.18,.2),[0,2.05,3.54],[2.65,1,.08]);
  for(const x of [-1.55,1.55]) for(const zz of [-2.25,2.25]){const w=sphere(b,mat('#101117'),[x,.45,zz],[.45,.45,.28]);}
  for(const x of [-1.62,1.62])for(let zz=-2.2;zz<=2.2;zz+=1.45)box(b,mat('#90d7ef',.1,.2,.18),[x,1.85,zz],[.06,.82,1.05]);
  return b;
}

function city(parent,palette){
  const road=mat('#242735',.05,.85), line=mat('#f5cf4d',0,.45,.35), curb=mat('#c14f3a');
  box(parent,road,[0,-.18,-10],[18,.3,100]);
  for(let z=-58;z<35;z+=7) box(parent,line,[0,-.005,z],[.15,.035,3.6]);
  for(const side of [-1,1]){
    box(parent,curb,[side*7.8,.02,-10],[1.2,.3,100]);
    for(let i=0;i<8;i++){
      const z=-50+i*12, h=7+(i%4)*2.4;
      box(parent,mat(i%2?'#26365b':'#442d55'),[side*11,h/2-.1,z],[5.2,h,8.5]);
      for(let y=1.5;y<h-1;y+=2.1)for(let x=-1.5;x<2;x+=1.5)box(parent,mat(i%2?palette[2]:palette[3],.05,.42,.32),[side*8.36,y,z+x],[.06,.65,.72]);
      const ac=box(parent,mat('#858e9c',.55,.38),[side*8.25,2.1,z+2.8],[.35,.5,1]);
    }
  }
  // Yangon-inspired golden pagoda silhouette in the far distance.
  const base=cyl(parent,mat('#d9a51d',.55,.22,1.2),[0,7,-55],2.8,3);
  for(let i=0;i<5;i++){const tier=cyl(parent,mat('#ffc53d',.5,.2,1.4),[0,9+i*1.2,-55],2.4-i*.37,.75);}
  const spire=new THREE.Mesh(new THREE.ConeGeometry(1.35,8,24),mat('#ffe07a',.5,.15,1.7));spire.position.set(0,15.4,-55);parent.add(spire);
  // power lines
  const pm=mat('#11151d',.4,.5);
  for(const side of [-1,1])for(let z=-45;z<25;z+=15){box(parent,pm,[side*7.25,4,z],[.14,8,.14]);box(parent,pm,[side*7.25,7.5,z],[2.3,.09,.09]);}
}

function steamCloud(group, count=26){
  const p=[];
  for(let i=0;i<count;i++){const s=sphere(group,mat('#fff6df',0,.9,.15),[(i%5-.8)*.23,2.8+(i%7)*.2,(i%3-.8)*.15],[.18,.25,.18]);s.material.transparent=true;s.material.opacity=.22;p.push(s);}
  return p;
}

export function buildScene(action,palette,seed=1){
  const g=new THREE.Group(); city(g,palette);
  const phol=person(g,-1.1,3,'#f2b134','#3d70b2');
  const daw=person(g,1.55,1,'#bd305f','#6c3483','#b97755');
  const driver=person(g,-.2,0,'#42a777','#5b3a86','#a96f51');
  const conductor=person(g,2,-1,'#448ad5','#5c6379','#b57d5d');
  const cart=mohingaCart(g); cart.root.position.set(-3.7,0,-2.5);
  const ride=trishaw(g); ride.position.set(1.4,0,4);
  const bike=bicycle(g); bike.position.set(3.2,0,8);
  const buses=[bus(g,-13,'#3c82c4'),bus(g,-23,'#e26b3a'),bus(g,-34,'#3fa66b')];
  const steam=steamCloud(cart.root);
  const sack=sphere(phol,mat('#c8b38c'),[0,2.5,.02],[.48,.48,.45]); sack.visible=false;
  const ladle=box(daw,mat('#b9c2ce',.72,.2),[.8,1.7,.2],[.08,1.35,.08]); ladle.rotation.z=-.65;
  const cash=[];for(let i=0;i<12;i++){const n=box(g,mat('#7ece76',0,.45,.18),[-1.8+(i%4)*.25,2.1+Math.floor(i/4)*.08,1.5],[.4,.035,.18]);cash.push(n);}
  const sign=box(g,mat('#8e2e3f',.1,.45,.4),[0,5,-4],[6.8,1.25,.2]);
  const chars=[phol,daw,driver,conductor], props=[cart.root,ride,bike,...buses,sign,...cash];
  const vis=(arr)=>[...chars,...props].forEach(o=>o.visible=arr.includes(o));

  // Dedicated lights make the low-poly set filmic but readable.
  g.add(new THREE.HemisphereLight(new THREE.Color('#ffe2bd'),new THREE.Color('#1b2546'),2.1));
  const key=new THREE.DirectionalLight(new THREE.Color(palette[2]),3.6);key.position.set(-9,18,12);g.add(key);
  const rim=new THREE.DirectionalLight(new THREE.Color(palette[3]),2.1);rim.position.set(12,9,-10);g.add(rim);

  function bob(o,t,amp=.08){o.position.y=Math.abs(Math.sin(t*3))*amp;}
  return {group:g, update(t){
    steam.forEach((s,i)=>{s.position.y=2.75+((t*.42+i*.13)%1.6);s.position.x=((i%5)-2)*.17+Math.sin(t+i)*.12;s.material.opacity=.1+.18*(1-((t*.42+i*.13)%1.6)/1.6);});
    if(action==='intro'){
      vis([phol,sign]);phol.position.set(Math.sin(t*.8)*.4,0,3-t*.2);phol.rotation.y=Math.sin(t*.65)*.22;bob(phol,t);
    }else if(action==='shop'){
      vis([phol,daw,cart.root,sign]);phol.position.set(-1.1,0,2.5);daw.position.set(1.3,0,-.6);cart.root.position.set(-3.7,0,-2.5);daw.rotation.y=-.35;phol.rotation.y=.3;bob(daw,t,.03);
    }else if(action==='heist'){
      vis([phol,daw,cart.root,sign]);sack.visible=true;phol.position.set(-.4,0,1.5-t*.08);phol.rotation.z=Math.sin(t*2.3)*.08;daw.position.set(1.6,0,0);ladle.rotation.z=-.65+Math.sin(t*2)*.18;cart.root.rotation.z=Math.sin(t*3)*.02;
    }else if(action==='chase'){
      vis([phol,daw,driver,ride,bike]);phol.position.set(1.1,1.15,4);driver.position.set(1.4,0,2.2);ride.position.set(Math.sin(t*1.3)*.45,0,5-t*.85);daw.position.set(3.2,1.0,8-t*1.05);bike.position.copy(daw.position);bike.position.y=0;bob(phol,t,.18);daw.rotation.z=Math.sin(t*4)*.12;
    }else if(action==='traffic'){
      vis([phol,driver,conductor,ride,...buses,cart.root,...cash]);buses.forEach((b,i)=>b.position.z=-8-i*8+Math.sin(t*.35+i)*.25);ride.position.set(-2.2,0,4);cart.root.position.set(.7,0,2.8);phol.position.set(.4,0,3);driver.position.set(-2.1,0,2.8);conductor.position.set(2.4,0,2.2);cash.forEach((n,i)=>{n.visible=true;n.position.y=1.6+(i%3)*.06+Math.sin(t*2+i)*.03;});
    }else if(action==='confront'){
      vis([phol,daw,driver,cart.root,...cash]);phol.position.set(-.8,0,2.6);daw.position.set(1.35,0,2.1);driver.position.set(-2.7,0,2.8);daw.rotation.z=Math.sin(t*1.6)*.06;cash.forEach(n=>n.visible=true);if(t>5){daw.rotation.y=.25;phol.rotation.y=-.2;}
    }else{
      vis([phol,daw,driver,cart.root,ride,sign]);sign.material.color.set('#c13f55');phol.position.set(-.4,0,2.4);daw.position.set(1.15,0,2.1);driver.position.set(-2.4,0,2.8);ride.position.set(-2.7,0,4.5);cart.root.position.set(.2,0,.5);phol.rotation.y=Math.sin(t)*.15;daw.rotation.y=-Math.sin(t*.8)*.12;bob(phol,t,.1);
    }
  }};
}
