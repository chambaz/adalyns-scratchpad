const RescueScenery = (() => {
  const {part, material, bone, v, panel} = RescueArt;
  const rockShapes = [new THREE.IcosahedronGeometry(1, 0), new THREE.IcosahedronGeometry(1, 1)];
  const leaf = new THREE.ConeGeometry(1, 1, 7);
  const color = new THREE.Color();
  const transform = new THREE.Object3D();
  const paint = new THREE.MeshStandardMaterial({flatShading: true, roughness: .92});
  const sample = (x, z) => {
    const value = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
    return value - Math.floor(value);
  };

  function terrain(width, depth, x, z, snowy) {
    const indexed = new THREE.PlaneGeometry(width, depth, Math.ceil(width / 3.5), Math.ceil(depth / 3.5));
    indexed.rotateX(-Math.PI / 2);
    const vertices = indexed.attributes.position;
    for (let vertex = 0; vertex < vertices.count; vertex += 1) {
      const px = vertices.getX(vertex), pz = vertices.getZ(vertex);
      vertices.setXYZ(vertex, px + (sample(px,pz)-.5)*1.5,
        -.10+sample(pz,px)*.065, pz+(sample(px+27,pz+91)-.5)*1.5);
    }
    const geometry = indexed.toNonIndexed();
    indexed.dispose();
    const positions = geometry.attributes.position;
    const colors = [];
    for (let i = 0; i < positions.count; i += 3) {
      const px = positions.getX(i), pz = positions.getZ(i);
      const patch = Math.sin(px*.19+pz*.2)*.5 + Math.cos(pz*.16-px*.1)*.5;
      const grain = sample(px,pz) - .5;
      color.setHSL(snowy ? .59+patch*.034 : .432+patch*.024,
        snowy ? .34 : .37+patch*.10, snowy ? .67+patch*.068+grain*.09 : .300+patch*.053+grain*.069);
      color.convertSRGBToLinear();
      for (let j = 0; j < 3; j += 1) colors.push(color.r,color.g,color.b);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1}));
    mesh.position.set(x,0,z);
    mesh.receiveShadow = true;
    return mesh;
  }

  class Scatter {
    constructor() { this.entries = new Map(); }
    put(shape, tint, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
      transform.position.set(x,y,z);
      transform.scale.set(sx,sy,sz);
      transform.rotation.set(rx,ry,rz);
      transform.updateMatrix();
      if (!this.entries.has(shape)) this.entries.set(shape, []);
      this.entries.get(shape).push([transform.matrix.clone(), tint]);
    }
    draw(world, shadow = false) {
      for (const [shape, pieces] of this.entries) {
        const batch = new THREE.InstancedMesh(shape, paint, pieces.length);
        pieces.forEach(([matrix, tint], index) => {
          batch.setMatrixAt(index,matrix);
          batch.setColorAt(index,color.set(tint));
        });
        batch.castShadow = shadow;
        batch.receiveShadow = true;
        world.add(batch);
      }
    }
  }

  function forest(world, map, tile) {
    const stones = new Scatter(), details = new Scatter();
    const stone = [0x4d526d,0x555f79,0x545475,0x64687e];
    const mulch = [0x416d65,0x4b7a6c,0x547f77,0x5e8d7c];
    const w = map[0].length * tile, d = map.length * tile;
    world.add(terrain(w+100,d+100,w/2,d/2,false));
    for (let row=0;row<map.length;row+=1) {
      for(let col=0;col<map[row].length;col+=1) {
        const cell=map[row][col], x=(col+.5)*tile,z=(row+.5)*tile;
        const variance=sample(row,col), rotation=variance*Math.PI*2;
        if (cell==='#') {
          for (let i=0;i<3;i+=1) {
            const tx=x+(sample(row+i,col+5)-.5)*1.7;
            const tz=z+(sample(col+i,row+7)-.5)*1.9;
            stones.put(rockShapes[i%2],stone[(row+col+i)%stone.length],tx,1.0+i*(.64+variance*.58),tz,
              3.23-i*.31,2.2-i*.24,3.09-i*.32,.29,rotation+i*.58,.20);
          }
          if (variance>.63) {
            details.put(rockShapes[1],0x7a91a5,x+.31,2.73+variance*1.65,z,1.6,.48,1.28,.21,rotation,-.32);
          }
        } else if (cell!=='~') {
          for(let i=0;i<5;i+=1) {
            const tx=x+(sample(row+i+1,col+21)-.5)*4.9;
            const tz=z+(sample(col+i+2,row-17)-.5)*4.9;
            const height=.19+sample(tx,tz)*.51;
            if (variance<.87) {
              details.put(leaf,mulch[(row+col+i)%mulch.length],tx,height*.43,tz,.12,height,.17,
                -.35,rotation,.24);
              details.put(leaf,mulch[(row+col+i+1)%mulch.length],tx+.18,height*.39,tz,.10,height*.83,.12,
                .32,rotation,-.33);
            } else {
              details.put(rockShapes[0],0x657473,tx,height*.13,tz,height*.57,height*.23,height*.48,0,rotation,0);
            }
          }
          if (cell==='f' || cell==='t' || (variance>.965 && cell==='.' && row>1 && row<map.length-2)) {
            const height=.79+variance*.46;
            if (cell!=='t') world.add(treeAt(x,z,height,false,rotation));
            const plant = cell==='t' ? [0xdd9ac8,0xf5cac4,0xc2bdeb] : [0x7a9b8a,0x7aad96,0x648d81];
            for (let i=0;i<8;i+=1) {
              const dx=(sample(x+i,z)-.5)*4.5,dz=(sample(z+i,x)-.5)*4.5;
              details.put(rockShapes[0],plant[i%3],x+dx,.28+variance*.15,z+dz,.23,.27,.20,.1,rotation+i*.7,.38);
            }
          }
        }
      }
    }
    for (let i=0;i<55;i+=1) {
      const s = (i%2 ? 1 : -1);
      const horizontal = i%5>1;
      const x = horizontal ? sample(i,91)*(w+19)-9.5 : w*.5+s*(w*.5+2+sample(i,33)*9);
      const z = horizontal ? d*.5+s*(d*.5+1+sample(i,31)*10) : sample(i,31)*d;
      world.add(treeAt(x,z,1.0+sample(i,8)*.88,false,sample(i,2)*6));
    }
    for(const [col,row] of [[8.3,14.6],[13.8,14.4],[15.1,12.4],[20.4,11.6],[25.7,10.3],[24.8,6.3],
      [24.9,5.4],[22.4,1.3],[12.8,3.9],[17.5,1.7],[7.5,8.4],[8.4,12.2],[27.2,13.9]]) {
      crystals(details,(col+.5)*tile,(row+.5)*tile,sample(col,row),false);
    }
    for(const [col,row] of [[2.65,15.45],[5.5,14.62],[11.1,15.46],[15.55,14.1],[16.55,12.55],
      [20.1,11.45],[24.7,10.65],[24.5,9.65],[25.55,6.5],[22.58,5.2],[21.5,3.25],[18.9,1.45],[14.7,1.35],[24.4,15.45],[26,14.45]]) {
      world.add(lantern((col+.5)*tile,(row+.5)*tile,.80+sample(col,row)*.21));
    }
    stones.draw(world,true);
    details.draw(world,false);
  }

  function treeAt(x,z,size,snowy,rotation) {
    const tree=new THREE.Group();
    tree.position.set(x,0,z);
    tree.rotation.y=rotation;
    tree.scale.setScalar(size);
    bone(tree,0x594e65,v(0,0,0),v(.13,5.9,-.2),.41);
    for (let i=0;i<4;i+=1) {
      const width=2.16-i*.39, height=3.66-i*.25, y=3.4+i*1.24;
      part(tree,'spike',[0x355b64,0x3e6c74,0x497984,0x5d9398][i],.125*i,y,-.065*i,width,height,width,.075);
      if (snowy || i%2===1) {
        const snow=part(tree,'spike',snowy ? 0xd5e8ee : 0x86adaf,.125*i-.16,y+.36,-.065*i,width*.83,height*.88,width*.81,.094);
        snow.rotation.y=.15;
      }
    }
    return tree;
  }

  function mountains(world, width) {
    world.add(terrain(width+195,width+195,0,0,true));
    const scatter=new Scatter();
    for(let i=0;i<655;i+=1) {
      const x=(sample(i,19)-.5)*width, z=(sample(i,29)-.5)*width, size=.14+sample(i,20)*.64;
      scatter.put(rockShapes[i%2],[0xa3b8d1,0xbcd0e4,0xcde0ea,0x8ea6c5][i%4],x,.085,z,
        size,.09+size*.21,size*.64,0,i*.33,0);
    }
    for(let i=0;i<39;i+=1) {
      const edge=(i%2 ? -1 : 1)*(width*.52+sample(i,1)*36);
      const across=(sample(i,81)-.5)*(width+45);
      const x=i%3?across:edge, z=i%3?edge:across;
      scatter.put(rockShapes[1],[0x8198b6,0x7a90ac,0x91a9c7][i%3],x,2,z,
        13+sample(i,4)*17,13+sample(i,9)*42,15+sample(i,13)*20,.16,i*.51,-.19);
      const size=.84+sample(i,10)*.89;
      world.add(treeAt(x*.96,z*.96,size,true,i*.67));
    }
    for(const [x,z] of [[-120,75],[-116,68],[-106,61],[-89,59],[-75,25],[-51,25],[-22,5],
      [14,-37],[47,-24],[66,-17],[88,-66],[57,-55],[26,-42],[-19,-42],[-62,-65],[-104,-57],[-75,-104]]) {
      crystals(scatter,x,z,sample(x,z),true);
    }
    for(const [x,z,scale] of [[-125,88,1.4],[-126,74,1.6],[-119,69,.9],[-114,63,1.15],[-82,77,.94],[-79,69,1.1],
      [-96,86,.73],[-112,104,.94],[-115,110,1.44],[-119,98,1.08],[-73,6,1.15],[-52,-56,1.24],[-72,-72,1.16]]) {
      world.add(treeAt(x,z,scale,true,sample(x,z)*6.28));
    }
    for(const [x,z] of [[-115,92],[-104,85],[-93,71],[-71,47],[-51,32],[-15,9],[26,-18],[40,-38],[69,-40],
      [62,-50],[23,-59],[-24,-66],[-50,-66],[-79,-74],[-89,-74]]) {
      world.add(lantern(x,z,1.12+sample(x,z)*.31));
    }
    scatter.draw(world,false);
  }

  function crystals(scatter,x,z,variance,snowy) {
    const hues = snowy ? [0x809ec7,0x84becf,0xa5bcdf] : [0x7d8cc6,0x7cbec9,0xb297c5];
    for(let i=0;i<5;i+=1) {
      const size = (.5+i*.13)*(1+variance*.66);
      scatter.put(rockShapes[0],hues[i%3],x+(sample(x+i,z)-.5)*2.7,size*.48,z+(sample(z+i,x)-.5)*2.4,
        size*.39,size*1.35,size*.36,.21+i*.08,variance*6,-.17+i*.08);
    }
  }

  function trail(world, waypoints, width, snowy) {
    const curve = new THREE.CatmullRomCurve3(waypoints.map(([x,z])=>v(x,.025,z)));
    const edges = [], points = [], colors = [];
    const samples = Math.max(24, Math.ceil(curve.getLength()/1.45));
    for(let i=0;i<=samples;i+=1) {
      const p=curve.getPointAt(i/samples), d=curve.getTangentAt(i/samples);
      const side=v(-d.z,0,d.x);
      const deviation=1+Math.sin(i*.59)*.16+sample(i,p.z)*.10;
      edges.push([p.clone().addScaledVector(side,width*deviation),p,p.clone().addScaledVector(side,-width*deviation)]);
    }
    const shades=snowy?[0x9b9eba,0x9a9cb8,0xa1a1b9,0xaaa9bd]:[0x707072,0x777981,0x727b77,0x79817c];
    for(let i=0;i<samples;i+=1) {
      const a=edges[i], b=edges[i+1];
      for(const p of [a[0],a[1],b[0],b[0],a[1],b[1],a[1],a[2],b[1],b[1],a[2],b[2]])points.push(p.x,p.y,p.z);
      for(let face=0;face<4;face+=1) {
        color.set(shades[Math.floor(sample(i,face+5)*shades.length)]);
        for(let j=0;j<3;j+=1)colors.push(color.r,color.g,color.b);
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    const path=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1}));
    path.receiveShadow=true;
    world.add(path);
  }

  function peak(radius) {
    const root=new THREE.Group();
    const height=radius*2.38;
    const mesh=part(root,'facet',0x7f8eac,0,radius*.49,0,radius*1.28,height*.71,radius*1.12,.11);
    mesh.rotation.y=radius;
    const ridge=part(root,'facet',0x687995,-radius*.45,radius*.40,radius*.24,radius*.69,height*.51,radius*.69,-.22);
    ridge.rotation.y=radius*.23;
    part(root,'gem',0xd3e6f4,-radius*.13,height*.69,-radius*.02,radius*.63,height*.32,radius*.58,.16);
    part(root,'gem',0xb2cde6,radius*.23,height*.48,radius*.53,radius*.37,height*.32,radius*.38,-.03);
    return root;
  }

  function water(tile, x, z) {
    const root = new THREE.Group();
    const surface=part(root,'square',0x426d9a,0,.015,0,tile,.13,tile);
    surface.material=new THREE.MeshStandardMaterial({color:0x496f9b,emissive:0x5496b9,emissiveIntensity:.24,roughness:.30});
    surface.castShadow=false;
    for(let i=0;i<6;i+=1) {
      const tx=(sample(x+i,z)-.5)*5.15,tz=(sample(z+i,x)-.5)*5.15;
      const streak=part(root,'square',0x80b9ce,tx,.083,tz,.21+sample(x+i,z+4)*.73,.018,.041);
      streak.castShadow=false;
      streak.rotation.y=-.18;
    }
    root.position.set(x,.02,z);
    return {root,surface};
  }

  function cage(height, width, depth) {
    const root=new THREE.Group();
    const metal=0x61708b, rim=0x9da8c2, brass=0xf0c482;
    for(const x of [-width/2,width/2]) {
      for(const z of [-depth/2,depth/2]) {
        part(root,'square',metal,x,0,z,.23,height+.55,.23);
        part(root,'gem',rim,x,height*.5+.2,z,.26,.38,.26);
      }
    }
    for (const y of [-height/2,height/2]) {
      for(const z of [-depth/2,depth/2]) part(root,'square',rim,0,y,z,width+.26,.14,.17);
      for(const x of [-width/2,width/2]) part(root,'square',rim,x,y,0,.17,.14,depth+.26);
    }
    for(let i=-2;i<=2;i+=1) {
      for(const s of [-1,1]) {
        part(root,'cylinder',metal,i*width/6,0,s*depth/2,.052,height,.052);
        part(root,'cylinder',metal,s*width/2,0,i*depth/6,.052,height,.052);
      }
    }
    part(root,'square',metal,0,-height/2-.12,0,width+.26,.19,depth+.26);
    part(root,'square',brass,0,-.12,depth/2+.12,.48,.59,.28);
    part(root,'gem',0x413957,0,-.14,depth/2+.28,.068,.132,.042);
    const lock=part(root,'gem',0xfaddad,0,.24,depth/2+.06,.23,.235,.16);
    lock.material=material(0xfaddad,.28);
    return root;
  }

  function gate(scale) {
    const root = new THREE.Group();
    const stone=0x717ca4, frost=0xcbdff1, gold=0xddbd8e;
    for(const side of [-1,1]){
      part(root,'facet',stone,side*3.08,.41,0,1.35,.68,1.20,.12*side);
      part(root,'facet',stone,side*2.93,2.08,0,.77,2.28,.78,-.064*side);
      part(root,'facet',0x9bb3c9,side*2.89,2.31,.23,.48,1.73,.56,-.11*side);
      part(root,'facet',frost,side*2.67,4.22,-.012,.99,.49,.87,side*.37);
      part(root,'gem',gold,side*2.98,2.53,.87,.275,.43,.17);
    }
    const arc=new THREE.Mesh(new THREE.TorusGeometry(2.56,.25,7,32,Math.PI),
      material(0xffd99b,.64));
    arc.position.y=3.07;
    root.add(arc);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(2.76,.075,6,32,Math.PI),material(0xffefc4,.42));
    rim.position.set(0,3.07,.11);
    root.add(rim);
    const stoneTop=part(root,'gem',0xdad0fa,0,5.82,.06,.52,.67,.42);
    stoneTop.material=material(0xdad0fa,.23);
    const aura=new THREE.Mesh(new THREE.CircleGeometry(2.42,38),new THREE.MeshBasicMaterial({
      color:0xffd49d,transparent:true,opacity:.24,side:THREE.DoubleSide,depthWrite:false,
    }));
    aura.position.set(0,3.07,-.07);
    root.add(aura);
    part(root,'facet',stone,0,.19,.02,3.61,.38,1.26);
    root.scale.setScalar(scale);
    root.userData.aura=aura;
    return root;
  }

  function lantern(x,z,scale) {
    const root=new THREE.Group();
    root.position.set(x,0,z);
    root.scale.setScalar(scale);
    part(root,'facet',0x5a6381,0,.45,0,.74,.64,.67);
    part(root,'square',0x625675,0,1.16,0,.44,1.28,.43);
    const lamp=part(root,'gem',0xffd1a0,0,1.99,0,.48,.59,.46);
    lamp.material=material(0xffd1a0,.55);
    part(root,'spike',0x6a5e81,0,2.39,0,.55,.43,.51);
    return root;
  }

  function beacon(colorValue) {
    const group=new THREE.Group();
    const glow=new THREE.MeshBasicMaterial({color:colorValue, transparent:true, opacity:.68, side:THREE.DoubleSide,depthWrite:false});
    const ring=new THREE.Mesh(new THREE.RingGeometry(2.26,2.40,36),glow);
    ring.rotation.x=-Math.PI/2;
    group.add(ring);
    const shard=part(group,'gem',colorValue,0,5.7,0,.29,.52,.29);
    shard.material=new THREE.MeshBasicMaterial({color:colorValue});
    shard.castShadow=false;
    return {group,ring,shard};
  }

  function aura(colorValue, length, angle) {
    const shape=new THREE.Shape();
    shape.moveTo(0,0);
    shape.absarc(0,0,length,Math.PI/2-angle,Math.PI/2+angle,false);
    shape.lineTo(0,0);
    const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape,26),new THREE.MeshBasicMaterial({
      color:colorValue,transparent:true,opacity:.4,side:THREE.DoubleSide,depthWrite:false,
    }));
    const outline=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(shape.getPoints(26)),
      new THREE.LineBasicMaterial({color:0xffd5aa,transparent:true,opacity:.9,depthWrite:false}));
    const sector=new THREE.Group(), group=new THREE.Group();
    sector.add(mesh,outline);
    sector.rotation.x=Math.PI/2;
    group.add(sector);
    group.visible=false;
    return {group, mesh};
  }

  function flakes(x,z,width,depth,snowy) {
    const positions=new Float32Array(360*3);
    for(let i=0;i<360;i+=1) {
      positions[i*3]=(sample(i,2)-.5)*width+x;
      positions[i*3+1]=1+sample(i,19)*38;
      positions[i*3+2]=(sample(i,24)-.5)*depth+z;
    }
    const geo=new THREE.BufferGeometry();
    const attr=new THREE.BufferAttribute(positions,3);
    geo.setAttribute('position',attr);
    const dust=new THREE.Points(geo,new THREE.PointsMaterial({
      color:snowy?0xe3f8ff:0xa9ecde,size:snowy?.205:.155,transparent:true,opacity:.56,depthWrite:false,
    }));
    return {dust, tick(delta) {
      for(let i=0;i<positions.length;i+=3) {
        positions[i]+=(snowy?1.1:.29)*delta;
        positions[i+1]-=(snowy?1.75:.31)*delta;
        if(positions[i]>x+width/2) positions[i]-=width;
        if(positions[i+1]<.5) positions[i+1]+=39;
      }
      attr.needsUpdate=true;
    }};
  }

  function lights(scene, snowy) {
    scene.add(new THREE.HemisphereLight(snowy?0xf2f4ff:0xd3ecff, snowy?0x59718d:0x3c5278, 1.45));
    const sun=new THREE.DirectionalLight(snowy?0xffe0c4:0xffe6cb,2.38);
    sun.castShadow=true;
    sun.shadow.mapSize.set(1024,1024);
    Object.assign(sun.shadow.camera,{left:-37,right:37,top:37,bottom:-37,near:2,far:140});
    sun.shadow.bias=-.00035;
    sun.shadow.normalBias=.13;
    scene.add(sun,sun.target);
    return (focus) => {
      const x=Math.round(focus.x*.5)*2,z=Math.round(focus.z*.5)*2;
      sun.target.position.set(x,0,z);
      sun.position.set(x-29,53,z-24);
    };
  }

  return {forest,mountains,trail,peak,treeAt,water,cage,gate,lantern,beacon,aura,flakes,lights};
})();
