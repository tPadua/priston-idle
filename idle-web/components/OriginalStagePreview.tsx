'use client';

import {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';

export default function OriginalStagePreview({slug}:{slug:string}) {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState('Carregando cenário…');

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let disposed = false;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#172018');
    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100000);
    const renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    element.appendChild(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xdde8db, 0x45483c, 2.1));
    const sun = new THREE.DirectionalLight(0xffe9c4, 2.4);
    sun.position.set(-1, 2, 1);
    scene.add(sun);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 10;

    const resize = () => {
      const width = element.clientWidth, height = Math.max(320, element.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();

    new GLTFLoader().load(`/api/generated-original-map/${slug}/stage.glb`, gltf => {
      if (disposed) {
        gltf.scene.traverse(object => {
          if (object instanceof THREE.Mesh) {
            object.geometry.dispose();
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            for (const material of materials) material.dispose();
          }
        });
        return;
      }
      scene.add(gltf.scene);
      const bounds = new THREE.Box3().setFromObject(gltf.scene);
      const center = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      const radius = Math.max(size.x, size.y, size.z, 20);
      controls.target.copy(center);
      camera.position.set(center.x + radius * 0.72, center.y + radius * 0.7, center.z + radius * 0.9);
      camera.near = Math.max(0.1, radius / 10000);
      camera.far = radius * 8;
      camera.updateProjectionMatrix();
      controls.update();
      setStatus(`${gltf.scene.children.length} grupos carregados • arraste para girar • roda para zoom`);
    }, undefined, error => {
      if (!disposed) setStatus(`Falha ao carregar o cenário: ${error instanceof Error ? error.message : String(error)}`);
    });

    let frame = 0;
    const render = () => { if (disposed) return; controls.update(); renderer.render(scene, camera); frame = requestAnimationFrame(render); };
    frame = requestAnimationFrame(render);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) material.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [slug]);

  return <section style={{border:'1px solid #343c35',borderRadius:14,overflow:'hidden',background:'#111713'}}>
    <div ref={host} style={{height:'min(72vh, 760px)',minHeight:380,touchAction:'none'}} />
    <div style={{padding:'10px 14px',fontSize:13,color:'#c2c9c0'}}>{status}</div>
  </section>;
}
