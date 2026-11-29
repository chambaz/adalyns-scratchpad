import * as T from './vendor/three.module.min.js';
import { LIMITS, ROCKS, routePoint, ROUTE, TAU } from './chase.js';

const tint = new T.Color();
const up = new T.Vector3(0, 1, 0);
const dummy = new T.Object3D();
const object = () => new T.Group();
const V = (x, y, z) => new T.Vector3(x, y, z);
const flat = (color) => new T.MeshStandardMaterial({color, roughness: .92, flatShading: true});
const geom = {
  ico: new T.IcosahedronGeometry(1, 0),
  round: new T.IcosahedronGeometry(1, 1),
  box: new T.BoxGeometry(1, 1, 1),
  taper: new T.CylinderGeometry(.54, 1, 1, 7),
  cylinder: new T.CylinderGeometry(1, 1, 1, 9),
  cone: new T.ConeGeometry(1, 1, 6),
};
const white = flat(0xffffff);
let seed = 270530;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const rand = (a, b) => a + (b - a) * random();
const pick = (array) => array[Math.floor(random() * array.length)];

function mesh(parent, type, material, x, y, z, sx, sy, sz) {
  const m = new T.Mesh(geom[type], material);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  parent.add(m);
  return m;
}

function segment(parent, material, a, b, width, type = 'taper') {
  const delta = b.clone().sub(a), center = a.clone().addScaledVector(delta, .5);
  const m = mesh(parent, type, material, center.x, center.y, center.z, width, delta.length(), width);
  m.quaternion.setFromUnitVectors(up, delta.normalize());
  return m;
}

class Scatter {
  constructor() { this.entries = new Map(); }
  add(type, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.rotation.set(rx, ry, rz);
    dummy.updateMatrix();
    this.record(type, color);
  }
  log(color, a, b, width) {
    const axis = b.clone().sub(a);
    dummy.position.copy(a).addScaledVector(axis, .5);
    dummy.scale.set(width, axis.length(), width);
    dummy.quaternion.setFromUnitVectors(up, axis.normalize());
    dummy.updateMatrix();
    this.record('taper', color);
  }
  record(type, color) {
    if (!this.entries.has(type)) this.entries.set(type, []);
    this.entries.get(type).push([dummy.matrix.clone(), color]);
  }
  draw(scene, casts) {
    for (const [type, batch] of this.entries) {
      const instances = new T.InstancedMesh(geom[type], white, batch.length);
      batch.forEach(([matrix, color], i) => {
        instances.setMatrixAt(i, matrix);
        instances.setColorAt(i, tint.set(color));
      });
      instances.castShadow = casts;
      instances.receiveShadow = true;
      scene.add(instances);
    }
  }
}

function landscape(scene) {
  const terrain = new T.PlaneGeometry(125, 125, 52, 52);
  terrain.rotateX(-Math.PI / 2);
  const points = terrain.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i);
    const outside = Math.max(0, (Math.abs(x) - 26) / 12, (Math.abs(z) - 21) / 14);
    points.setXYZ(i, x + rand(-.55,.55), -.05 + rand(-.023,.019) + Math.min(outside, 1.4) * rand(.1,1.5), z + rand(-.55,.55));
  }
  const facets = terrain.toNonIndexed();
  terrain.dispose();
  const colors = [];
  for (let i = 0; i < facets.attributes.position.count; i += 3) {
    const x = facets.attributes.position.getX(i), z = facets.attributes.position.getZ(i);
    const patch = .505 + Math.sin(x * .25) * .032 + Math.sin(z * .35 + x * .1) * .038;
    tint.setHSL(rand(.202, .244), rand(.28, .43), patch + rand(-.044,.033));
    for (let vertex = 0; vertex < 3; vertex++) colors.push(tint.r,tint.g,tint.b);
  }
  facets.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  facets.computeVertexNormals();
  const ground = new T.Mesh(facets, new T.MeshStandardMaterial({vertexColors:true, flatShading:true, roughness:1}));
  ground.receiveShadow = true;
  scene.add(ground);

  const track = Array.from({length: 180}, (_, i) => routePoint(i / 180 * ROUTE.length));
  const path = [], pathColors = [];
  const edges = track.map(([x,z], i) => {
    const [nx,nz] = track[(i+1)%track.length], norm = Math.hypot(nx-x,nz-z);
    const width = 2.55 + Math.sin(i*.16) * .4 + rand(-.22,.3);
    return [V(x-(nz-z)/norm*width,.009,z+(nx-x)/norm*width), V(x, .010, z),
      V(x+(nz-z)/norm*width,.009,z-(nx-x)/norm*width)];
  });
  for (let i = 0; i < edges.length; i++) {
    const a = edges[i], b = edges[(i+1)%edges.length];
    for (const v of [a[0],b[0],a[1],a[1],b[0],b[1],a[1],b[1],a[2],a[2],b[1],b[2]]) {
      path.push(v.x,v.y,v.z);
    }
    for (let face = 0; face < 4; face++) {
      tint.setHSL(rand(.089,.111), rand(.41,.53), rand(.59,.66));
      for (let v = 0; v < 3; v++) pathColors.push(tint.r,tint.g,tint.b);
    }
  }
  const pathGeo = new T.BufferGeometry();
  pathGeo.setAttribute('position',new T.Float32BufferAttribute(path,3));
  pathGeo.setAttribute('color',new T.Float32BufferAttribute(pathColors,3));
  pathGeo.computeVertexNormals();
  const trail = new T.Mesh(pathGeo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1}));
  trail.receiveShadow = true;
  scene.add(trail);

  const details = new Scatter(), solids = new Scatter();
  const foliage = [0x628642,0x769d44,0x47733b,0x90a940,0x809741,0x5e813d];
  const shrub = [0x4e7842,0x638843,0x8ca641,0x385e3a];
  const stone = [0x938a74,0x766f63,0x8f8578,0xa49a84];
  const nearTrail = (x,z,r) => track.some(([tx,tz]) => (tx-x)**2+(tz-z)**2 < r*r);
  const grass = (x,z,s) => {
    const color = pick(foliage);
    const twist = rand(0,TAU);
    for (let i = 0; i < 4; i++) {
      const a = twist + i * 1.5;
      details.add('cone', color, x+Math.cos(a)*s*.25,s*.42,z+Math.sin(a)*s*.25,
        .12*s,s*rand(.64,1.1),.07*s, Math.sin(a)*.42,a, -Math.cos(a)*.42);
    }
  };
  const fern = (x,z,s) => {
    const twist = rand(0,TAU);
    const color = pick(foliage);
    for (let i = 0; i < 6; i++) {
      const a = twist+i*TAU/6, dx = Math.sin(a), dz = Math.cos(a);
      for (let j = 1; j < 5; j++) {
        const k = j/4;
        details.add('ico',color,x+dx*s*k,s*(.1 + Math.sin(k*1.86)*.48),
          z+dz*s*k,s*.29*(1-k*.6),s*.065,s*.30,.23-k*.42,a,0);
      }
    }
  };
  for (const [x,z,r] of ROCKS) {
    for (let i = 0; i < 3; i++) {
      solids.add('ico',pick(stone),x+rand(-.34,.34)*r,r*rand(.36,.72),z+rand(-.35,.35)*r,
        r*rand(.62,1.1),r*rand(.68,1.06),r*rand(.61,1.02),rand(-.3,.3),rand(0,TAU),rand(-.2,.2));
    }
    fern(x+r*.82,z+r*.56,r*.70);
    grass(x-r*.85,z-r*.45,r*.65);
  }
  for (let i = 0; i < 580; i++) {
    const x = rand(-33,33), z = rand(-28,28);
    if (nearTrail(x,z,2.65)) {
      if (random() < .31) details.add('ico',pick([0xb18e62,0xd0a971,0xbc965f]),x,.043,z,
        rand(.05,.19),rand(.035,.10),rand(.055,.14),0,rand(0,TAU));
    } else if (random()<.25) {
      fern(x,z,rand(.39,1.03));
    } else {
      grass(x,z,rand(.22,.7));
    }
  }

  function tree(x,z,s,palm) {
    const lean = rand(-.68,.68);
    const height = s*rand(3.2,5);
    const root = V(x,0,z), branch = V(x+lean*.35,height*.58,z-.08*s);
    const tip = V(x+lean,height,z+.16*s);
    const bark = pick([0x634937,0x76563a,0x846143]);
    solids.log(bark,root,branch,s*.33);
    solids.log(bark,branch,tip,s*.22);
    if (palm) {
      const rotary = rand(0,TAU);
      for (let n = 0; n < 8; n++) {
        const a = n * TAU / 8 + rotary, dx = Math.sin(a), dz = Math.cos(a);
        const color = pick(foliage);
        for (let j = 0; j < 4; j++) {
          const f = (j+.6)/4;
          solids.add('ico',color,tip.x+dx*s*f*2.1,height+s*(.24 + Math.sin(f*4)*.43),
            tip.z+dz*s*f*2.1, s*(.45-f*.25),s*.12,s*.55,-.45+f*1.16,a,0);
        }
      }
    } else {
      for (let n = 0; n < 5; n++) {
        const a = n * TAU / 5 + lean, d = s * rand(.55,1.49);
        const end = V(tip.x+Math.cos(a)*d,height+s*rand(-.2,.39),tip.z+Math.sin(a)*d);
        solids.log(bark,branch,end,s*.12);
        solids.add('round',pick(shrub),end.x,end.y+s*.43,end.z,s*rand(1.12,1.55),
          s*rand(.72,.98),s*rand(1.1,1.5),0,a);
      }
      solids.add('round',pick(foliage),tip.x,height+s*.97,tip.z,s*1.39,s*.85,s*1.28,0,lean);
    }
  }

  for (let i = 0; i < 116; i++) {
    const x = rand(-41,41), z = rand(-34,33);
    if (Math.abs(x) < LIMITS.x + .6 && Math.abs(z) < LIMITS.z + .3) continue;
    if (nearTrail(x,z,5)) continue;
    tree(x,z,rand(.8,1.55),random()>.47);
    if (i%3===0) solids.add('ico',pick(stone),x+rand(-1.5,1.5),rand(.3,.7),z,
      rand(.6,1.7),rand(.7,1.9),rand(.75,1.9),0,rand(0,TAU));
  }
  for (let i = 0; i < 94; i++) {
    const horizontal = i < 48;
    const x = horizontal ? rand(-26,26) : (i % 2 ? -25.35 : 25.35) + rand(-.45,.9);
    const z = horizontal ? (i % 2 ? -20.35 : 20.35) + rand(-.45,.7) : rand(-20,20);
    const size = rand(.42,1.06);
    solids.add('ico',pick(shrub),x,size*.4,z,size*1.5,size*.72,size,0,rand(0,TAU));
    if (i%4===0) fern(x,z,size);
  }
  for (let i = 0; i < 30; i++) {
    const x = rand(-22,22), z = rand(-19,19);
    if (nearTrail(x,z,3.6)) continue;
    const s = rand(.37,.71);
    fern(x,z,s*1.2);
    for(let f=0; f<3; f++) {
      const h=s*rand(.6,1.2), px=x+rand(-.4,.4), pz=z+rand(-.4,.4);
      details.add('taper',0x597637,px,h*.5,pz,.025,h,.025);
      details.add('ico',pick([0xe58b4c,0xffc275,0xdd7538]),px,h,pz,.14,.085,.14,0,rand(0,TAU));
    }
  }
  solids.draw(scene, true);
  details.draw(scene, false);
}

function explorer() {
  const root = object(), body = object();
  root.add(body);
  const jacket = flat(0xe57e36), dark = flat(0x383b35), pants = flat(0xd6b483);
  const boot = flat(0x613f2d), leather = flat(0x8b482b), skin = flat(0xe7a271), hat = flat(0xbd5f2c);
  mesh(body, 'round', jacket, 0, 1.16, 0, .43,.53,.30);
  mesh(body, 'taper', pants, 0,.78,0,.34,.35,.23);
  mesh(body, 'round', dark, 0,1.23,-.30,.37,.40,.23);
  mesh(body, 'box', leather, 0,1.37,-.5,.45,.21,.07);
  mesh(body, 'box', pants, .10,1.31,-.54,.075,.085,.029);
  mesh(body, 'round', dark, 0,1.72,-.045,.29,.31,.28);
  mesh(body, 'round', skin, 0,1.70,.055,.262,.28,.25);
  mesh(body, 'cylinder', hat, 0,1.87,.002,.445,.07,.38).rotation.z = -.09;
  mesh(body, 'taper', hat, 0,1.99,.002,.304,.26,.28).rotation.z = -.09;
  mesh(body, 'cylinder', boot, 0,1.935,.01,.284,.064,.25).rotation.z = -.09;
  const legs = [], arms = [];
  for (const side of [-1, 1]) {
    const leg = object();
    leg.position.set(side*.20,.79,0);
    body.add(leg);
    mesh(leg,'round',pants,0,-.24,0,.158,.338,.158);
    const knee = object();
    knee.position.y = -.37;
    leg.add(knee);
    mesh(knee,'round',pants,0,-.11,0,.135,.25,.13);
    mesh(knee,'round',boot,0,-.31,.063,.157,.183,.226);
    legs.push({leg,knee});
    const arm = object();
    arm.position.set(side*.38,1.42,0);
    body.add(arm);
    arm.rotation.z = side*.18;
    mesh(arm,'round',jacket,0,-.145,0,.135,.212,.135);
    mesh(arm,'round',skin,0,-.32,.05,.11,.195,.105).rotation.x = -.45;
    mesh(arm,'round',skin,0,-.46,.107,.115,.12,.105);
    arms.push(arm);
  }
  return {root,body,legs,arms};
}

function dinosaur() {
  const root = object(), body = object();
  root.add(body);
  const green = flat(0x8cae35), light = flat(0xb9ca48), dark = flat(0x62862b);
  const skin = flat(0xd4c277), stripes = flat(0xc17835), mouth = flat(0x773d2a);
  const tooth = flat(0xffefd4), foot = flat(0x55602c);
  const black = flat(0x252b1e), iris = flat(0xfcb74a);
  mesh(body,'round',green,0,1.31,-.12,.81,.78,1.15).rotation.x=-.15;
  mesh(body,'round',skin,0,1.05,.25,.63,.51,.83);
  mesh(body,'round',green,0,1.69,.57,.63,.84,.68).rotation.x=.34;
  mesh(body,'round',dark,0,1.77,-.32,.63,.41,.78).rotation.x=-.15;
  for (let j=0;j<3;j++) {
    mesh(body,'round',stripes,0,1.99-j*.05,-.19-j*.30,.56-j*.065,.062,.09).rotation.y=.20;
  }
  const tail=object();
  tail.position.set(0,1.38,-.79);
  body.add(tail);
  const sections=[
    [V(0,0,.06),V(0,.05,-.86),.44],
    [V(0,.05,-.86),V(.11,.12,-1.61),.29],
    [V(.11,.12,-1.61),V(.26,.24,-2.27),.18],
    [V(.26,.24,-2.27),V(.41,.41,-2.84),.092],
  ];
  for (const [a,b,w] of sections) {
    segment(tail,green,a,b,w);
    mesh(tail,'ico',stripes,(a.x+b.x)*.5,(a.y+b.y)*.5+w*.67,(a.z+b.z)*.5,w*.74,.042,w*.30);
  }

  const head=object();
  head.position.set(0,2.34,.78);
  body.add(head);
  mesh(head,'round',green,0,0,.19,.64,.56,.67);
  mesh(head,'round',light,0,-.042,.69,.59,.39,.71);
  mesh(head,'round',skin,0,-.245,.73,.53,.12,.59);
  mesh(head,'round',mouth,0,-.318,.73,.47,.05,.56);
  mesh(head,'round',dark,0,.385,.30,.53,.125,.38);
  const jaw = object();
  jaw.position.set(0,-.26,.26);
  head.add(jaw);
  mesh(jaw,'round',skin,0,-.16,.49,.516,.195,.69);
  mesh(jaw,'round',mouth,0,-.025,.49,.43,.046,.59);
  for (const side of [-1,1]) {
    mesh(head,'round',dark,side*.49,.246,.35,.176,.144,.251);
    mesh(head,'round',tooth,side*.562,.19,.37,.117,.171,.174);
    mesh(head,'round',iris,side*.642,.180,.414,.051,.119,.118);
    mesh(head,'round',black,side*.673,.172,.45,.026,.082,.06);
    mesh(head,'round',tooth,side*.689,.225,.468,.014,.031,.025);
    mesh(head,'ico',dark,side*.286,.10,1.226,.084,.074,.097);
    for (let i=0;i<4;i++) {
      const along=.42+i*.20, widen=side*(.46-(i===3?.07:0));
      mesh(head,'cone',tooth,widen,-.33,along,.059,.155-i*.012,.059).rotation.z=Math.PI;
      mesh(jaw,'cone',tooth,widen*.93,-.006,along-.25,.04,.104,.045);
    }
  }
  const legs=[], arms=[];
  for(const side of [-1,1]) {
    const leg=object();
    leg.position.set(side*.62,1.44,-.34);
    body.add(leg);
    mesh(leg,'round',dark,side*.02,-.29,.08,.44,.59,.50).rotation.x=-.43;
    mesh(leg,'round',green,side*.04,-.63,.16,.31,.40,.35);
    const knee=object();
    knee.position.set(side*.05,-.74,.10);
    leg.add(knee);
    mesh(knee,'round',dark,0,-.21,-.12,.225,.39,.252).rotation.x=.55;
    mesh(knee,'round',foot,0,-.52,.12,.294,.18,.372);
    for(let i=-1;i<=1;i++) {
      mesh(knee,'cone',tooth,i*.138,-.53,.441,.068,.17,.065).rotation.x=Math.PI/2;
    }
    legs.push({leg,knee});

    const arm=object();
    arm.position.set(side*.43,1.62,.79);
    body.add(arm);
    segment(arm,green,V(0,0,0),V(side*.16,-.29,.12),.119);
    segment(arm,light,V(side*.16,-.29,.12),V(side*.13,-.38,.38),.092);
    for(let j=0;j<2;j++) {
      mesh(arm,'cone',tooth,side*.13+(j-.5)*.082,-.38,.40,.039,.12,.039).rotation.x=Math.PI/2+.3;
    }
    arms.push(arm);
  }
  return {root,body,head,jaw,tail,legs,arms};
}

function disk(color, radius, opacity) {
  const m = new T.Mesh(new T.CircleGeometry(radius, 48), new T.MeshBasicMaterial({
    color, transparent:true, opacity, depthWrite:false, side:T.DoubleSide, polygonOffset:true,
    polygonOffsetFactor:-2, polygonOffsetUnits:-2,
  }));
  m.rotation.x=-Math.PI/2;
  return m;
}

function netMesh() {
  const group = object();
  const rim = new T.Mesh(new T.TorusGeometry(1,.044,5,28),new T.MeshBasicMaterial({color:0xeaff9d}));
  const lines = [];
  for (let i=-3; i<=3; i++) {
    const x=i*.23, y=Math.sqrt(1-x*x);
    lines.push(x,-y,0,x,y,0,-y,x,0,y,x,0);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(lines,3));
  const web=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xf1f9c2,transparent:true,opacity:.82}));
  group.add(rim,web);
  return group;
}

function aimMesh() {
  const arc = .70, r = 7.05;
  const path = new T.Shape();
  path.moveTo(0,0);
  path.absarc(0,0,r,Math.PI/2-arc,Math.PI/2+arc,false);
  path.lineTo(0,0);
  const fill = new T.Mesh(new T.ShapeGeometry(path,32),new T.MeshBasicMaterial({
    color:0xd7562c, transparent:true, opacity:.32, depthWrite:false, side:T.DoubleSide,
  }));
  const line = new T.LineLoop(new T.BufferGeometry().setFromPoints(path.getPoints(32)),
    new T.LineBasicMaterial({color:0xffd58a,transparent:true,opacity:.82}));
  const g = object();
  g.add(fill,line);
  const outer = object();
  outer.add(g);
  g.rotation.x=Math.PI/2;
  return outer;
}

export function createWorld(host) {
  seed = 270530;
  const renderer = new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(1.65,window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.26;
  host.append(renderer.domElement);
  const scene = new T.Scene();
  scene.background = new T.Color(0x9da97c);
  scene.fog = new T.FogExp2(0xbac498,.021);
  scene.add(new T.HemisphereLight(0xfff1d3,0x67784b,2.2));
  const sun = new T.DirectionalLight(0xffe3ae,2.6);
  sun.position.set(-23,35,-18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,near:.8,far:104});
  sun.shadow.bias=-.00045;
  sun.shadow.normalBias=.065;
  scene.add(sun);
  landscape(scene);

  const player=explorer(), rex=dinosaur();
  scene.add(player.root,rex.root);
  const playerShadow=disk(0x302b1d,.65,.26), rexShadow=disk(0x302b1d,1.25,.25);
  const trackRing = new T.Mesh(new T.RingGeometry(1.52,1.62,42),
    new T.MeshBasicMaterial({color:0xf7f1b6,side:T.DoubleSide,transparent:true,opacity:.75,depthWrite:false}));
  trackRing.rotation.x=-Math.PI/2;
  const aim=aimMesh(), net=netMesh();
  scene.add(playerShadow,rexShadow,trackRing,aim,net);
  const particles = [];
  const dustMaterial = new T.MeshBasicMaterial({color:0xe8cb89,transparent:true,opacity:.55,depthWrite:false});
  for(let i=0;i<32;i++) {
    const m=new T.Mesh(geom.ico,dustMaterial.clone());
    m.visible=false;
    scene.add(m);
    particles.push({m,life:0,dx:0,dz:0});
  }
  let dustClock=0;
  const camera=new T.PerspectiveCamera(41,1,.1,112);
  const focus=V(0,0,0), desired=V(0,0,0), projection=V(0,0,0);
  const resize=()=>{
    const width=host.clientWidth,height=host.clientHeight;
    if(!width||!height)return;
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(host);
  resize();

  function render(state,dt,snap=false) {
    const p=state.player,d=state.rex;
    const running=Math.min(p.speed/5.2,1.25);
    const rexRunning=d.phase==='bite'?.6:Math.min(d.speed/4.9,1);
    const warn=d.phase==='windup'||d.phase==='bite';
    const catching=state.result==='won';
    player.root.position.set(p.x,0,p.z);
    player.root.rotation.y=p.heading;
    player.body.position.y=Math.abs(Math.sin(p.gait))*.105*running;
    player.body.rotation.x=.12*running;
    rex.root.position.set(d.x,0,d.z);
    rex.root.rotation.y=d.heading;
    rex.body.position.y=Math.abs(Math.sin(d.gait))*.14*rexRunning;
    rex.body.rotation.x=d.phase==='bite'?.22:catching?.17:d.phase==='windup'?-.15:.04;
    rex.head.rotation.x=warn?-.14:.05*Math.sin(d.gait);
    rex.jaw.rotation.x=d.phase==='windup'?.47+(1-d.timer)*.47:d.phase==='bite'?.75:.10+.08*Math.sin(d.gait);
    rex.tail.rotation.y=Math.sin(d.gait*.77)*(.15+rexRunning*.12);
    for(let i=0;i<2;i++) {
      const offset=i*Math.PI;
      const swing=Math.sin(p.gait+offset)*running;
      player.legs[i].leg.rotation.x=swing*.64;
      player.legs[i].knee.rotation.x=Math.max(0,swing)*.55;
      player.arms[i].rotation.x=-swing*.7-.09;
      const step=Math.sin(d.gait+offset)*rexRunning;
      rex.legs[i].leg.rotation.x=step*.62;
      rex.legs[i].knee.rotation.x=Math.max(0,step)*.56;
      rex.arms[i].rotation.x=.10+step*.27;
    }
    playerShadow.position.set(p.x,.021,p.z);
    rexShadow.position.set(d.x,.021,d.z-.16);
    trackRing.position.set(d.x,.035,d.z);
    trackRing.material.color.set(state.canCatch?0xe5ff77:warn?0xff8854:0xffe9a6);
    trackRing.material.opacity=state.canCatch?.97:.62;
    trackRing.scale.setScalar(state.canCatch?1.15:1);
    aim.position.set(d.x,.052,d.z);
    aim.rotation.y=d.heading;
    aim.visible=warn;
    aim.children[0].children[0].material.opacity=.27+Math.sin(d.timer*21)*.075;
    net.visible=!!state.net;
    if(state.net) {
      const n=state.net;
      const progress=Math.min(n.time/n.duration,1);
      const aimX=n.hit?d.x:n.x+Math.sin(n.heading)*5.2;
      const aimZ=n.hit?d.z:n.z+Math.cos(n.heading)*5.2;
      net.position.set(T.MathUtils.lerp(n.x,aimX,progress),1.25+Math.sin(progress*Math.PI)*1.45,
        T.MathUtils.lerp(n.z,aimZ,progress));
      net.rotation.set(catching?-Math.PI/2:-.3-progress*.85,0,progress*1.5);
      net.scale.setScalar(.20 + progress*(catching?1.65:1.15));
    }
    if(snap) {
      for(const particle of particles) {particle.life=0;particle.m.visible=false;}
    }
    dustClock-=dt;
    if(dustClock<=0&&dt>0&&(p.speed>3||d.speed>3)) {
      dustClock=.055;
      for(const a of [p,d]) {
        if(a.speed<3)continue;
        const dust=particles.find(({life})=>life<=0);
        if(!dust)continue;
        dust.life=.36;
        dust.dx=rand(-1.75,1.75);
        dust.dz=rand(-1.75,1.75);
        dust.m.position.set(a.x+rand(-.27,.27),.11,a.z+rand(-.27,.27));
        dust.m.visible=true;
      }
    }
    for(const dust of particles) {
      if(!dust.m.visible)continue;
      dust.life-=dt;
      if(dust.life<=0){dust.m.visible=false;continue;}
      dust.m.position.x+=dust.dx*dt;
      dust.m.position.z+=dust.dz*dt;
      dust.m.position.y+=.42*dt;
      dust.m.scale.setScalar(.1+(.36-dust.life)*.62);
      dust.m.material.opacity=dust.life*1.18;
    }

    const weight=state.distance<18?.40:.19;
    desired.set(T.MathUtils.lerp(p.x,d.x,weight),0,T.MathUtils.lerp(p.z,d.z,weight));
    focus.lerp(desired,snap?1:1-Math.exp(-dt*4.2));
    const narrow=Math.max(0,1.23-camera.aspect);
    const zoom=1+narrow*.34;
    camera.position.set(focus.x,19.4*zoom,focus.z+17.7*zoom);
    camera.lookAt(focus.x,.36,focus.z-1);
    renderer.render(scene,camera);
    projection.set(d.x,3.60,d.z).project(camera);
    return {x:(projection.x*.5+.5)*host.clientWidth,y:(.5-projection.y*.5)*host.clientHeight};
  }
  return {render};
}
