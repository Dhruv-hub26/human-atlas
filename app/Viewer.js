'use client';

import { useEffect, useRef, useState } from 'react';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assets, entries, systems } from './data';
import { buildModels, makeSurface } from './geometry';
import { airwayTree, handVessels, lungLobes, prepareSkeleton, sourceOrganParts, thoraxRegistration, upperLimbPaths } from './anatomy-scene';

const front = new T.Vector3(.12,.025,1).normalize();
const bodyCenter = new T.Vector3(0,.887,0);

function release(root) {
  const resources=new Set();
  root.traverse(obj=>{
    if(obj.geometry) resources.add(obj.geometry);
    for(const mat of [].concat(obj.material??[])) {
      resources.add(mat);
      for(const value of Object.values(mat)) if(value?.isTexture) resources.add(value);
    }
  });
  resources.forEach(r=>r.dispose());
}

function normalize(asset, size, target, ratio) {
  const group=new T.Group();
  group.add(asset);
  const box=new T.Box3().setFromObject(asset);
  const bounds=box.getSize(new T.Vector3());
  const scale=size/(ratio==='height'?bounds.y:Math.max(bounds.x,bounds.y,bounds.z));
  asset.scale.multiplyScalar(scale);
  asset.position.addScaledVector(box.getCenter(new T.Vector3()),-scale);
  group.position.copy(target);
  return group;
}

export default function Viewer({availableModels,selected, system, mode, skin, opacity, xray, labels, isolated, command, onSelect}) {
  const mount=useRef(null);
  const engine=useRef(null);
  const markerElements=useRef(new Map());
  const latest=useRef(null);
  const [notice,setNotice]=useState('');
  const spatial=mode==='body'&&(!selected||selected.position);
  const markers=!labels||!spatial?[]:selected?[selected]:entries.filter(e=>
    (system===null?['brain','lungs','heart','liver'].includes(e.id):e.system===system&&e.position&&e.id!=='skin'),
  ).slice(0,4);
  latest.current={availableModels,selected,system,mode,skin,opacity,xray,isolated,onSelect,markers};
  useEffect(()=>{
    const host=mount.current;
    let renderer;
    try { renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'}); }
    catch { setNotice('3D is unavailable on this device. You can still browse every lesson.'); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.65));
    renderer.setClearColor(0x000000,0);
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.01;
    host.append(renderer.domElement);
    const scene=new T.Scene();
    const camera=new T.PerspectiveCamera(37,1,.012,22);
    const controls=new OrbitControls(camera,renderer.domElement);
    controls.enableDamping=true;
    controls.dampingFactor=.12;
    controls.minDistance=.12;
    controls.maxDistance=7;
    controls.enablePan=false;
    scene.add(new T.HemisphereLight(0xf4f6ef,0x50595a,1.50));
    for(const [color,power,position] of [[0xfff4db,2.65,[2,3,4]],[0xabd9d9,2.8,[-3,1,-2]],[0xe5ec96,1.1,[2,.4,-2]]]) {
      const light=new T.DirectionalLight(color,power); light.position.set(...position); scene.add(light);
    }
    const models=buildModels();
    for(const [id,mesh] of [['lungs',lungLobes()],['bronchi',airwayTree()]]) {
      scene.add(models.get(id));
      models.get(id).visible=false;
      models.set(id,mesh);
    }
    models.forEach(group=>scene.add(group));
    const surface=makeSurface();
    let alignedArms=null;
    scene.add(surface.body);
    const loaded=new Map();
    const primaryOrgans=new Map();
    const entryById=new Map(entries.map(entry=>[entry.id,entry]));
    const getOrganCenter=(entry, target)=>{
      const organ=primaryOrgans.get(entry.id);
      if(organ?.visible)return target.copy(organ.position);
      const bone=skeletal?.anchors.get(entry.id);
      if(bone)return target.copy(bone);
      target.set(...entry.position);
      if(thoraxRegistration[entry.id])target.add(new T.Vector3(...thoraxRegistration[entry.id]));
      return target;
    };
    const projection=new T.Vector3();
    let integratedHeart=null;
    let integratedBrain=null;
    let skeletal=null;
    let wrist=null;
    const alwaysLoaded=new Set(['heart','skeleton','brain',...Object.keys(sourceOrganParts)]);
    let invalidated=true;
    const pending=new Map();
    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const raycaster=new T.Raycaster();
    const pointer=new T.Vector2();
    let running=true, tween=null, activePointers=new Set(), start=null, loadedError=new Set();
    const distance=()=>host.clientWidth/Math.max(host.clientHeight,1)<.70?3.52:3.27;
    function aim(target, radius, direction=front, animate=true) {
      const position=target.clone().addScaledVector(direction,radius);
      if(!animate||window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        tween=null; controls.target.copy(target); camera.position.copy(position); controls.update(); return;
      }
      tween={from:camera.position.clone(),fromTarget:controls.target.clone(),position,target,time:performance.now()};
    }
    function load(key) {
      if(pending.has(key)||!latest.current.availableModels.includes(key)) return;
      const promise=loader.loadAsync('/models/'+assets[key].file).then(({scene:source})=>{
        if(!running||!alwaysLoaded.has(key)&&latest.current.mode!==key) {
          release(source);
          pending.delete(key);
          return;
        }
        for(const part of sourceOrganParts[key]??[]) {
          const fragment=new T.Group();
          source.updateWorldMatrix(true,true);
          for(const mesh of source.children.filter(node=>!part.nodes||part.nodes.includes(node.userData.structureId??node.name))){
            const clone=mesh.clone(true);
            mesh.matrixWorld.decompose(clone.position,clone.quaternion,clone.scale);
            fragment.add(clone);
          }
          if(!fragment.children.length)continue;
          const fitted=normalize(fragment,part.size,new T.Vector3(...part.center),null);
          const material=new T.MeshStandardMaterial({color:part.color,roughness:.53,emissive:part.color,emissiveIntensity:.10});
          fitted.traverse(node=>{
            if(!node.isMesh)return;
            node.material=material;
            node.renderOrder=1;
          });
          fitted.userData.id=part.id;
          fitted.visible=false;
          primaryOrgans.set(part.id,fitted);
          scene.add(fitted);
        }
        const fullModel=['nervous','viscera','skeleton'].includes(key);
        const group=normalize(source,fullModel?1.75:key==='body'?.78:.60,key==='skeleton'?bodyCenter:new T.Vector3(),fullModel||key==='body'?'height':null);
        group.visible=false;
        if(key==='skeleton') {
          skeletal=prepareSkeleton(group);
          wrist=handVessels(skeletal);
          wrist.visible=false;
          scene.add(wrist);
          alignedArms=upperLimbPaths(skeletal.profiles);
          scene.add(alignedArms);
          const refined=makeSurface(skeletal.profiles);
          surface.body.visible=false;
          scene.add(refined.body);
          surface.body=refined.body;
          surface.material=refined.material;
        }
        if(key==='brain') {
          integratedBrain=group.clone(true);
          integratedBrain.scale.setScalar(.28);
          integratedBrain.position.set(0,1.676,-.027);
          integratedBrain.userData.id='brain';
          scene.add(integratedBrain);
        }
        if(key==='coronary')group.traverse(node=>{
          if(node.isMesh)node.material.color.set('#eb8c6e');
        });
        loaded.set(key,group);
        scene.add(group);
        if(key==='heart') {
          integratedHeart=group.clone(true);
          integratedHeart.scale.setScalar(.29);
          integratedHeart.position.set(.057,1.208,.056);
          integratedHeart.userData.id='heart';
          scene.add(integratedHeart);
        }
        apply(latest.current.mode===key||key==='skeleton'&&latest.current.selected?.system===0);
      }).catch(()=>{
        if(!running)return;
        loadedError.add(key); apply(false);
      });
      pending.set(key,promise);
    }
    function apply(refocus) {
      const {selected,system,mode,skin,opacity,xray,isolated}=latest.current;
      invalidated=true;
      const isMicro=selected && !selected.position;
      const isSpecimen=mode!=='body';
      const assetKey=isSpecimen?mode:null;
      if(assetKey) load(assetKey);
      else if(!isMicro) {
        load('skeleton');
        if(system===null||system===1)load('heart');
        if(system===null||system===3)load('brain');
        if(system===null||system===2)load('anatomical-lungs');
        if(system===null||system===4)load('anatomical-liver');
        if(system===null||system===4||system===8)load('anatomical-spleen');
        if(system===null||system===5||system===7)load('anatomical-adrenals');
      }
      const isAssetVisible=assetKey && loaded.has(assetKey);
      const handFocus=!isSpecimen&&selected?.id==='hand';
      const seeAirways=!isSpecimen&&!isMicro&&(system===2||system===null);
      surface.body.visible=!isolated&&!handFocus&&!isMicro&&(!isSpecimen&&skin&&system!==0||assetKey==='body'&&loadedError.has('body'));
      surface.material.opacity=xray?opacity*.28:opacity;
      surface.material.wireframe=xray;
      if(integratedHeart)integratedHeart.visible=!isSpecimen&&!isMicro&&(!isolated||!selected||selected.id==='heart')&&(system===null||system===1||selected?.id==='heart');
      if(integratedBrain)integratedBrain.visible=!isSpecimen&&!isMicro&&(!isolated||!selected||selected.id==='brain')&&(system===3||system===null);
      for(const [id,organ] of primaryOrgans) {
        const focused=selected?.id===id;
        const respiratoryContext=system===2&&id==='lungs';
        const show=!isSpecimen&&!isMicro&&!handFocus&&(!isolated||!selected||focused||respiratoryContext);
        organ.visible=show&&(system===null||focused||entryById.get(id)?.system===system);
        organ.traverse(node=>{
          if(!node.isMesh)return;
          const translucent=id==='lungs'&&(xray||selected?.id==='bronchi');
          node.material.transparent=translucent;
          node.material.depthWrite=!translucent;
          node.material.opacity=selected?.id==='bronchi'?.23:translucent?.55:1;
          node.material.emissiveIntensity=focused?.24:.10;
        });
      }
      if(wrist)wrist.visible=handFocus;
      if(alignedArms){
        alignedArms.visible=!isSpecimen&&!isMicro&&!handFocus;
        for(const layer of alignedArms.children)layer.visible=
          (!isolated||!selected||selected.id===layer.userData.id)&&(system===null||entryById.get(layer.userData.id)?.system===system);
      }
      for(const [key,asset] of loaded) {
        if(alwaysLoaded.has(key)||key===assetKey)asset.visible=assetKey===key;
        if(key==='skeleton'){
          asset.visible=assetKey==='skeleton'||!isSpecimen&&!isMicro&&(!isolated||system===0);
          for(const bone of skeletal.bones){
            const focused=selected?.id===bone.userData.id;
            bone.visible=!handFocus||bone.userData.isRightHand;
            bone.material=focused||handFocus?skeletal.materials.focus:
              isSpecimen||system===0?skeletal.materials.bone:
              system===null?skeletal.materials[xray?'ghost':'scan']:skeletal.materials.ghost;
          }
        }
        if(!alwaysLoaded.has(key)&&key!==assetKey) {
          scene.remove(asset);
          release(asset);
          loaded.delete(key);
          pending.delete(key);
        }
      }
      for(const entry of entries) {
        const focused=selected?.id===entry.id;
        const model=models.get(entry.id);
        model.visible=isMicro?focused:isSpecimen?focused&&!isAssetVisible:Boolean(entry.position)&&(focused || entry.system===0 || (system===null?[1,2,3,4,5].includes(entry.system):entry.system===system));
        if(entry.system===0&&(skeletal||handFocus))model.visible=false;
        if(handFocus&&entry.system!==0)model.visible=false;
        if(entry.id==='lungs')model.visible=seeAirways;
        if(entry.id==='bronchi')model.visible=seeAirways;
        if(entry.id==='trachea'&&seeAirways)model.visible=false;
        if(entry.id==='brain'&&integratedBrain?.visible)model.visible=false;
        if(entry.id==='heart'&&integratedHeart?.visible)model.visible=false;
        if(primaryOrgans.get(entry.id)?.visible)model.visible=false;
        if(isolated&&!focused&&selected&&!(selected.system===2&&['lungs','bronchi'].includes(entry.id)))model.visible=false;
        if(entry.id==='coronary-arteries'&&!focused)model.visible=false;
        if(xray&&system===null&&!focused&&[4,5].includes(entry.system))model.visible=false;
        model.traverse(obj=>{
          if(!obj.isMesh)return;
          if(obj.userData.unalignedArm)obj.visible=!alignedArms;
          obj.material.emissive.copy(obj.material.color);
          obj.material.emissiveIntensity=focused?.23:.05;
          if(entry.id==='lungs') {
            obj.material.opacity=selected?.id==='bronchi'?.22:xray?.47:.78;
            return;
          }
          const context=!focused&&!isSpecimen&&!isMicro&&system!==null&&entry.system!==system;
          const skeletalScan=xray&&!focused&&!isMicro&&!isSpecimen&&entry.system===0;
          obj.material.wireframe=skeletalScan;
          obj.material.transparent=context||skeletalScan;
          obj.material.opacity=context?.23:skeletalScan?.24:1;
          obj.material.depthWrite=!(context||skeletalScan);
        });
        model.position.set(...(!isSpecimen&&thoraxRegistration[entry.id]||[0,0,0]));
        if (isSpecimen&&focused&&!isAssetVisible&&entry.position) model.position.copy(new T.Vector3(...entry.position).negate());
      }
      setNotice(assetKey&&!isAssetVisible?(loadedError.has(assetKey)?'Supplied model unavailable. Return to atlas to keep studying.':'Loading supplied model…'):'');
      if(!refocus)return;
      if(isMicro||isSpecimen) {
        const framing=['viscera','nervous','skeleton'].includes(assetKey)?distance():assetKey==='body'?1.55:isMicro?1.35:1.24;
        aim(assetKey==='skeleton'?bodyCenter:new T.Vector3(),framing);
      }
      else if(selected?.position) {
        const anchor=getOrganCenter(selected,new T.Vector3());
        const framing=selected.id==='hand'?.58:selected.id==='brain'?.62:selected.id==='skin'?distance():['spine','cord','nerves','arteries','veins'].includes(selected.id)?1.60:1.02;
        aim(anchor,framing);
      }
      else if(system===2)aim(new T.Vector3(0,1.32,-.028),1.16);
      else if(system===3)aim(new T.Vector3(0,1.58,.0),1.12);
      else aim(bodyCenter,distance());
    }
    function resize() {
      const {clientWidth:w,clientHeight:h}=host;
      if(!w||!h)return;
      camera.aspect=w/h; camera.updateProjectionMatrix(); renderer.setSize(w,h); invalidated=true;
    }
    const observer=new ResizeObserver(resize); observer.observe(host); resize();
    aim(bodyCenter,distance(),front,false);
    function down(e) {
      activePointers.add(e.pointerId); tween=null;
      start=activePointers.size===1&&e.button===0?[e.clientX,e.clientY]:null;
    }
    function cancel(e){activePointers.delete(e.pointerId);start=null;}
    function up(e) {
      activePointers.delete(e.pointerId);
      const origin=start; start=null;
      if(!origin||Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>7||!['body','skeleton'].includes(latest.current.mode))return;
      const rect=renderer.domElement.getBoundingClientRect();
      pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);
      raycaster.setFromCamera(pointer,camera);
      const pickable=[...models.values(),...primaryOrgans.values(),integratedHeart,integratedBrain,loaded.get('skeleton'),wrist,...(alignedArms?.visible?alignedArms.children:[])].filter(group=>group?.visible);
      const hits=raycaster.intersectObjects(pickable,true).filter(hit=>hit.object.visible);
      const entryId=object=>{
        for(let node=object;node;node=node.parent)if(node.userData.id)return node.userData.id;
        return null;
      };
      const active=latest.current.system;
      const hit=(active===null?null:hits.find(h=>entries.find(entry=>entry.id===entryId(h.object))?.system===active))??hits[0];
      if(hit)latest.current.onSelect(entryId(hit.object)??'hand');
      else if(surface.body.visible&&raycaster.intersectObject(surface.body,true).length)latest.current.onSelect('skin');
    }
    const canvas=renderer.domElement;
    canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',cancel);
    const stopTween=()=>{tween=null;}; canvas.addEventListener('wheel',stopTween,{passive:true});
    engine.current={apply,operate(action) {
      if(action==='reset')aim(bodyCenter,distance());
      else if(action==='head')aim(new T.Vector3(0,1.59,.01),.81);
      else if(action==='upper')aim(new T.Vector3(0,1.27,.02),1.63);
      else if(action==='front'||action==='back')aim(controls.target.clone(),camera.position.distanceTo(controls.target),action==='front'?front:new T.Vector3(0,.02,-1).normalize());
      else {
        const delta=camera.position.clone().sub(controls.target);
        aim(controls.target.clone(),T.MathUtils.clamp(delta.length()*(action==='in'?.78:1.28),.12,7),delta.normalize());
      }
    }};
    apply(true);
    renderer.setAnimationLoop(()=>{
      const animating=Boolean(tween);
      if(tween) {
        const t=Math.min((performance.now()-tween.time)/310,1);
        const ease=1-(1-t)**3;
        camera.position.lerpVectors(tween.from,tween.position,ease);
        controls.target.lerpVectors(tween.fromTarget,tween.target,ease);
        if(t===1)tween=null;
      }
      const moved=controls.update();
      if(invalidated||moved||animating) {
        renderer.render(scene,camera);
        invalidated=false;
      }
      const {clientWidth:w,clientHeight:h}=host;
      latest.current.markers.forEach((marker,i)=>{
        const button=markerElements.current.get(marker.id);
        if(!button)return;
        getOrganCenter(marker,projection).project(camera);
        const x=(projection.x*.5+.5)*w;
        const y=(-projection.y*.5+.5)*h;
        button.hidden=projection.z>1||x<25||x>w-25||y<68||y>h-48;
        button.style.transform=`translate(${x}px,${y}px)`;
        button.dataset.side=i%2===0?'left':'right';
      });
    });
    return ()=>{
      running=false;observer.disconnect();renderer.setAnimationLoop(null);controls.dispose();
      canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointerup',up);
      canvas.removeEventListener('pointercancel',cancel);canvas.removeEventListener('wheel',stopTween);
      release(scene);renderer.dispose();canvas.remove();engine.current=null;
    };
  },[]);
  useEffect(()=>{engine.current?.apply(true);},[selected,system,mode]);
  useEffect(()=>{engine.current?.apply(false);},[skin,opacity,xray,isolated]);
  useEffect(()=>{if(command)engine.current?.operate(command.action);},[command]);
  return <>
    <div ref={mount} className="render-host" aria-label="Interactive 3D anatomy model"/>
    {!notice&&<div className="anatomy-markers">
      {markers.map(marker=><button hidden key={marker.id} ref={node=>{if(node)markerElements.current.set(marker.id,node);else markerElements.current.delete(marker.id);}}
        className="anatomy-marker" style={{'--marker':systems[marker.system].color}} onClick={()=>onSelect(marker.id)} aria-label={`Study ${marker.name}`}>
        <span className="marker-dot"/><span className="marker-label">{marker.name}</span>
      </button>)}
    </div>}
    {notice&&<div className="viewer-notice" role="status">{notice}</div>}
  </>;
}
