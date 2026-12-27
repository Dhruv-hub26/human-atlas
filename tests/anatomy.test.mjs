import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { assets, entries, links, systemModels } from '../app/data.js';
import { airwayTree, boneTopic, handVessels, lungLobes, prepareSkeleton, sourceOrganParts, thoraxRegistration } from '../app/anatomy-scene.js';

async function load(key) {
  const bytes = await readFile(new URL('../public/models/' + assets[key].file, import.meta.url));
  return (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset+bytes.byteLength), '',
  )).scene;
}

test('the anatomy catalog and lesson links resolve', () => {
  const ids = new Set(entries.map(entry => entry.id));
  assert.equal(ids.size, entries.length);
  for (const entry of entries) {
    assert(entry.summary && entry.functionText);
    assert(entry.models.every(key=>assets[key]));
  }
  for (const [id, related] of Object.entries(links)) {
    assert(ids.has(id));
    assert(related.every(topic=>ids.has(topic)));
  }
  for (const keys of Object.values(systemModels)) assert(keys.every(key=>assets[key]));
});

test('full skeleton maps 242 meshes to study regions', async () => {
  const skeletal = prepareSkeleton(await load('skeleton'));
  assert.equal(skeletal.bones.length,242);
  assert.deepEqual([...skeletal.anchors.keys()].sort(), ['femur','forearm','hand','humerus','lower-leg','pelvis','ribs','skull','spine']);
  assert.equal(boneTopic('left-index-finger-middle-phalanx'),'hand');
  assert.equal(boneTopic('right-first-rib'),'ribs');
  assert.equal(boneTopic('right-hip-bone'),'pelvis');
  assert(skeletal.bones.filter(bone=>bone.userData.isRightHand).length>=27);
  const vessels = handVessels(skeletal);
  assert(vessels.children.length>=18);
});

test('the detailed brain asset contains 19 structures and finite bounds', async () => {
  const brain=await load('brain');
  const size=new Box3().setFromObject(brain).getSize(new Vector3());
  assert.equal(brain.children.length,19);
  assert(size.toArray().every(value=>Number.isFinite(value)&&value>0));
});

test('respiratory scene includes five lobes and a bilateral branching tree', () => {
  const lungs=lungLobes();
  const airway=airwayTree();
  assert.equal(lungs.children.length,5);
  assert(airway.children.length>40);
  for(const group of [lungs,airway]){
    const {min,max}=new Box3().setFromObject(group);
    assert(min.x<-.1 && max.x>.1 && min.y>.9 && max.y<1.5);
  }
});

test('sourced organs contain the meshes that the overlay actually selects', async () => {
  for (const [asset, parts] of Object.entries(sourceOrganParts)) {
    const scene = await load(asset);
    const names = new Set(scene.children.map(node=>node.userData.structureId ?? node.name));
    assert(names.size > 0);
    for (const part of parts) {
      assert(entries.some(entry=>entry.id===part.id));
      assert(part.nodes?.every(name=>names.has(name)) ?? true);
      assert(part.center.every(Number.isFinite));
      assert(part.size > 0 && part.size < .4);
    }
  }
  assert(thoraxRegistration.lungs[1] > .15);
  assert.equal(thoraxRegistration.lungs[1], thoraxRegistration.bronchi[1]);
});
