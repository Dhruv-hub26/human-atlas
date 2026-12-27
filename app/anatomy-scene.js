import * as T from 'three';

const center = object => new T.Box3().setFromObject(object).getCenter(new T.Vector3());
const namedBone = object => object.userData.structureId ?? object.name;
const wristBones = /scaphoid|lunate|triquetral|pisiform|trapezium|trapezoid|capitate|hamate/;

export function boneTopic(name) {
  if (/finger|thumb|metacarpal|carpal|scaphoid|lunate|triquetral|pisiform|trapezium|trapezoid|capitate|hamate/.test(name)) return 'hand';
  if (/radius|ulna/.test(name)) return 'forearm';
  if (/humerus|clavicle|scapula/.test(name)) return 'humerus';
  if (/femur|patella/.test(name)) return 'femur';
  if (/tibia|fibula|tarsal|toe|calcaneus|talus|navicular|cuneiform|cuboid|sesamoid/.test(name)) return 'lower-leg';
  if (/ilium|hip-bone|pubis|ischium/.test(name)) return 'pelvis';
  if (/rib|costal|sternum|manubrium|xiphoid/.test(name)) return 'ribs';
  if (/vertebra|disk|disc|sacrum|atlas|axis|coccyx/.test(name)) return 'spine';
  return 'skull';
}

export function prepareSkeleton(model) {
  const bones = [];
  const anchors = new Map();
  const regions = new Map();
  const materials = {
    bone: new T.MeshStandardMaterial({ color: '#e7e0ce', roughness: .52, metalness: .03 }),
    scan: new T.MeshStandardMaterial({ color: '#9ddcf7', transparent: true, opacity: .29, depthWrite: false, roughness: .61, emissive: '#4d8eab', emissiveIntensity: .24 }),
    ghost: new T.MeshStandardMaterial({ color: '#668ea0', transparent: true, opacity: .13, depthWrite: false }),
    focus: new T.MeshStandardMaterial({ color: '#eeeadb', emissive: '#607c9a', emissiveIntensity: .29, roughness: .46 }),
  };
  const sourceMaterials = new Set();
  model.updateWorldMatrix(true, true);
  model.traverse(object => {
    if (!object.isMesh) return;
    const name = namedBone(object);
    const topic = boneTopic(name);
    object.userData.id = topic;
    object.userData.isRightHand = name.startsWith('right-') && (topic === 'hand' || topic === 'forearm');
    const bounds = new T.Box3().setFromObject(object);
    const source = regions.get(topic) ?? new T.Box3();
    regions.set(topic, source.union(bounds));
    [].concat(object.material).forEach(material => sourceMaterials.add(material));
    object.material = materials.bone;
    bones.push(object);
  });
  sourceMaterials.forEach(material => material.dispose());
  for (const [id, box] of regions) anchors.set(id, box.getCenter(new T.Vector3()));
  const rightHand = new T.Box3();
  for (const bone of bones.filter(bone => bone.userData.isRightHand)) rightHand.union(new T.Box3().setFromObject(bone));
  if (!rightHand.isEmpty()) anchors.set('hand', rightHand.getCenter(new T.Vector3()));
  // Keep every owned material attached so the viewer can release it on unmount.
  const materialOwner = new T.Group();
  materialOwner.visible = false;
  for (const material of Object.values(materials)) materialOwner.add(new T.Mesh(new T.BufferGeometry(), material));
  model.add(materialOwner);
  const profiles = ['right','left'].map(side => {
    const at = name => bones.find(bone => namedBone(bone)===side+'-'+name);
    const upper = new T.Box3().setFromObject(at('humerus'));
    const forearm = new T.Box3().setFromObject(at('radius'));
    const armCenter = upper.getCenter(new T.Vector3());
    const wristCenter = forearm.getCenter(new T.Vector3());
    const palm = center(at('third-metacarpal-bone'));
    return {
      shoulder: new T.Vector3(armCenter.x*.92,upper.max.y,armCenter.z),
      elbow: new T.Vector3(armCenter.x*.42+wristCenter.x*.58,forearm.max.y, (armCenter.z+wristCenter.z)/2),
      wrist: new T.Vector3(wristCenter.x,forearm.min.y,wristCenter.z),
      palm,
    };
  });
  return { bones, materials, anchors, profiles };
}

export function handVessels(skeleton) {
  const group = new T.Group();
  group.userData.id = 'hand';
  const mapping = new Map(skeleton.bones.filter(b => b.userData.isRightHand).map(b => [namedBone(b), b]));
  const materials = {
    artery: new T.MeshStandardMaterial({ color: '#ed665b', emissive: '#b02d24', emissiveIntensity: .30 }),
    vein: new T.MeshStandardMaterial({ color: '#4fccff', emissive: '#178ad1', emissiveIntensity: .42 }),
    nerve: new T.MeshStandardMaterial({ color: '#f6cf76', emissive: '#926312', emissiveIntensity: .22 }),
  };
  const anchor = (name, offset = .013) => {
    const bone = mapping.get('right-'+name);
    return bone ? center(bone).add(new T.Vector3(0,0,offset)) : null;
  };
  function path(points, radius, material) {
    if (points.some(point=>!point)) return;
    const curve = new T.CatmullRomCurve3(points);
    group.add(new T.Mesh(new T.TubeGeometry(curve,points.length*8,radius,7,false),material));
  }
  const palm = ['first','second','third','fourth','fifth'].map(n => anchor(n+'-metacarpal-bone'));
  const wrist = [...mapping].find(([name])=>wristBones.test(name))?.[1];
  if (!wrist || !palm.every(Boolean)) return group;
  const bridge = center(wrist).add(new T.Vector3(0,0,.016));
  path([anchor('radius',.020),bridge,palm[1],palm[2],palm[4]],.0025,materials.artery);
  path([anchor('ulna',.027),bridge.clone().add(new T.Vector3(.01,0,.008)),palm[4],palm[3],palm[1]],.0022,materials.vein);
  path([anchor('radius',.024),bridge.clone().add(new T.Vector3(-.006,0,.005)),palm[2]],.0018,materials.nerve);
  ['thumb','index-finger','middle-finger','ring-finger','little-finger'].forEach((name,index)=>{
    const segments = ['proximal','middle','distal'].map(segment=>anchor(name+'-'+segment+'-phalanx')).filter(Boolean);
    if (!segments.length) return;
    for (const [i,material] of Object.values(materials).entries()) {
      const shift = new T.Vector3((i-1)*.004,0,i*.002);
      path([palm[index],...segments].map(point=>point.clone().add(shift)),.0009,material);
    }
  });
  return group;
}

export function lungLobes() {
  const group = new T.Group();
  group.userData.id = 'lungs';
  const material = new T.MeshStandardMaterial({color:'#c88187',roughness:.56,emissive:'#803b57',emissiveIntensity:.11,transparent:true,opacity:.56,side:T.FrontSide,depthWrite:false});
  // The lobes are schematic: the right lung has three and the left lung has two.
  const lobes=[
    [-1,1.155,.075,.137,.071,.060],
    [-1,1.059,.083,.071,.079,.052],
    [-1,.992,.038,.109,.078,.063],
    [1,1.151,.058,.125,.069,.058],
    [1,1.007,.025,.131,.073,.067],
  ];
  for (const [side,y,z,height,width,depth] of lobes) {
    const geometry = new T.SphereGeometry(1,42,31);
    const positions = geometry.attributes.position;
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i), dy=positions.getY(i), dz=positions.getZ(i);
      const taper=1-.34*Math.max(dy,0);
      const contour=1+.027*Math.sin(x*17+dy*11)*Math.sin(dz*13-dy*5);
      const adjustedX=(x*width*taper*contour)+side*dy*-.019;
      const flattenBase=Math.max(-.82,dy);
      positions.setXYZ(i,side*.095+adjustedX,y+flattenBase*height*.68,z+dz*depth*contour);
    }
    geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,material);
    mesh.renderOrder=3;
    group.add(mesh);
  }
  return group;
}

export function airwayTree() {
  const group=new T.Group();
  group.userData.id='bronchi';
  const material=new T.MeshStandardMaterial({color:'#a5eced',emissive:'#3995a1',emissiveIntensity:.47,roughness:.53});
  const cartilage=new T.MeshStandardMaterial({color:'#e8f8e3',emissive:'#6897a7',emissiveIntensity:.20});
  const branches=[];
  function branch(points,radius) {
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    branches.push(new T.TubeGeometry(curve,8,radius,7,false));
  }
  branch([[0,1.39,.06],[0,1.31,.055],[0,1.237,.054],[0,1.192,.048]],.011);
  for(let i=0;i<13;i++){
    const ring=new T.Mesh(new T.TorusGeometry(.012,.0015,5,14,Math.PI*1.52),cartilage);
    ring.rotation.x=Math.PI/2;
    ring.position.set(0,1.211+i*.012,.052+i*.00043);
    group.add(ring);
  }
  const segments=[
    [-1,[-.079,1.17,.038],[[-.133,1.221,.044],[-.132,1.115,.073],[-.139,1.026,.022]]],
    [1,[.077,1.165,.038],[[.126,1.213,.050],[.132,1.041,.022]]],
  ];
  for(const [side,origin,targets] of segments) {
    branch([[0,1.192,.048],[side*.042,1.175,.045],origin],side===-1?.008:.0065);
    for(const tip of targets){
      branch([origin,[origin[0]*.62+tip[0]*.38,(origin[1]+tip[1])/2,tip[2]],tip],.0045);
      for(const [dy,dz] of [[.019,.019],[-.023,.02],[.005,-.025]]){
        const fork=[tip[0]+side*.012,tip[1]+dy,tip[2]+dz];
        branch([tip,[(tip[0]+fork[0])/2,tip[1]+dy*.62,tip[2]+dz*.63],fork],.00245);
        for(const direction of [-1,1]){
          const end=[fork[0]+side*.011,fork[1]+direction*.016,fork[2]+direction*.009];
          branch([fork,[(fork[0]+end[0])/2,(fork[1]+end[1])/2,end[2]],end],.00133);
        }
      }
    }
  }
  for (const geometry of branches) group.add(new T.Mesh(geometry,material));
  return group;
}

export function upperLimbPaths(profiles) {
  const group = new T.Group();
  for(const [id,color,offset] of [['arteries','#ea776e',.014],['veins','#72baf0',.020],['nerves','#f8d388',.008]]) {
    const layer=new T.Group();
    layer.userData.id=id;
    const material=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.22,roughness:.52});
    for(const {shoulder,elbow,wrist,palm} of profiles){
      const start=new T.Vector3(shoulder.x*.82,shoulder.y-.025,shoulder.z+.041);
      const points=[start,shoulder,elbow,wrist,palm].map(point=>point.clone().add(new T.Vector3(offset*.18,0,offset)));
      const curve=new T.CatmullRomCurve3(points);
      layer.add(new T.Mesh(new T.TubeGeometry(curve,20,id==='nerves'?.0025:.0036,7,false),material));
    }
    group.add(layer);
  }
  return group;
}

// Display-space targets calibrated against the full skeleton after normalization.
export const thoraxRegistration = {
  heart: [0,.183,-.034],
  lungs: [0,.201,-.061],
  bronchi: [0,.201,-.061],
  trachea: [0,.177,-.055],
  diaphragm: [0,.205,-.050],
  'coronary-arteries': [0,.183,-.034],
  liver: [0,.183,-.055],
  gallbladder: [0,.183,-.055],
  stomach: [0,.173,-.053],
  pancreas: [0,.167,-.050],
  spleen: [-.035,.198,-.066],
  kidneys: [0,.178,-.006],
  adrenals: [0,.190,-.012],
  brain: [0,.030,-.012],
};

export const sourceOrganParts = {
  'anatomical-lungs': [{id:'lungs', size:.301, color:'#ba737c', center:[0,1.314,-.026]}],
  'anatomical-liver': [
    {id:'liver', nodes:['liver'], size:.239, color:'#995b42', center:[-.061,1.09,.008]},
    {id:'gallbladder', nodes:['gallbladder'], size:.056, color:'#8c9b59', center:[-.077,1.017,.043]},
  ],
  'anatomical-spleen': [
    {id:'spleen', nodes:['spleen'], size:.12, color:'#a3567a', center:[.128,1.106,-.045]},
    {id:'stomach', nodes:['stomach'], size:.156, color:'#c88f80', center:[.064,1.079,.01]},
    {id:'pancreas', nodes:['pancreas'], size:.155, color:'#ce9c71', center:[.014,1.044,-.026]},
  ],
  'anatomical-adrenals': [
    {id:'kidneys', nodes:['left-kidney','right-kidney'], size:.239, color:'#ae6871', center:[0,.997,-.069]},
    {id:'adrenals', nodes:['left-adrenal-gland','right-adrenal-gland'], size:.184, color:'#d3a363', center:[0,1.071,-.065]},
  ],
};
