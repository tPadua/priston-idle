"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { VertexNormalsHelper } from "three/examples/jsm/helpers/VertexNormalsHelper.js";

type MapEntry = any;
const sourceToWorld = (value: number) => value / 256;

export default function MapQaLab({ catalog }: { catalog: any }) {
  const entries: MapEntry[] = (catalog.maps ?? []).filter((item: MapEntry) =>
    ["PRODUCTION_READY", "MAP_RENDER_READY"].includes(item.qaStatus),
  );
  const [selectedId, setSelectedId] = useState(Number(entries[0]?.mapId));
  const [mode, setMode] = useState("TEXTURED");
  const [debug, setDebug] = useState({
    bounds: false,
    normals: false,
    lights: false,
    spp: false,
    start: false,
    connections: false,
    missing: false,
    textureSource: false,
  });
  const [inspectSurface, setInspectSurface] = useState(false);
  const [inspection, setInspection] = useState<any>(null);
  const [materialIndex, setMaterialIndex] = useState("ALL");
  const [statusText, setStatusText] = useState("Select a source field");
  const host = useRef<HTMLDivElement>(null);
  const fitRef = useRef<() => void>(() => {});
  const entry = useMemo(
    () => entries.find((item) => item.mapId === selectedId) ?? entries[0],
    [entries, selectedId],
  );
  const sourceLimitations = Number(
    entry?.textureAudit?.renderAffectingMissing ?? 0,
  );
  const serializedUnusedMissing = Number(
    entry?.textureAudit?.serializedUnusedMissing ?? 0,
  );
  const textureQaStatus = entry?.textureQaStatus ?? "NOT_AUDITED";
  const runtimeStatus = entry?.runtimeQaStatus ?? "NOT_TESTED";

  useEffect(() => {
    const element = host.current;
    if (!element || !entry) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#101820");
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100000);
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    element.appendChild(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    let root: THREE.Object3D | null = null;
    let animation = 0;
    let disposed = false;
    let actualBox = new THREE.Box3();
    const raycaster = new THREE.Raycaster();
    const fallbackCenter = new THREE.Vector3(
      ...(entry.stage.bounds?.center ?? [0, 0, 0]),
    );
    const fallbackSize = new THREE.Vector3(
      ...(entry.stage.bounds?.size ?? [100, 100, 100]),
    );
    const fitMap = () => {
      const box = actualBox.isEmpty()
        ? new THREE.Box3(
            fallbackCenter
              .clone()
              .sub(fallbackSize.clone().multiplyScalar(0.5)),
            fallbackCenter
              .clone()
              .add(fallbackSize.clone().multiplyScalar(0.5)),
          )
        : actualBox;
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const radius = Math.max(1, size.length() / 2);
      camera.position
        .copy(center)
        .add(new THREE.Vector3(radius * 1.4, radius * 1.1, radius * 1.4));
      controls.target.copy(center);
      const distance = camera.position.distanceTo(center);
      camera.near = Math.max(0.5, radius / 100);
      camera.far = Math.max(distance * 3, radius * 8);
      camera.updateProjectionMatrix();
      controls.update();
      renderer.domElement.dataset.cameraNear = String(camera.near);
      renderer.domElement.dataset.cameraFar = String(camera.far);
    };
    fitRef.current = fitMap;
    const marker = (position: THREE.Vector3, color: number, label: string) => {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(
          Math.max(1, fallbackSize.length() / 180),
          8,
          8,
        ),
        new THREE.MeshBasicMaterial({ color, depthTest: false }),
      );
      mesh.position.copy(position);
      mesh.renderOrder = 20;
      mesh.userData.debugLabel = label;
      scene.add(mesh);
      return mesh;
    };
    const addDebug = () => {
      if (debug.bounds && !actualBox.isEmpty())
        scene.add(new THREE.Box3Helper(actualBox, 0x42e6a4));
      if (debug.start)
        for (const [index, point] of (entry.startPoints ?? []).entries())
          marker(
            new THREE.Vector3(
              sourceToWorld(point.x),
              0,
              sourceToWorld(point.z),
            ),
            0x42e6ff,
            `START ${index}`,
          );
      if (debug.spp)
        for (const point of entry.spp?.records ?? [])
          marker(
            new THREE.Vector3(
              sourceToWorld(point.x),
              0,
              sourceToWorld(point.z),
            ),
            point.active ? 0xffc857 : 0x66717b,
            point.active ? "SPP SPAWN POINT" : "SPP INACTIVE",
          );
      if (debug.connections)
        for (const connection of entry.connections ?? [])
          marker(
            new THREE.Vector3(
              sourceToWorld(connection.x),
              0,
              sourceToWorld(connection.z),
            ),
            0xff66cc,
            `GATE ${connection.targetField ?? connection.targetExpression ?? "?"}`,
          );
      if (debug.lights && entry.lighting?.lights)
        marker(fallbackCenter.clone(), 0xfff27d, "smLIGHT3D");
      if (debug.normals && root)
        root.traverse((node) => {
          if (node instanceof THREE.Mesh)
            scene.add(
              new VertexNormalsHelper(
                node,
                Math.max(0.25, fallbackSize.length() / 500),
                0x42e6ff,
              ),
            );
        });
    };
    const applyMode = () => {
      if (!root) return;
      root.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        const original = node.userData.qaOriginalMaterial ?? node.material;
        node.userData.qaOriginalMaterial = original;
        const materials = Array.isArray(original) ? original : [original];
        if (
          materialIndex !== "ALL" &&
          !node.name.includes(`material ${materialIndex}`)
        ) {
          node.visible = false;
          return;
        }
        node.visible = true;
        const sourceMaterial = (source: any) => {
          const alpha =
            source.userData?.gltfExtensions?.extras?.alphaBlend ??
            source.userData?.alphaBlend ??
            source.userData?.gltfExtras?.alphaBlend ??
            null;
          const alphaEnabled = Boolean(
            alpha?.alphaBlendEnabled ?? source.transparent,
          );
          const opacity = Number.isFinite(alpha?.opacity)
            ? alpha.opacity
            : Number.isFinite(source.opacity)
              ? source.opacity
              : 1;
          const alphaTestEnabled = Boolean(
            alpha?.alphaTest?.enabled ?? source.alphaTest,
          );
          const alphaTest = alphaTestEnabled
            ? Number.isFinite(alpha?.alphaTest?.alphaRef)
              ? alpha.alphaTest.alphaRef / 255
              : typeof source.alphaTest === "number"
                ? source.alphaTest
                : 0.5
            : 0;
          const depthWrite =
            typeof alpha?.depthWrite === "boolean"
              ? alpha.depthWrite
              : source.depthWrite;
          const blending =
            alpha?.category === "ADDITIVE"
              ? THREE.AdditiveBlending
              : alphaEnabled
                ? THREE.NormalBlending
                : source.blending;
          return {
            map: source.map ?? null,
            color: 0xffffff,
            vertexColors: true,
            side: source.side ?? THREE.FrontSide,
            toneMapped: false,
            transparent: alphaEnabled,
            opacity,
            alphaTest,
            depthWrite,
            depthTest: source.depthTest,
            blending,
          };
        };
        if (debug.textureSource)
          node.material = materials.map((m) => new THREE.MeshBasicMaterial({ color: (m as any).map ? 0x42e6a4 : 0xff3366, wireframe: true }));
        else if (debug.missing && materials.some((m) => !(m as any).map))
          node.material = materials.map(
            () =>
              new THREE.MeshBasicMaterial({ color: 0xff3366, wireframe: true }),
          );
        else if (mode === "WIREFRAME")
          node.material = materials.map(
            (m) =>
              new THREE.MeshBasicMaterial({
                color: 0x9db6c4,
                wireframe: true,
                side: m.side,
              }),
          );
        else if (mode === "UNLIT" || mode === "TEXTURE_ONLY")
          node.material = materials.map(
            (m) =>
              new THREE.MeshBasicMaterial({
                ...sourceMaterial(m),
                vertexColors: false,
              }),
          );
        else if (mode === "VERTEX COLORS" || mode === "VERTEX_COLOR_ONLY")
          node.material = materials.map(
            (m) =>
              new THREE.MeshBasicMaterial({ ...sourceMaterial(m), map: null }),
          );
        else if (mode === "CULLING_DEBUG")
          node.material = materials.map(
            (m) =>
              new THREE.MeshBasicMaterial({
                ...sourceMaterial(m),
                map: null,
                color: m.side === THREE.DoubleSide ? 0xffc857 : 0x42e6ff,
                wireframe: true,
              }),
          );
        else
          node.material = materials.map(
            (m) => new THREE.MeshBasicMaterial(sourceMaterial(m)),
          );
        if (!Array.isArray(original) && Array.isArray(node.material))
          node.material = node.material[0];
      });
    };
    const inspect = (event: PointerEvent) => {
      if (!inspectSurface || !root) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObjects(root.children, true)[0];
      if (!hit || !(hit.object instanceof THREE.Mesh)) return;
      const mesh = hit.object;
      const extras =
        mesh.userData.gltfPrimitive?.extras ??
        mesh.userData.gltfExtras ??
        mesh.userData;
      const faceIndex = hit.faceIndex ?? 0;
      const sourceFace = extras.sourceFaceIndices?.[faceIndex] ?? null;
      const tex = extras.sourceTexLinks?.find(
        (item: any) => item.faceIndex === sourceFace,
      );
      const pos = mesh.geometry.getAttribute("position");
      const uv = mesh.geometry.getAttribute("uv");
      setInspection({
        mesh: mesh.name,
        primitiveIndex: 0,
        runtimeMaterial: mesh.material?.name ?? null,
        sourceMaterial: extras.sourceMaterialIndex ?? null,
        sourceFace,
        hit: hit.point.toArray(),
        triangle: pos
          ? [0, 1, 2].map((i) =>
              new THREE.Vector3()
                .fromBufferAttribute(pos, faceIndex * 3 + i)
                .toArray(),
            )
          : null,
        uvs: uv
          ? [0, 1, 2].map((i) => [
              uv.getX(faceIndex * 3 + i),
              uv.getY(faceIndex * 3 + i),
            ])
          : null,
        lpTexLink: tex?.lpTexLink ?? null,
        texLinkChain: tex?.texLinkChain ?? [],
        textureStages:
          entry.stage.materials?.[extras.sourceMaterialIndex]?.textureNames
            ?.length ?? null,
        runtimeMap: mesh.material?.map?.name ?? null,
        runtimeTextureLoaded: Boolean(mesh.material?.map),
      });
    };
    renderer.domElement.addEventListener("pointerdown", inspect);
    const assetPath = entry.stage.generated?.path ?? entry.viewer?.stagePath;
    const url = assetPath
      ? assetPath.includes("/stages/")
        ? "/api/generated-stage/stage.glb"
        : `/api/generated-map/${entry.mapId}/stage.glb`
      : null;
    renderer.domElement.dataset.mapId = String(entry.mapId);
    renderer.domElement.dataset.runtimeQaStatus = runtimeStatus;
    renderer.domElement.dataset.mapRuntimeUrl = url ?? "";
    const load = async () => {
      if (!url) {
        setStatusText(
          "SOURCE_ASSET_LIMITATION — no generated stage for this field",
        );
        fitMap();
        addDebug();
        return;
      }
      let http = 0;
      try {
        const response = await fetch(url, { method: "HEAD" });
        http = response.status;
      } catch {
        http = 0;
      }
      if (http < 200 || http >= 300) {
        setStatusText(`RUNTIME_FAIL · URL ${url} · HTTP ${http}`);
        renderer.domElement.dataset.runtimeQaStatus = "RUNTIME_FAIL";
        return;
      }
      new GLTFLoader().load(
        url,
        (gltf) => {
          if (disposed) return;
          root = gltf.scene;
          scene.add(root);
          actualBox = new THREE.Box3().setFromObject(root);
          let meshes = 0,
            triangles = 0,
            finite = true;
          root.traverse((node) => {
            if (!(node instanceof THREE.Mesh)) return;
            meshes++;
            const position = node.geometry.getAttribute("position");
            const index = node.geometry.getIndex();
            triangles += index ? index.count / 3 : (position?.count ?? 0) / 3;
            if (position)
              finite =
                finite &&
                Array.from(position.array as ArrayLike<number>).every(
                  Number.isFinite,
                );
          });
          applyMode();
          fitMap();
          addDebug();
          const qa =
            finite && meshes > 0 && triangles > 0
              ? sourceLimitations > 0
                ? "PASS_WITH_SOURCE_TEXTURE_LIMITATIONS"
                : "PASS"
              : "RUNTIME_FAIL";
          renderer.domElement.dataset.runtimeQaStatus = qa;
          renderer.domElement.dataset.runtimeQa = JSON.stringify({
            mapId: entry.mapId,
            url,
            http,
            parse: true,
            sceneLoaded: true,
            meshes,
            triangles,
            bounds: {
              min: actualBox.min.toArray(),
              max: actualBox.max.toArray(),
              center: actualBox.getCenter(new THREE.Vector3()).toArray(),
              size: actualBox.getSize(new THREE.Vector3()).toArray(),
              finite: [
                ...actualBox.min.toArray(),
                ...actualBox.max.toArray(),
              ].every(Number.isFinite),
            },
            fitMap: true,
            sourceTextureLimitations: sourceLimitations,
          });
          setStatusText(
            `${qa} · Loaded ${entry.displayName} · meshes ${meshes} · triangles ${triangles.toLocaleString()}`,
          );
        },
        undefined,
        (error) => {
          if (!disposed) {
            renderer.domElement.dataset.runtimeQaStatus = "RUNTIME_FAIL";
            setStatusText(
              `RUNTIME_FAIL · URL ${url} · loader ${error instanceof Error ? error.message : "parse failure"}`,
            );
          }
        },
      );
    };
    void load();
    const resize = () => {
      const rect = element.getBoundingClientRect();
      renderer.setSize(rect.width, rect.height, false);
      camera.aspect = Math.max(0.1, rect.width / Math.max(1, rect.height));
      camera.updateProjectionMatrix();
    };
    const draw = () => {
      controls.update();
      renderer.render(scene, camera);
      animation = requestAnimationFrame(draw);
    };
    resize();
    window.addEventListener("resize", resize);
    animation = requestAnimationFrame(draw);
    return () => {
      disposed = true;
      cancelAnimationFrame(animation);
      window.removeEventListener("resize", resize);
      renderer.domElement.removeEventListener("pointerdown", inspect);
      controls.dispose();
      renderer.dispose();
      if (element.contains(renderer.domElement))
        element.removeChild(renderer.domElement);
      scene.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          node.geometry.dispose();
          const materials = Array.isArray(node.material)
            ? node.material
            : [node.material];
          materials.forEach((material) => material.dispose());
        }
      });
    };
  }, [entry, mode, debug, materialIndex, runtimeStatus, sourceLimitations, inspectSurface]);

  const toggle = (key: keyof typeof debug) =>
    setDebug((value) => ({ ...value, [key]: !value[key] }));
  return (
    <section className="panel map-qa-lab" aria-label="Map QA Lab">
      <div className="viewer-controls">
        <label>
          MAP ID / NAME
          <select
            value={selectedId}
            onChange={(event) => setSelectedId(Number(event.target.value))}
          >
            {entries.map((item) => (
              <option key={item.mapId} value={item.mapId}>
                {item.mapId} — {item.displayName} — SOURCE: {item.qaStatus} ·
                RUNTIME: {item.runtimeQaStatus ?? "NOT_TESTED"}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => fitRef.current()}>
          FIT MAP
        </button>
        <button type="button" onClick={() => setMode("TEXTURED")}>
          TEXTURED
        </button>
        <button type="button" onClick={() => setMode("ORIGINAL")}>
          ORIGINAL
        </button>
        <button type="button" onClick={() => setMode("TEXTURE_ONLY")}>
          TEXTURE_ONLY
        </button>
        <button type="button" onClick={() => setMode("VERTEX_COLOR_ONLY")}>
          VERTEX_COLOR_ONLY
        </button>
        <button type="button" onClick={() => setMode("WIREFRAME")}>
          WIREFRAME
        </button>
        <button type="button" onClick={() => setMode("NORMALS")}>
          NORMALS
        </button>
        <button type="button" onClick={() => setMode("CULLING_DEBUG")}>
          CULLING_DEBUG
        </button>
        <button type="button" onClick={() => location.reload()}>
          RESET
        </button>
      </div>
      <div className="viewer-controls">
        <button type="button" onClick={() => toggle("bounds")}>
          BOUNDS
        </button>
        <button type="button" onClick={() => toggle("normals")}>
          NORMALS DEBUG
        </button>
        <button type="button" onClick={() => toggle("lights")}>
          LIGHTS
        </button>
        <button type="button" onClick={() => toggle("spp")}>
          SPP POINTS
        </button>
        <button type="button" onClick={() => toggle("start")}>
          START POINTS
        </button>
        <button type="button" onClick={() => toggle("connections")}>
          CONNECTIONS
        </button>
        <button type="button" onClick={() => toggle("missing")}>
          MISSING TEXTURE DEBUG
        </button>
        <button type="button" onClick={() => toggle("textureSource")}>
          TEXTURE SOURCE DEBUG
        </button>
        <button type="button" aria-pressed={inspectSurface} onClick={() => { setInspectSurface((value) => !value); setInspection(null); }}>
          INSPECT SURFACE
        </button>
        <label>
          MATERIAL DEBUG
          <select
            value={materialIndex}
            onChange={(event) => setMaterialIndex(event.target.value)}
          >
            <option value="ALL">ALL MATERIALS</option>
            {Array.from({ length: entry.stage.materials ?? 0 }, (_, index) => (
              <option key={index} value={index}>
                {index}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div
        ref={host}
        className="stage-canvas"
        aria-label={`Map QA stage ${entry.mapId}`}
      />
      <p className="muted">
        {statusText} / source {entry.qaStatus} / runtime {runtimeStatus} /
        texture QA {textureQaStatus} / stage {entry.stage.status} / materials{" "}
        {entry.stage.materials ?? 0} / texture refs{" "}
        {entry.stage.textureRefs ?? 0} / resolved{" "}
        {entry.stage.textureAudit?.resolved ?? 0} / render-affecting missing{" "}
        {sourceLimitations} / serialized-unused missing{" "}
        {serializedUnusedMissing}
      </p>
      <div className="object-debug">
        <strong>Source field</strong>
        <br />
        ID {entry.mapId} — {entry.internalName} — {entry.displayName}
        <br />
        Source status {entry.qaStatus} · Runtime QA {runtimeStatus}
        <br />
        TEXTURE QA: {textureQaStatus}
        <br />
        Render-affecting missing refs: {sourceLimitations}
        <br />
        Serialized-unused missing refs: {serializedUnusedMissing}
        <br />
        Bounds{" "}
        {entry.stage.bounds
          ? `${entry.stage.bounds.min.join(", ")} → ${entry.stage.bounds.max.join(", ")}`
          : "unavailable"}
        <br />
        Dynamic lights{" "}
        {typeof entry.lighting?.lights === "number"
          ? entry.lighting.lights
          : 0}{" "}
        · camera near/far are bounds-derived · recenter translation only · no
        player model or gameplay systems are loaded.
      </div>
      {inspectSurface && <div className="object-debug" data-testid="surface-inspector"><strong>SURFACE INSPECTOR</strong><br/>{inspection ? JSON.stringify(inspection) : "Click a rendered surface"}</div>}
    </section>
  );
}
