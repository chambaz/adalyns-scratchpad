/* Shared WebGL models and scenery for both chapters. */
const RescueArt = (() => {
  const G = {
    gem: new THREE.IcosahedronGeometry(1, 0),
    facet: new THREE.IcosahedronGeometry(1, 1),
    square: new THREE.BoxGeometry(1, 1, 1),
    cylinder: new THREE.CylinderGeometry(1, 1, 1, 9),
    taper: new THREE.CylinderGeometry(.57, 1, 1, 8),
    spike: new THREE.ConeGeometry(1, 1, 7),
  };
  const materials = new Map();
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const vertical = v(0, 1, 0);
  const group = () => new THREE.Group();

  function material(color, glow = 0) {
    const key = color + ':' + glow;
    if (!materials.has(key)) {
      materials.set(key, new THREE.MeshStandardMaterial({
        color, roughness: .82, flatShading: true,
        emissive: color, emissiveIntensity: glow,
      }));
    }
    return materials.get(key);
  }

  function part(parent, shape, color, x, y, z, sx, sy, sz, rotation = 0) {
    const mesh = new THREE.Mesh(G[shape], material(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.z = rotation;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function joint(parent, x, y, z) {
    const pivot = group();
    pivot.position.set(x, y, z);
    parent.add(pivot);
    return pivot;
  }

  function bone(parent, color, a, b, width, shape = 'taper') {
    const direction = b.clone().sub(a);
    const middle = a.clone().lerp(b, .5);
    const piece = part(parent, shape, color, middle.x, middle.y, middle.z, width, direction.length(), width);
    piece.quaternion.setFromUnitVectors(vertical, direction.normalize());
    return piece;
  }

  function panel(parent, points, indices, color) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const paint = material(color).clone();
    paint.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(geometry, paint);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function facetedSkirt(parent) {
    const bands = [
      [1.14, .68, 1.08], [1.75, .61, 1.00], [2.43, .58, .76], [3.07, .49, .54],
    ];
    const points = [], colors = [], tint = new THREE.Color();
    const at = (row, index) => {
      const [y, depth, width] = bands[row];
      const phase = index * Math.PI / 6;
      const fold = index % 2 ? .89 : 1.08;
      return [Math.sin(phase) * width * fold, y + (row === 0 ? Math.cos(phase + 1) * .21 : 0),
        Math.cos(phase) * depth * fold];
    };
    for (let row = 0; row < bands.length - 1; row += 1) {
      for (let index = 0; index < 12; index += 1) {
        const a = at(row, index), b = at(row, index + 1);
        const c = at(row + 1, index), d = at(row + 1, index + 1);
        points.push(...a, ...b, ...c, ...b, ...d, ...c);
        for (let tri = 0; tri < 2; tri += 1) {
          tint.set([0x4988c8, 0x88d4f5, 0x6aaeed, 0x517fc8][(row * 2 + index + tri) % 4]);
          for (let i = 0; i < 3; i += 1) colors.push(tint.r, tint.g, tint.b);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      vertexColors: true, side: THREE.DoubleSide, flatShading: true, roughness: .69,
    }));
    mesh.castShadow = true;
    parent.add(mesh);
  }

  function face(parent, y, skin, hair, iris, stern, adorned = true) {
    const head = joint(parent, 0, y, 0);
    part(head, 'facet', skin, 0, 0, 0, .72, .89, .63);
    part(head, 'facet', skin, 0, -.33, .04, .57, .52, .59);
    part(head, 'facet', hair, 0, .25, -.17, .76, .74, .62);
    part(head, 'gem', skin, 0, -.072, .617, .151, .157, .151);
    part(head, 'facet', stern ? 0x9a564d : 0xb55f73, 0, -.37, .546, .215, .049, .078, stern ? -.11 : .035);
    for (const side of [-1, 1]) {
      const x = side * .29;
      part(head, 'facet', skin, side * .67, -.10, -.15, .159, .218, .159);
      part(head, 'facet', 0x2d2839, x, .118, .535, .243, .126, .10, side * .06);
      part(head, 'facet', 0xfff4e9, x, .106, .583, .213, .104, .083, side * .06);
      part(head, 'facet', iris, x + .024, .109, .654, .104, .101, .040);
      part(head, 'facet', 0x241c2f, x + .032, .108, .682, .054, .072, .028);
      part(head, 'gem', 0xffffff, x + .062, .146, .704, .031, .034, .019);
      part(head, 'facet', hair, x, .302, .556, .225, .049, .058, side * (stern ? .25 : .09));
      if (stern) {
        part(head, 'facet', hair, side * .602, -.12, .16, .109, .333, .143, side * -.25);
      } else if (adorned) {
        part(head, 'facet', 0xe68c99, side * .411, -.171, .507, .136, .051, .058);
        part(head, 'gem', 0xb5f6ff, side * .698, -.285, -.05, .09, .129, .092);
      }
    }
    return head;
  }

  function humanoid(isHans, giant = false) {
    const root = group();
    const body = joint(root, 0, 0, 0);
    const arms = [], legs = [];
    const blue = 0x70c7ec, ink = 0x2c395c, skin = isHans ? 0xe4a887 : 0xffceb6;
    const ivory = 0xf4f0e6, gold = 0xf2c57d;
    const hair = isHans ? 0x8c3c28 : 0xe9e7ce;
    const head = face(body, 4.78, skin, hair, isHans ? 0x576e65 : 0x487caf, isHans);
    part(body, 'cylinder', skin, 0, 4.07, 0, .278, .58, .28);
    if (isHans) {
      part(body, 'facet', ivory, 0, 3.39, 0, 1.02, 1.15, .58);
      part(body, 'taper', ivory, 0, 2.39, -.08, .83, 1.34, .55);
      part(body, 'cylinder', ink, 0, 4.04, .02, .40, .39, .39);
      part(body, 'square', 0xb65b63, 0, 3.98, .409, .27, .29, .15);
      part(body, 'square', 0x37496e, 0, 3.28, .515, .25, 1.81, .09, -.57);
      for (const x of [-.22, .22]) {
        for (let i = 0; i < 4; i += 1) {
          part(body, 'gem', gold, x, 2.69 + i * .27, .572, .064, .071, .052);
        }
      }
      for (const side of [-1,1]) {
        part(body, 'facet', gold, .85 * side, 3.86, -.03, .35, .16, .49, .15 * side);
      }
      part(head, 'facet', 0xa95332, -.24, .52, .31, .52, .27, .37, .34);
      part(head, 'facet', 0x6b2e24, .36, .44, .24, .363, .239, .41, -.24);
      const tails = [[-1,3.21,-.36],[1,3.21,-.36],[.89,1.28,-.72],[.12,1.57,-.74],[-.19,1.58,-.74],[-.88,1.32,-.72]];
      panel(body, tails, [0,1,3,1,2,3,0,4,5,0,3,4], 0x942e47);
    } else {
      facetedSkirt(body);
      part(body, 'facet', blue, 0, 3.46, 0, .82, .77, .54);
      part(body, 'facet', 0xe2f3fc, 0, 3.81, .12, .74, .19, .49);
      part(body, 'cylinder', 0xa6eeff, 0, 2.98, 0, .60, .17, .55);
      const cape = joint(body, 0, 3.80, -.34);
      panel(cape, [[-.63,0,0],[.63,0,0],[1.22,-2.62,-.62],[.16,-2.83,-.90],[-1.20,-2.60,-.82],[0,-1.27,-.33]],
        [0,1,5,1,2,5,2,3,5,3,4,5,4,0,5], 0x7d81d5);
      panel(cape, [[-.63,0,.018],[0,-1.27,-.29],[.16,-2.83,-.86],[-1.20,-2.60,-.78]],
        [0,1,3,1,2,3], 0x9db7e9);
      for (const [x,y,z] of [[-.3,-1.45,-.38],[-.6,-2.13,-.64],[.6,-1.90,-.53],[.20,-2.31,-.67]]) {
        part(cape, 'gem', 0xd5f3ff, x, y, z, .076, .19, .054);
      }
      part(body, 'gem', 0xe5fbff, 0, 3.64, .592, .137, .247, .080);
      root.userData.cape = cape;

      part(head, 'facet', 0xf9ecd0, -.30, .57, .27, .49, .25, .43, .36);
      part(head, 'facet', 0xfff2d8, -.46, .32, .40, .343, .18, .19, .72);
      part(head, 'facet', 0xdbcfb3, .53, .27, -.14, .343, .52, .39, .27);
      const braid = joint(body, .63, 5.02, -.25);
      for (let i = 0; i < 8; i += 1) {
        const y = -.18 - i*.224;
        const z = Math.min(.77, -.06 + i*.15);
        const x = .20 + Math.sin(i*.72)*.083 + (i % 2 ? -.057 : .057);
        const size = .225 - i*.011;
        part(braid,'facet', i % 2 ? 0xfff0cb : 0xdac8a5, x, y, z, size, size * 1.1, size, i % 2 ? -.48 : .48);
      }
      part(braid,'gem', 0x76d4ef,.10,-1.91,.82,.11,.10,.106);
      part(braid,'spike',0xf9eac5,.10,-2.03,.83,.133,.30,.125,Math.PI+.16);
      root.userData.braid = braid;
      for (const side of [-1, 1]) {
        part(head, 'gem', 0xd3f2ff, side * .25, .81, .22, .16, .22, .096, side * -.34);
      }
      part(head, 'gem', 0xbbf8ff, 0, .90, .23, .153, .30, .110);
    }

    for (const side of [-1, 1]) {
      const arm = joint(body, side * .833, 3.77, 0);
      arm.rotation.z = side * -.16;
      part(arm, 'facet', isHans ? ivory : 0x80c8f1, 0, -.37, .0, .267, .514, .277);
      part(arm, 'taper', isHans ? ivory : 0x6da7e4, 0, -1.00, .042, .189, .61, .177, side * -.06);
      part(arm, 'cylinder', isHans ? gold : 0xc6eaf8, 0, -1.28, .047, .206, .113, .191);
      part(arm, 'facet', isHans ? 0x703350 : skin, 0, -1.49, .075, .205, .235, .183);
      arms.push(arm);
      const leg = joint(body, side * (isHans ? .42 : .35), 1.86, .0);
      part(leg, 'facet', isHans ? ink : 0x576bb2, 0, -.44, 0, .25, .65, .251);
      part(leg, 'taper', isHans ? 0x29314b : 0x6e64ac, 0, -1.02, .039, .208, .81, .222);
      part(leg, 'facet', isHans ? 0x313346 : 0x837ec3, 0, -1.61, .182, .23, .253, .412);
      legs.push(leg);
    }
    if (giant) {
      root.scale.setScalar(2.02);
      const potion = part(body, 'gem', 0xbeadff, 0, 3.78, .605, .188, .214, .112);
      potion.material = material(0xbeadff, .52);
    }
    root.userData.body = body;
    root.userData.arms = arms;
    root.userData.legs = legs;
    return root;
  }

  function animalEye(parent, x, y, z, iris, width) {
    const side = Math.sign(x);
    part(parent, 'facet', 0x272845, x, y, z, .092, width, width*1.17);
    part(parent, 'facet', iris, x+side*.068, y+.003, z+.038, .048, width*.77, width*.80);
    part(parent, 'facet', 0x26223a, x+side*.098, y+.008, z+.066, .024, width*.64, width*.42);
    part(parent, 'gem', 0xfff8ed, x+side*.120, y+width*.32, z+.095, .019, width*.21, width*.20);
  }

  function unicorn() {
    const root = group();
    const body = joint(root, 0, 0, 0);
    const coat = 0xf6edf8, white = 0xfffaf8, shaded = 0xcbbce1, rose = 0xc089bd;
    const mane = [0xc288da, 0x957aca, 0xeab1d8, 0xb3c9f5];
    part(body, 'facet', coat,0,2.25,-.26,.86,.94,1.54);
    part(body, 'facet', white,0,2.31,.74,.74,.94,.80);
    part(body, 'facet', shaded,0,1.93,-.27,.71,.54,1.13);
    const neck = part(body,'facet',white,0,3.00,1.05,.59,1.13,.64);
    neck.rotation.x=.49;
    const head=joint(body,0,3.87,1.68);
    part(head,'facet',coat,0,.02,.039,.52,.61,.67);
    part(head,'facet',white,0,-.33,.47,.375,.429,.584);
    part(head,'facet',0xd6bedb,0,-.45,.833,.351,.24,.283);
    bone(head,0xffce99,v(0,.47,.27),v(0,1.50,.64),.158,'spike');
    for(let i=0;i<4;i+=1) {
      part(head,'cylinder',0xe6abd3,0,.61+i*.175,.32+i*.06,.125-i*.025,.042,.13-i*.025);
    }
    for (const side of [-1,1]) {
      part(head,'facet',white,side*.31,.55,-.27,.181,.398,.176,side*-.16);
      part(head,'facet',rose,side*.32,.61,-.155,.108,.251,.072,side*-.16);
      animalEye(head,side*.453,.106,.19,0x8862bc,.145);
      part(head,'gem',0x8e6d92,side*.255,-.397,.901,.071,.063,.069);
    }
    for (let i=0;i<6;i+=1) {
      part(body,'facet',mane[i%4],.22+Math.sin(i*1.1)*.17,4.12-i*.323,1.33-i*.31,.37,.45,.465,.28);
    }
    part(head,'facet',mane[2],.18,.50,.29,.37,.18,.45,-.45);
    const tail = joint(body,0,2.62,-1.54);
    for(let i=0;i<5;i+=1) {
      part(tail,'facet',mane[i%4],Math.sin(i*.55)*.25,-i*.30,-.22-i*.30,.30-i*.02,.38,.46);
    }
    const legs=[];
    for (const z of [-.96,.97]) {
      for (const x of [-.53,.53]) {
        const leg=joint(root,x,2.21,z);
        part(leg,'facet',coat,0,-.38,0,.262,.61,.299);
        part(leg,'taper',white,0,-1.12,-.09,.171,.96,.172);
        part(leg,'facet',0x7673a3,0,-1.85,.035,.241,.33,.315);
        legs.push(leg);
      }
    }
    const saddle = part(body,'facet',0xa78ed7,0,2.98,-.35,.74,.124,.607);
    saddle.rotation.x = -.13;
    root.userData = {body,tail,legs};
    return root;
  }

  function dragonWing(body, side) {
    const wing=joint(body,side*.59,2.63,-.08);
    const outline = [[0,0,0],[side*1.08,1.30,-.47],[side*2.45,1.57,-1.24],[side*2.11,.57,-1.54],
      [side*2.71,.44,-2.16],[side*1.63,.14,-1.96],[side*1.80,-.30,-2.33],[side*.70,-.24,-1.42]];
    const fingers = [2,4,6];
    panel(wing,outline,[0,1,2,0,2,3,0,3,4,0,4,5,0,5,6,0,6,7],0xc486d6);
    panel(wing,outline.map(([x,y,z])=>[x,y-.028,z]),[0,2,3,0,4,5,0,6,7],0x8670bd);
    bone(wing,0x6377bb,v(...outline[0]),v(...outline[1]),.148);
    for(const finger of fingers) {
      bone(wing,0x7e70bb,v(...outline[1]),v(...outline[finger]),.081);
    }
    return wing;
  }

  function dragon() {
    const root=group(),body=joint(root,0,0,0);
    const cobalt=0x6482c4, light=0x8299dc, shadow=0x515e9d, belly=0xb7a9da, horn=0xe5e9f6;
    part(body,'facet',cobalt,0,1.96,-.25,.814,.869,1.43);
    part(body,'facet',belly,0,1.63,.37,.676,.62,1.07);
    part(body,'facet',light,0,2.48,.68,.647,.93,.632);
    const head=joint(body,0,3.30,1.08);
    part(head,'facet',cobalt,0,.10,.23,.71,.612,.725);
    part(head,'facet',light,0,-.085,.79,.615,.398,.689);
    part(head,'facet',belly,0,-.355,.68,.524,.201,.652);
    part(head,'facet',shadow,0,-.279,.87,.512,.052,.535);
    for(const side of [-1,1]) {
      animalEye(head,side*.610,.263,.51,0xf9c785,.174);
      part(head,'facet',shadow,side*.545,.437,.435,.224,.123,.296,side*-.15);
      part(head,'gem',0x55699f,side*.278,.13,1.242,.082,.075,.104);
      bone(head,horn,v(side*.42,.48,-.03),v(side*.64,1.03,-.44),.157);
      bone(head,horn,v(side*.64,1.03,-.44),v(side*.55,1.31,-.76),.084,'spike');
      bone(head,light,v(side*.63,.12,.04),v(side*1.0,.38,-.34),.157,'spike');
      part(head,'spike',horn,side*.45,-.312,.85,.087,.157,.076,Math.PI);
    }
    const tail=joint(body,0,1.93,-1.19);
    const curve=[v(0,0,0),v(0,-.10,-.75),v(.18,.04,-1.42),v(.41,.27,-1.95),v(.58,.49,-2.32)];
    for(let i=0;i<curve.length-1;i+=1) {
      bone(tail,cobalt,curve[i],curve[i+1],.34-i*.065);
    }
    for(const side of [-1,1]) {
      bone(tail,0xb287d7,curve.at(-1),v(.57+side*.35,.72,-2.82),.114,'spike');
    }
    for(let i=0;i<5;i+=1) {
      part(body,'spike',0xaf87d2,0,2.67-i*.097,.68-i*.43,.177,.53-i*.045,.225,-.06).rotation.x=-.50;
    }
    const legs=[];
    for(const z of [-.87,.66]) {
      for(const side of [-1,1]) {
        const leg=joint(root,side*.61,1.68,z);
        part(leg,'facet',shadow,0,-.31,0,.381,.584,.419);
        part(leg,'facet',cobalt,0,-.76,-.02,.246,.463,.262);
        part(leg,'facet',light,0,-1.36,.153,.294,.231,.404);
        for(let i=-1;i<=1;i+=1) {
          part(leg,'spike',horn,i*.131,-1.36,.445,.055,.172,.057).rotation.x=Math.PI/2;
        }
        legs.push(leg);
      }
    }
    const wings=[dragonWing(body,-1),dragonWing(body,1)];
    root.userData={body,tail,wings,legs};
    return root;
  }

  function animateUnicorn(group, elapsed, moving, flying) {
    const {body, tail, legs} = group.userData;
    body.position.y = Math.sin(elapsed * 7) * (flying ? .16 : moving ? .12 : .04);
    tail.rotation.y = Math.sin(elapsed * 5.2) * .24;
    legs.forEach((leg, index) => {
      const diagonal = index === 0 || index === 3;
      leg.rotation.x = flying ? 1.08 : Math.sin(elapsed * 9 + (diagonal ? Math.PI : 0)) * (moving ? .48 : .035);
    });
  }

  function animateDragon(group, elapsed, moving) {
    const {body, tail, wings, legs} = group.userData;
    body.position.y = Math.sin(elapsed * 5.4) * (moving ? .22 : .05);
    tail.rotation.y = Math.sin(elapsed * 4.9) * .3;
    wings[0].rotation.z = Math.sin(elapsed * 7.2) * (moving ? .46 : .12) - .14;
    wings[1].rotation.z = -wings[0].rotation.z;
    legs.forEach((leg, index) => {
      leg.rotation.x = Math.sin(elapsed * 8.5 + index * 1.4) * (moving ? .34 : .055);
    });
  }

  function christoph() {
    const root = group(), body = joint(root, 0, 0, 0);
    const skin = 0xe5ad84, hair = 0xc99454, wool = 0x44516c, deepWool = 0x30394e;
    const fleece = 0xd0b69a, fleeceShade = 0xa58d7d, scarfRed = 0xa55068, leather = 0x70463e;
    const arms = [], legs = [];
    const head = face(body, 4.82, skin, hair, 0x6b6347, false, false);
    head.scale.set(1.08, .97, 1.01);
    part(head, 'facet', 0xb1804c, .44, .28, -.08, .37, .49, .52, -.33);
    part(head, 'facet', 0xe1b474, -.20, .54, .30, .62, .28, .48, .30);
    part(head, 'facet', 0xc68d50, .33, .46, .40, .31, .23, .31, -.38);
    part(head, 'facet', 0xe9bf83, -.42, .34, .45, .35, .16, .22, .58);
    part(body, 'facet', skin, 0, 4.12, .03, .31, .42, .28);

    part(body, 'facet', wool, 0, 3.39, -.03, 1.04, .88, .62);
    part(body, 'taper', deepWool, 0, 2.52, -.02, .95, 1.36, .60);
    part(body, 'cylinder', fleeceShade, 0, 2.01, -.01, .95, .19, .58);
    part(body, 'facet', fleeceShade, 0, 3.99, -.19, .81, .36, .61);
    part(body, 'facet', fleece, 0, 4.02, .12, .74, .30, .46);
    part(body, 'facet', scarfRed, 0, 4.14, .19, .61, .21, .51);
    for (const side of [-1, 1]) {
      const x = side * .68;
      part(body, 'facet', fleece, x, 3.83, -.06, .37, .22, .49, side * -.28);
      part(body, 'facet', fleece, side * .49, 3.59, .48, .18, .36, .13, side * -.34);
      part(body, 'square', leather, side * .52, 2.47, .38, .34, .32, .17, side * -.13);
      part(body, 'gem', 0xdba774, side * .53, 2.53, .47, .055, .061, .041);
    }
    const scarf = joint(body, -.29, 4.05, -.26);
    panel(scarf, [[-.24,.03,0],[.17,.03,0],[.16,-.48,-.44],[.29,-.97,-.92],
      [-.11,-.92,-.95],[-.30,-.47,-.40]], [0,1,2,0,2,5,5,2,3,5,3,4], scarfRed);
    panel(scarf, [[-.128,-.83,-.871],[.238,-.866,-.853],[.215,-.793,-.792],[-.16,-.76,-.798]],
      [0,1,2,0,2,3], 0xd18688);
    const bundle = part(body, 'facet', leather, .08, 3.17, -.57, .72, .72, .375);
    bundle.rotation.y = .20;
    part(body, 'facet', 0x9b6a50, .06, 3.47, -.79, .62, .26, .245);
    bone(body, 0x936452, v(-.63,3.78,.42), v(.64,2.40,.43), .098, 'cylinder');
    part(body, 'gem', 0xd9a972, -.09, 3.18, .57, .13, .12, .07);
    part(body, 'square', 0xb58263, .09, 3.12, -.91, .14, .45, .08);
    part(body, 'facet', 0xbeb0a5, .05, 3.78, -.68, .65, .159, .234);

    for (const side of [-1, 1]) {
      const arm = joint(body, side * .87, 3.79, -.02);
      arm.rotation.z = side * -.14;
      part(arm, 'facet', wool, 0, -.39, 0, .32, .55, .31);
      part(arm, 'facet', deepWool, 0, -.96, .10, .24, .43, .25);
      part(arm, 'facet', fleeceShade, 0, -1.21, .16, .263, .16, .267);
      part(arm, 'facet', leather, 0, -1.41, .20, .246, .228, .228);
      part(arm, 'facet', 0x916250, side * -.136, -1.36, .35, .125, .15, .112);
      arms.push(arm);

      const leg = joint(body, side * .41, 1.93, -.02);
      part(leg, 'facet', 0x445164, 0, -.45, 0, .29, .64, .27);
      part(leg, 'taper', 0x594248, 0, -1.18, .09, .268, .83, .26);
      part(leg, 'facet', fleeceShade, 0, -.90, .06, .273, .19, .27);
      part(leg, 'facet', leather, 0, -1.65, .22, .275, .248, .442);
      part(leg, 'square', 0x3b3542, 0, -1.84, .19, .419, .103, .62);
      legs.push(leg);
    }
    root.userData = {body, head, scarf, arms, legs, gait: 0};
    return root;
  }

  function sven() {
    const root = group(), body = joint(root, 0, 0, 0);
    const fur = 0x967057, sable = 0x674c46, flank = 0xa17c60;
    const cream = 0xe6ccab, pale = 0xc6a88e, antler = 0xc8a17d;
    const brow = 0x78574c, hoof = 0x4c414b, harness = 0x7b4148, brass = 0xe9b871;
    part(body, 'facet', sable, 0, 2.31, -.69, .99, .91, 1.41);
    part(body, 'facet', fur, 0, 2.59, -.02, 1.04, .99, 1.61);
    part(body, 'facet', flank, 0, 2.50, .87, .99, 1.0, .89);
    part(body, 'facet', pale, 0, 2.11, .38, .80, .53, 1.02);
    part(body, 'facet', sable, 0, 3.28, -.52, .74, .27, 1.13);
    const tail = joint(body, 0, 2.79, -1.75);
    const rump = part(tail, 'facet', cream, 0, -.15, -.08, .296, .384, .40);
    rump.rotation.x = .49;
    part(tail, 'facet', sable, 0, -.04, -.19, .259, .16, .33);

    const neck = part(body, 'facet', sable, 0, 3.24, 1.17, .74, 1.06, .68);
    neck.rotation.x = .37;
    part(body, 'facet', cream, 0, 3.16, 1.39, .66, .93, .65).rotation.x = .38;
    part(body, 'gem', pale, -.24, 2.88, 1.68, .38, .59, .34, .24);
    part(body, 'gem', cream, .18, 3.38, 1.69, .43, .48, .46, -.20);
    part(body, 'facet', harness, 0, 3.51, 1.38, .696, .129, .65).rotation.x = .42;
    part(body, 'gem', brass, 0, 3.43, 2.02, .166, .191, .17);
    part(body, 'square', 0x81594a, 0, 3.40, 2.17, .115, .035, .056);
    for (const side of [-1,1]) {
      bone(body, harness, v(side*.65,3.38,1.39), v(side*.81,2.54,.95), .08, 'cylinder');
      part(body, 'gem', brass, side*.79, 2.67, 1.15, .122, .15, .10);
    }

    const head = joint(body, 0, 4.08, 1.44);
    part(head, 'facet', fur, 0, .05, .14, .67, .65, .77);
    part(head, 'facet', cream, 0, -.24, .51, .55, .42, .64);
    part(head, 'facet', pale, 0, -.37, .88, .52, .307, .53);
    part(head, 'facet', 0x57434a, 0, -.22, 1.17, .46, .24, .28);
    part(head, 'facet', 0x8d6d6c, -.11, -.105, 1.243, .217, .081, .085);
    part(head, 'facet', 0x885b54, 0, -.52, 1.02, .34, .043, .17);
    part(head, 'facet', flank, 0, .55, .12, .38, .26, .45, .12);
    for (const side of [-1, 1]) {
      animalEye(head, side*.548, .15, .46, 0x936d4c, .157);
      part(head, 'facet', brow, side*.529, .31, .455, .144, .10, .23, side*.15);
      const ear = part(head, 'facet', sable, side*.63, .44, -.13, .42, .21, .241, side*.51);
      ear.rotation.y = side*.23;
      part(head, 'facet', 0xbb8d80, side*.743, .48, .02, .23, .12, .109, side*.51);
      part(head, 'gem', 0x513b3b, side*.24, -.17, 1.343, .074, .047, .040);

      const base = v(side*.39,.47,-.23);
      const elbow = v(side*.73,.96,-.37);
      const fork = v(side*1.08,1.42,-.67);
      const crown = v(side*1.40,1.86,-.83);
      bone(head, antler, base, elbow, .126);
      bone(head, antler, elbow, fork, .106);
      bone(head, antler, fork, crown, .084);
      bone(head, 0xe1bc92, crown, v(side*1.51,2.31,-.83), .084, 'spike');
      bone(head, 0xe1bc92, fork, v(side*1.12,1.98,-.32), .091, 'spike');
      bone(head, antler, elbow, v(side*.83,1.46,.08), .099, 'spike');
      bone(head, 0xe1bc92, crown, v(side*1.77,2.12,-1.15), .070, 'spike');
    }

    const legs=[];
    for (const z of [-1.05, .89]) {
      for (const side of [-1, 1]) {
        const thigh = joint(root, side*.65, 2.40, z);
        const hock = joint(thigh, 0, -1.22, z > 0 ? .014 : -.12);
        part(thigh, 'facet', fur, 0, -.46, -.08, .341, .76, .401);
        part(thigh, 'facet', z > 0 ? pale : flank, 0, -.89, .014, .252, .486, .285);
        part(hock, 'taper', sable, 0, -.42, .025, .178, .85, .178);
        for (const toe of [-1, 1]) {
          part(hock, 'facet', hoof, toe*.093, -.952, .15, .13, .233, .314);
        }
        legs.push({thigh, hock});
      }
    }
    root.userData = {body, head, tail, legs, gait: 0};
    return root;
  }

  function sleigh() {
    const root = group();
    const cedar = 0x975954, red = 0xaf4f55, wine = 0x743f54, velvet = 0xce6970;
    const gold = 0xdfaa68, steel = 0x778597, wood = 0xa16c55;
    for (const side of [-1, 1]) {
      const x = side * 1.51;
      const runner = [
        v(x,.21,-2.34), v(x,.12,-1.84), v(x,.135,1.84), v(x,.32,2.57),
        v(x,.71,3.02), v(x,1.31,3.28), v(x,1.62,3.12), v(x,1.59,2.83),
      ];
      for (let i = 0; i < runner.length - 1; i += 1) {
        bone(root, i < 3 ? steel : gold, runner[i], runner[i+1], .134, 'cylinder');
        const p = runner[i].clone();
        p.y += .132;
        const next = runner[i+1].clone();
        next.y += .132;
        bone(root, cedar, p, next, .127, 'cylinder');
      }
      const corner = runner.at(-1);
      part(root, 'gem', gold, corner.x, corner.y+.13, corner.z, .143, .158, .141);
      for (const z of [-1.37, .88]) {
        bone(root, cedar, v(x,.24,z), v(x*.90,.86,z-.24), .164, 'cylinder');
        part(root, 'gem', gold, x*.93, .62, z-.15, .094, .083, .088);
      }
      const panelShape = [[x*.87,.58,-1.95],[x*.99,1.64,-1.95],[x*1.06,1.43,-.97],
        [x*1.03,1.01,-.10],[x*.88,1.19,1.34],[x*.78,1.55,1.87],[x*.71,.67,1.87],[x*.88,.70,.03]];
      panel(root, panelShape, [0,1,2,0,2,7,2,3,7,3,4,7,4,5,6,4,6,7,0,7,6], red);
      panel(root, [[x*.896,.69,-1.89],[x*.984,.85,-.80],[x*.913,.82,.35],[x*.787,.87,1.72],
        [x*.786,.705,1.74],[x*.927,.684,.32],[x*.91,.62,-1.87]],
        [0,1,2,0,2,6,6,2,5,2,3,4,2,4,5], wine);
      for (let i = 1; i < 5; i += 1) {
        bone(root, gold, v(...panelShape[i]), v(...panelShape[i+1]), .064, 'cylinder');
      }
      const badge = part(root, 'gem', gold, x*1.009, 1.11, -.85, .083, .175, .214);
      badge.rotation.x = side*.26;
      part(root, 'gem', 0xfad5a0, x*1.053, 1.12, -.85, .043, .081, .082);
    }
    for (const z of [-1.4, .99]) {
      part(root, 'square', steel, 0, .256, z, 3.12, .14, .21);
    }
    for (let i = -2; i <= 2; i += 1) {
      part(root, 'square', i % 2 ? wood : cedar, i*.53, .647, -.06, .506, .16, 3.81);
    }
    part(root, 'square', wine, 0, 1.01, -.75, 2.43, .26, 1.21);
    part(root, 'facet', velvet, 0, 1.16, -.71, 1.21, .192, .58);
    part(root, 'square', cedar, 0, 1.32, -1.94, 2.68, 1.20, .17).rotation.x = -.14;
    part(root, 'facet', wine, 0, 1.53, -1.80, 1.19, .55, .18).rotation.x = -.17;
    part(root, 'square', gold, 0, 1.92, -2.005, 2.65, .106, .18);

    // Front fallboard and a tied blanket behind the seat.
    part(root, 'square', red, 0, 1.07, 1.87, 2.19, .87, .137).rotation.x = .19;
    part(root, 'square', gold, 0, 1.53, 1.922, 2.23, .097, .22);
    part(root, 'gem', 0xffdaaa, 0, 1.22, 1.955, .219, .196, .078);
    bone(root, 0x8c91b6, v(-.91,1.16,-2.20), v(.93,1.16,-2.20), .254, 'cylinder');
    for (const x of [-.53,.49]) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(.251,.042,5,12), material(0xd1a072));
      strap.rotation.y = Math.PI / 2;
      strap.position.set(x,1.17,-2.20);
      root.add(strap);
    }
    part(root, 'facet', 0xb2b7d4, -.88, 1.16, -2.19, .11, .247, .241);
    return root;
  }

  function animateChristoph(model, elapsed, travel, delta) {
    const {body, head, scarf, arms, legs} = model.userData;
    const pace = Math.min(travel / Math.max(delta, .001) / 14, 1);
    model.userData.gait += travel * 1.08;
    const stride = Math.sin(model.userData.gait);
    body.position.y = Math.abs(stride) * .10 * pace;
    body.rotation.z = stride * .045 * pace;
    head.rotation.y = Math.sin(elapsed * 1.19) * (.12 - pace*.07);
    scarf.rotation.x = .12 + .53 * pace + Math.sin(elapsed * 6.4) * (.05 + pace*.07);
    arms.forEach((arm, index) => { arm.rotation.x = stride * .56 * pace * (index ? -1 : 1); });
    legs.forEach((leg, index) => { leg.rotation.x = stride * .56 * pace * (index ? 1 : -1); });
  }

  function animateSven(model, elapsed, travel, delta) {
    const {body, head, tail, legs} = model.userData;
    const pace = Math.min(travel / Math.max(delta, .001) / 15, 1);
    model.userData.gait += travel * 1.25;
    const gait = model.userData.gait;
    body.position.y = Math.abs(Math.sin(gait)) * .155 * pace;
    body.rotation.x = Math.sin(gait * 2) * .032 * pace;
    head.rotation.x = Math.sin(elapsed * 2.9) * .055 - .072 * pace;
    head.rotation.y = Math.sin(elapsed * 1.67) * (.13 - .08 * pace);
    tail.rotation.y = Math.sin(elapsed * 4.1) * (.11 + .09 * pace);
    legs.forEach(({thigh,hock}, index) => {
      const swing = Math.sin(gait + (index === 0 || index === 3 ? 0 : Math.PI));
      thigh.rotation.x = swing * .56 * pace;
      hock.rotation.x = Math.max(0, swing) * .61 * pace;
    });
  }

  const models = {princess: () => humanoid(false), hans: (giant) => humanoid(true, giant), unicorn, dragon, christoph, sven, sleigh};
  return {models, animateUnicorn, animateDragon, animateChristoph, animateSven, material, part, bone, panel, v};
})();
