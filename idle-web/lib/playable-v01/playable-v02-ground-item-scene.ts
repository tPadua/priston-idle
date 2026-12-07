import * as THREE from 'three';
import cachedCodes from '../../game-data/pweb-cached-rigid-items.json';
import originalCodes from '../../game-data/original-item-ground-models.json';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {PWebBonePool} from '../runtime-v2/pweb-bone-pool';
import {createPWebFighterMaterial, loadPWebTexture} from '../runtime-v2/pweb-material';
import {decodePWebRigidItemPose,decodePWebRigidItemPoseAtTick} from '../runtime-v2/pweb-attachments';
import {createPWebRigidItemGeometry, loadPWebRigidItemAsset, resolvePWebRigidItemTextureUrl, type PWebRigidItemCode} from '../runtime-v2/pweb-rigid-item-loader';
import {PWEB_SOURCE_TICKS_PER_FRAME,PWEB_SOURCE_TICKS_PER_SECOND,getPWebClipEndTick} from '../runtime-v2/pweb-player';
import {applyOriginalGroundMaterialState} from '../pweb-items/original-ground-material';
import {sourceGroundItemPitchRadians} from '../item-world-runtime-qa.mjs';

export type V02GroundItemVisualRecord = Readonly<{instanceId: string; definitionCode: string; position: Readonly<{x: number; y: number; z: number}>}>;
export type V02GroundItemSceneObject = Readonly<{object: THREE.Group; update?: (now: number) => void; dispose: () => void}>;

export const V02_GROUND_ITEM_VISUAL_CODES = Object.freeze([...cachedCodes,...originalCodes]);

/** Loads only existing, exact public rigid-item visuals for the shared gameplay scene. */
export async function createV02GroundItemSceneObject(item: V02GroundItemVisualRecord, signal: AbortSignal): Promise<V02GroundItemSceneObject | null> {
  if (!V02_GROUND_ITEM_VISUAL_CODES.includes(item.definitionCode as (typeof V02_GROUND_ITEM_VISUAL_CODES)[number])) return null;
  if(originalCodes.includes(item.definitionCode)){
    const gltf=await new GLTFLoader().loadAsync(`/api/generated-items/${item.definitionCode}/ground.glb`);
    gltf.scene.traverse(node=>{if(!(node instanceof THREE.Mesh))return;const materials=Array.isArray(node.material)?node.material:[node.material];materials.forEach(material=>applyOriginalGroundMaterialState(material,material));});
    const object=new THREE.Group();object.add(gltf.scene);object.position.set(item.position.x,item.position.y,item.position.z);object.rotation.x=sourceGroundItemPitchRadians(item.definitionCode);
    let disposed=false;
    const dispose=()=>{
      if(disposed)return;disposed=true;object.removeFromParent();
      object.traverse(node=>{
        if(!(node instanceof THREE.Mesh))return;
        node.geometry.dispose();
        for(const material of Array.isArray(node.material)?node.material:[node.material]){
          for(const value of Object.values(material))if(value instanceof THREE.Texture)value.dispose();
          material.dispose();
        }
      });
    };
    if(signal.aborted){dispose();return null;}return {object,dispose};
  }
  const code = item.definitionCode as PWebRigidItemCode;
  const asset = await loadPWebRigidItemAsset(code, {signal,assetRootUrl:'/pweb-assets'});
  if (signal.aborted) return null;

  const geometry = createPWebRigidItemGeometry(asset.metadata, asset.bytes);
  const pool = new PWebBonePool();
  let allocation: ReturnType<PWebBonePool['allocate']> | null = null;
  const textures: THREE.Texture[] = [];
  const materials: THREE.ShaderMaterial[] = [];
  const timeline = asset.metadata.clips.timeline;
  const firstPose = decodePWebRigidItemPose(asset.metadata, asset.bytes);
  const animated = timeline.samples > 1 && Array.from({length: timeline.samples - 1}, (_, index) => index + 1).some(sample => {
    const sourceTick = timeline.startTick + sample * timeline.step * PWEB_SOURCE_TICKS_PER_FRAME;
    const pose = decodePWebRigidItemPoseAtTick(asset.metadata, asset.bytes, sourceTick);
    return pose.some((value, index) => value !== firstPose[index]);
  });
  let animationStartedAt: number | null = null, lastPoseTick = Number.NaN;
  let currentPose: Float32Array | null = null;
  const object = new THREE.Group();
  object.name = `PWeb world ground item ${item.definitionCode} · ${item.instanceId}`;
  object.userData.playableV02GroundItemId = item.instanceId;
  object.position.set(item.position.x, item.position.y, item.position.z);
  object.rotation.x = sourceGroundItemPitchRadians(item.definitionCode);
  try {
    allocation = pool.allocate(asset.metadata.bones, `world-item:${item.instanceId}`);
    currentPose = firstPose;
    pool.write(allocation, currentPose);
    pool.flushUploads();
    for (const material of asset.metadata.materials) {
      const loaded = await loadPWebTexture(resolvePWebRigidItemTextureUrl(material.texture,'/pweb-assets'), signal);
      loaded.texture.name = material.texture;
      textures.push(loaded.texture);
    }
    if (signal.aborted) throw new DOMException('Ground item visual load aborted', 'AbortError');
    for (let index = 0; index < asset.metadata.materials.length; index++) {
      materials.push(createPWebFighterMaterial(textures[index], pool.texture, allocation));
    }
    const mesh = new THREE.Mesh(geometry, materials);
    mesh.name = `ground-item-${item.definitionCode}`;
    mesh.frustumCulled = false;
    object.add(mesh);
    let disposed = false;
    const update = animated ? (now: number) => {
      if (!Number.isFinite(now)) return;
      animationStartedAt ??= now;
      const sourceTick = Math.min(getPWebClipEndTick(timeline), timeline.startTick + Math.max(0, now - animationStartedAt) * PWEB_SOURCE_TICKS_PER_SECOND / 1_000);
      if (sourceTick === lastPoseTick) return;
      lastPoseTick = sourceTick;
      const pose = decodePWebRigidItemPoseAtTick(asset.metadata, asset.bytes, sourceTick);
      if (currentPose && pose.every((value, index) => value === currentPose![index])) return;
      currentPose = pose;
      pool.write(allocation!, pose);
      pool.flushUploads();
    } : undefined;
    return Object.freeze({object, update, dispose() {
      if (disposed) return;
      disposed = true;
      object.removeFromParent();
      geometry.dispose();
      materials.forEach(material => material.dispose());
      textures.forEach(texture => {
        const image = texture.image as ImageBitmap | undefined;
        texture.dispose();
        if (typeof image?.close === 'function') image.close();
      });
      if (allocation) pool.release(allocation);
      pool.dispose();
    }});
  } catch (error) {
    geometry.dispose();
    materials.forEach(material => material.dispose());
    textures.forEach(texture => {
      const image = texture.image as ImageBitmap | undefined;
      texture.dispose();
      if (typeof image?.close === 'function') image.close();
    });
    if (allocation) pool.release(allocation);
    pool.dispose();
    throw error;
  }
}
