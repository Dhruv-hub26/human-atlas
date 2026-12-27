import * as T from 'three';
import { entries, systems } from './data.js';

const sphere = new T.SphereGeometry(1, 24, 16);
const capsule = new T.CapsuleGeometry(1, 1, 5, 12);
const V = (p) => new T.Vector3(...p);

export function makeModel(entry) {
  const group = new T.Group();
  group.userData.id = entry.id;
  const material = new T.MeshStandardMaterial({color:systems[entry.system].color, roughness:.48});
  function mesh(geometry, center, scale, mat=material) {
    const obj = new T.Mesh(geometry,mat);
    obj.position.set(...center); obj.scale.set(...scale); group.add(obj);
    return obj;
  }
  const ball = (p,s,mat) => mesh(sphere,p,s,mat);
  function tube(points, radius) {
    const curve = new T.CatmullRomCurve3(points.map(V));
    return mesh(new T.TubeGeometry(curve,Math.max(12,points.length*5),radius,8,false),[0,0,0],[1,1,1]);
  }
  function bone(a,b,r) {
    const direction = V(b).sub(V(a));
    const obj=mesh(capsule,V(a).lerp(V(b),.5).toArray(),[r,direction.length()/3+r/2,r]);
    obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize());
    ball(a,[r*1.18,r,r*1.1]); ball(b,[r*1.24,r,r]);
  }
  const p = entry.position;
  const offset=(x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
  switch(entry.id) {
    case 'skull': {
      ball([0,1.645,-.015],[.084,.102,.085]);
      ball([0,1.583,.043],[.067,.043,.069]);
      tube([[-.06,1.59,.035],[-.05,1.533,.054],[0,1.525,.085],[.05,1.533,.054],[.06,1.59,.035]],.011);
      const orbit = new T.MeshStandardMaterial({color:'#353342'});
      for(const s of [-1,1]) ball([s*.029,1.603,.098],[.019,.015,.006],orbit);
      ball([0,1.574,.108],[.01,.014,.006],orbit);
      break;
    }
    case 'spine':
      for(let i=0;i<24;i++) ball([0,.675+i*.036,-.082+Math.sin(i*.3)*.017],[.027-i*.00045,.014,.027]);
      break;
    case 'ribs':
      bone([0,1.035,.157],[0,1.255,.116],.012);
      for (const s of [-1,1]) {
        bone([0,1.315,.076],[s*.185,1.285,.005],.013);
        for(let i=0;i<11;i++) {
          const y=1.294-i*.033, w=.105+.058*Math.sin(i*Math.PI/15);
          const points=[[0,y,-.086],[s*w*.69,y-.01,-.083],[s*w,y-.025,.017],[s*w*.68,y-.045,.101]];
          if(i<8) points.push([0,Math.max(.984,y-.055),.137]);
          tube(points,.0065);
        }
      }
      break;
    case 'pelvis':
      for(const s of [-1,1]) {
        ball([s*.092,.73,-.027],[.065,.082,.032]).rotation.z=s*-.38;
        tube([[s*.145,.745,-.028],[s*.126,.66,.035],[s*.082,.615,.03],[0,.628,.078]],.021);
      }
      ball([0,.687,-.082],[.035,.074,.024]);
      break;
    case 'femur':
      for(const s of [-1,1]) bone([s*.12,.65,0],[s*.143,.329,.01],.021);
      break;
    case 'humerus':
      for(const s of [-1,1]) bone([s*.19,1.265,.003],[s*.315,1.043,.004],.016);
      break;
    case 'forearm':
      for(const s of [-1,1]) {
        bone([s*.308,1.045,0],[s*.425,.859,.012],.010);
        bone([s*.324,1.049,.013],[s*.442,.861,.027],.009);
        ball([s*.453,.831,.022],[.025,.034,.012]);
        for(let n=0;n<5;n++) {
          const x=.434+n*.011, y=.826-Math.abs(n-2)*.005;
          for(let k=0;k<3;k++) bone([s*(x+k*.004),y-k*.015,.023],[s*(x+(k+1)*.004),y-(k+1)*.015,.02],.0032);
        }
      }
      break;
    case 'lower-leg':
      for(const s of [-1,1]) {
        bone([s*.139,.328,.01],[s*.147,.076,.007],.016);
        bone([s*.169,.321,0],[s*.174,.078,.006],.008);
        ball([s*.149,.046,.061],[.032,.025,.067]);
        for(let n=0;n<5;n++) bone([s*(.12+n*.014),.04,.093],[s*(.12+n*.014),.036,.141-n*.004],.005);
      }
      break;
    case 'heart': ball(p,[.064,.089,.057]).rotation.z=-.35; break;
    case 'lungs':
      for(const s of [-1,1]) ball(offset(s*.092,.015,-.01),[.075,.136,.067]).rotation.z=s*-.20;
      break;
    case 'trachea':
      tube([[0,1.394,.072],[0,1.30,.069],[0,1.218,.058]],.015);
      for(const s of [-1,1]) tube([[0,1.218,.058],[s*.047,1.196,.052],[s*.10,1.169,.033]],.011);
      break;
    case 'diaphragm': ball(p,[.164,.031,.091]); break;
    case 'brain':
      for(const s of [-1,1]) {
        ball([s*.037,1.64,.005],[.042,.052,.068]);
        for(let i=0;i<7;i++) tube([[s*.012,1.687,.053-i*.016],[s*.048,1.68,.060-i*.016],[s*.068,1.645,.054-i*.016],[s*.052,1.62,.051-i*.016]],.006);
      }
      ball([0,1.592,-.038],[.048,.025,.028]);
      break;
    case 'cord': tube([[0,1.593,-.029],[0,1.35,-.053],[0,1.05,-.072],[0,.78,-.06]],.007); break;
    case 'nerves':
      for (const s of [-1,1]) {
        tube([[0,1.36,-.053],[s*.163,1.28,.03],[s*.30,1.06,.045],[s*.448,.83,.046]],.006).userData.unalignedArm=true;
        tube([[0,.86,-.055],[s*.10,.67,-.024],[s*.14,.36,.035],[s*.15,.09,.034]],.006);
        for(let n=0;n<6;n++) tube([[0,1.23-n*.06,-.07],[s*.08,1.21-n*.06,-.064],[s*.155,1.17-n*.06,.028]],.003);
      }
      break;
    case 'arteries':
      tube([[.08,1.07,.14],[.044,1.22,.069],[-.02,1.22,.002],[-.018,.92,.012],[0,.65,.018]],.012);
      for(const s of [-1,1]) {
        tube([[0,1.23,.04],[s*.19,1.26,.04],[s*.31,1.04,.042],[s*.44,.85,.045]],.006).userData.unalignedArm=true;
        tube([[0,.65,.018],[s*.13,.57,.03],[s*.152,.30,.025],[s*.15,.08,.019]],.007);
      }
      break;
    case 'coronary-arteries':
      material.color.set('#f69d77');
      tube([[.056,1.082,.131],[.075,1.064,.154],[.094,1.023,.163],[.118,.976,.138]],.004);
      tube([[.075,1.064,.154],[.116,1.061,.141],[.144,1.039,.116]],.003);
      tube([[.093,1.025,.161],[.119,1.018,.156],[.136,1.007,.143]],.0025);
      break;
    case 'eye':
      for(const s of [-1,1]) {
        ball([s*.036,1.607,.081],[.012,.012,.012]);
        ball([s*.036,1.607,.091],[.006,.006,.003],new T.MeshStandardMaterial({color:'#467b9b'}));
      }
      break;
    case 'veins':
      material.color.set('#819dff');
      for(const s of [-1,1]) tube([[-.064,1.12,.067],[-.064,.75,.014],[s*.094,.63,.013],[s*.144,.35,.036],[s*.15,.11,.044]],.006);
      break;
    case 'liver': ball(p,[.115,.064,.063]).rotation.z=.19; break;
    case 'stomach':
      tube([offset(-.012,.054,0),offset(.037,.053,.008),offset(.06,.002,.013),offset(.027,-.052,.017),offset(-.049,-.048,.01)],.032);
      break;
    case 'small-intestine':
      tube(Array.from({length:40},(_,i)=>offset(Math.sin(i*.55)*.09,.09-i*.004,Math.cos(i*.55)*.025)),.011);
      break;
    case 'colon':
      tube([offset(-.101,-.063,0),offset(-.118,.06,0),offset(-.076,.107,0),offset(.108,.09,0),offset(.109,-.045,0),offset(.057,-.067,.009),offset(0,-.078,-.019)],.015);
      break;
    case 'pancreas': ball(p,[.087,.022,.025]).rotation.z=.22; break;
    case 'gallbladder': ball(p,[.02,.035,.016]); break;
    case 'esophagus': tube([[0,1.36,-.006],[0,1.17,-.02],[0,.98,-.014],[.094,.883,.075]],.013); break;
    case 'kidneys':
      for(const s of [-1,1]) ball(offset(s*.115,s*.021,0),[.036,.059,.028]).rotation.z=s*-.3;
      break;
    case 'ureters':
      for(const s of [-1,1]) tube([[s*.115,.78,-.05],[s*.08,.71,-.03],[s*.06,.63,.005],[s*.025,.585,.04]],.004);
      break;
    case 'bladder': ball(p,[.057,.045,.043]); break;
    case 'quadriceps':
    case 'biceps':
    case 'pectorals':
      for(const s of [-1,1]) {
        const profiles={quadriceps:[.045,.125,.056,.08],biceps:[.035,.101,.041,.49],pectorals:[.102,.052,.041,-.19]};
        const [x,y,z,tilt]=profiles[entry.id];
        ball([s*p[0],p[1],p[2]],[x,y,z]).rotation.z=s*tilt;
      }
      break;
    case 'thyroid':
      for(const s of [-1,1]) ball(offset(s*.018,0,0),[.016,.034,.013]);
      ball(p,[.023,.008,.012]); break;
    case 'pituitary': ball(p,[.013,.012,.013]); break;
    case 'adrenals':
      for(const s of [-1,1]) ball(offset(s*.115,s*.017,0),[.025,.016,.021]);
      break;
    case 'spleen': ball(p,[.035,.062,.026]).rotation.z=-.35; break;
    case 'thymus':
      for(const s of [-1,1]) ball(offset(s*.021,0,0),[.021,.05,.018]);
      break;
    case 'nodes':
      for(const s of [-1,1]) for(const [x,y,z] of [[.06,1.35,.05],[.07,1.32,.06],[.08,1.29,.071],[.17,1.21,.09],[.19,1.17,.07],[.15,.66,.056],[.12,.63,.05]]) ball([s*x,y,z],[.01,.015,.009]);
      break;
    case 'uterus': ball(p,[.044,.039,.023]); tube([offset(0,-.052,0),offset(0,-.023,0),offset(0,0,0)],.013); break;
    case 'ovaries':
      for(const s of [-1,1]) ball(offset(s*.059,0,0),[.021,.012,.013]); break;
    case 'testes':
      for(const s of [-1,1]) ball(offset(s*.022,0,0),[.018,.025,.017]); break;
    case 'prostate': ball(p,[.025,.017,.018]); break;
    case 'skin': break;
    default: {
      const core=new T.MeshStandardMaterial({color:'#886dff',roughness:.31});
      if(entry.id==='erythrocyte') {
        material.color.set('#f54b65');
        const profile=Array.from({length:41},(_,i)=>{
          const angle=i*Math.PI/20;
          const radius=.35*Math.sin(angle);
          return new T.Vector2(Math.abs(radius),Math.cos(angle)*(.035+.24*radius*radius));
        }).slice(0,21);
        mesh(new T.LatheGeometry(profile,48),[0,0,0],[1,1,1]).rotation.x=.75;
      } else if(entry.id==='neuron'||entry.id==='osteocyte') {
        ball([-.08,0,0],[.13,.12,.1]); ball([-.09,.019,.073],[.061,.06,.043],core);
        for(let i=0;i<8;i++) {
          const a=i*Math.PI/4;
          const end=[-.09+Math.cos(a)*.32,Math.sin(a)*.31,.06*Math.sin(i)];
          tube([[-.08,0,0],[-.09+Math.cos(a)*.22,Math.sin(a)*.23,.02],end],.013);
          tube([end,[end[0]-.055,end[1]+.07,end[2]+.03]],.007);
        }
        if(entry.id==='neuron') tube([[.02,0,0],[.18,-.02,.02],[.35,.04,0],[.5,.02,.02]],.02);
      } else if(entry.id==='alveoli') {
        for(let i=0;i<12;i++) ball([.20*Math.cos(i*2.4),.19*Math.sin(i*2.4),.14*Math.sin(i)],[.106,.106,.106]);
        tube([[-.43,0,0],[-.25,0,.02],[-.10,.02,0]],.055);
      } else if(entry.id==='cardiomyocyte') {
        bone([-.29,0,0],[.28,0,0],.088);
        bone([.08,0,0],[.25,.20,0],.065);
        ball([0,0,.08],[.075,.042,.025],core);
        for(let i=0;i<11;i++) ball([-.23+i*.044,0,.080],[.008,.079,.016],core);
      } else if(entry.id==='mitochondrion') {
        ball([0,0,0],[.34,.16,.14]);
        tube(Array.from({length:31},(_,i)=>[-.27+i*.018,.095*Math.sin(i*.9),.122]),.018);
      } else {
        const shapes={neutrophil:[.27,.24,.22], hepatocyte:[.29,.22,.21], adipocyte:[.30,.27,.23], enterocyte:[.17,.34,.18], pneumocyte:[.22,.21,.20], keratinocyte:[.30,.17,.20],'beta-cell':[.24,.23,.21]};
        ball([0,0,0],shapes[entry.id]??[.26,.23,.2]);
        if(entry.id==='neutrophil') for(let i=0;i<4;i++) ball([-.13+i*.085,.035*Math.sin(i*1.5),.195],[.055,.062,.034],core);
        else ball([entry.id==='adipocyte'?-.19:0,-.035,.17],[.074,.088,.062],core);
        if(entry.id==='enterocyte') for(let i=0;i<11;i++) bone([-.13+i*.026,.27,0],[-.13+i*.026,.39,0],.011);
      }
    }
  }
  return group;
}

export function buildModels() {
  return new Map(entries.map(entry=>[entry.id, makeModel(entry)]));
}

export function makeSurface(profiles) {
  const body=new T.Group();
  const material=new T.MeshPhysicalMaterial({color:'#58d4e5',roughness:.38,transparent:true,opacity:.16,depthWrite:false});
  function part(geometry,position,scale) {
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(...position);mesh.scale.set(...scale);mesh.renderOrder=2;body.add(mesh);
    return mesh;
  }
  function limb(a,b,upper,lower,depth=.85) {
    const direction=V(b).sub(V(a));
    const geometry=new T.LatheGeometry([[0,0],[lower*.73,.015],[lower,.10],[upper,.70],[upper*.86,.92],[0,1]].map(([r,h])=>new T.Vector2(r,h)),24);
    const mesh=part(geometry,a,[1,direction.length(),depth]);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize());
  }
  const torso=new T.LatheGeometry([[0,.77],[.109,.80],[.150,.886],[.149,.973],[.136,1.078],[.157,1.205],[.163,1.316],[.175,1.390],[.151,1.445],[.080,1.48],[.057,1.515],[.053,1.585],[0,1.592]].map(([r,y])=>new T.Vector2(r,y)),40);
  part(torso,[0,0,-.031],[1,1,.83]);
  part(sphere,[0,1.657,-.013],[.078,.115,.092]);
  for(const s of [-1,1]){
    const profile=profiles?.[s===-1?0:1];
    if(profile){
      const {shoulder,elbow,wrist,palm}=profile;
      limb(elbow.toArray(),shoulder.toArray(),.047,.040);
      limb(wrist.toArray(),elbow.toArray(),.036,.023);
      part(sphere,palm.toArray(),[.032,.045,.020]);
    }else{
      limb([s*.317,1.045,.005],[s*.185,1.28,.004],.052,.038);
      limb([s*.441,.844,.021],[s*.318,1.061,.006],.039,.022);
      part(sphere,[s*.456,.816,.023],[.043,.047,.022]).rotation.z=s*.45;
    }
    limb([s*.073,.462,-.041],[s*.104,.927,-.038],.067,.045);
    limb([s*.088,.075,-.055],[s*.076,.468,-.042],.049,.023);
    part(sphere,[s*.085,.038,-.011],[.039,.033,.097]);
  }
  return {body,material};
}
