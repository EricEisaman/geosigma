import { Engine } from
  "@babylonjs/core/Engines/engine";
import { WebGPUEngine } from
  "@babylonjs/core/Engines/webgpuEngine";
// Views must register after both engines: its
// getInputElement honors inputElement, while
// dom/states return the rendering canvas.
import "@babylonjs/core/Engines/AbstractEngine/abstractEngine.views";
import type { AbstractEngine } from
  "@babylonjs/core/Engines/abstractEngine";
import { Scene } from "@babylonjs/core/scene";
import { ArcRotateCamera } from
  "@babylonjs/core/Cameras/arcRotateCamera";
import { HemisphericLight } from
  "@babylonjs/core/Lights/hemisphericLight";
import { MeshBuilder } from
  "@babylonjs/core/Meshes/meshBuilder";
import
  "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { StandardMaterial } from
  "@babylonjs/core/Materials/standardMaterial";
import
  "@babylonjs/core/Meshes/Builders/linesBuilder";
import { Color3, Color4 } from
  "@babylonjs/core/Maths/math.color";
import { Vector3 } from
  "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from
  "@babylonjs/core/Meshes/mesh.vertexData";
import { Material } from
  "@babylonjs/core/Materials/material";
import { ShaderMaterial } from
  "@babylonjs/core/Materials/shaderMaterial";
import { ShaderLanguage } from
  "@babylonjs/core/Materials/shaderLanguage";
import { HtmlTexture } from
  "@babylonjs/core/Materials/Textures/HTML/htmlTexture";
import { DynamicTexture } from
  "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from
  "@babylonjs/core/Materials/Textures/texture";

export type GlobeEngineKind = "webgpu" | "webgl2";

export type BasemapGeometry = {
  readonly positions: Float32Array;
  readonly indices: Uint32Array;
};

export type GlobeCountryLabel = {
  readonly name: string;
  readonly labelLon: number;
  readonly labelLat: number;
};

export type GlobePlaceLabel = {
  readonly name: string;
  readonly lon: number;
  readonly lat: number;
  readonly population: number;
  readonly scaleRank: number;
};

export type GlobeBasemap = {
  readonly land: BasemapGeometry;
  readonly borders: BasemapGeometry;
  readonly countries: readonly GlobeCountryLabel[];
  readonly places: readonly GlobePlaceLabel[];
};

export type GlobeTilePatch = {
  readonly key: string;
  readonly url: string;
  readonly west: number;
  readonly east: number;
  readonly north: number;
  readonly south: number;
};

export type GlobeCameraView = {
  readonly radius: number;
  readonly lon: number;
  readonly lat: number;
};

export type GlobeSurface = "globe" | "designer";

export type GlobeSurfaces = {
  readonly globe: HTMLCanvasElement;
  readonly designer: HTMLCanvasElement;
  readonly surface: GlobeSurface;
};

export type GlobeHandle = {
  readonly engineKind: GlobeEngineKind;
  setBasemap(basemap: GlobeBasemap): void;
  setOsmBasemap(
    rows: readonly (readonly string[])[],
  ): Promise<boolean>;
  setOsmTilePatches(
    patches: readonly GlobeTilePatch[],
  ): void;
  onCameraView(
    handler: (view: GlobeCameraView) => void,
  ): void;
  setSurface(surface: GlobeSurface): void;
  resize(): void;
  dispose(): void;
};

type MadeEngine = {
  engine: AbstractEngine;
  kind: GlobeEngineKind;
};

const basemapVertexGlsl = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
uniform float uRadius;
varying float vShade;
void main() {
  float lon = radians(position.x);
  float lat = radians(position.y);
  float ring = cos(lat) * uRadius;
  vec3 point = vec3(
    ring * sin(lon),
    sin(lat) * uRadius,
    -ring * cos(lon)
  );
  vec3 light =
    normalize(vec3(0.5, 1.0, 0.3));
  float facing =
    max(dot(normalize(point), light), 0.0);
  vShade = 0.72 + 0.28 * facing;
  gl_Position =
    worldViewProjection * vec4(point, 1.0);
}
`;

const basemapFragmentGlsl = `
precision highp float;
uniform vec4 uColor;
varying float vShade;
void main() {
  gl_FragColor =
    vec4(uColor.rgb * vShade, uColor.a);
}
`;

const basemapVertexWgsl = `
attribute position: vec3<f32>;
varying vShade: f32;
uniform worldViewProjection: mat4x4<f32>;
uniform uRadius: f32;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let lon = radians(vertexInputs.position.x);
  let lat = radians(vertexInputs.position.y);
  let ring = cos(lat) * uniforms.uRadius;
  let point = vec3<f32>(
    ring * sin(lon),
    sin(lat) * uniforms.uRadius,
    -ring * cos(lon)
  );
  let light =
    normalize(vec3<f32>(0.5, 1.0, 0.3));
  let facing = max(
    dot(normalize(point), light),
    0.0
  );
  vertexOutputs.vShade =
    0.72 + 0.28 * facing;
  vertexOutputs.position =
    uniforms.worldViewProjection *
    vec4<f32>(point, 1.0);
  return vertexOutputs;
}
`;

const basemapFragmentWgsl = `
varying vShade: f32;
uniform uColor: vec4<f32>;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  fragmentOutputs.color = vec4<f32>(
    uniforms.uColor.rgb *
      fragmentInputs.vShade,
    uniforms.uColor.a
  );
  return fragmentOutputs;
}
`;

function makeBasemapMaterial(
  scene: Scene,
  kind: GlobeEngineKind,
  name: string,
  color: Color4,
  radius: number,
  fillMode: number,
): ShaderMaterial {
  const webgpu = kind === "webgpu";
  const material = new ShaderMaterial(
    name,
    scene,
    {
      vertexSource: webgpu
        ? basemapVertexWgsl
        : basemapVertexGlsl,
      fragmentSource: webgpu
        ? basemapFragmentWgsl
        : basemapFragmentGlsl,
    },
    {
      attributes: ["position"],
      uniforms: [
        "worldViewProjection",
        "uRadius",
        "uColor",
      ],
      shaderLanguage: webgpu
        ? ShaderLanguage.WGSL
        : ShaderLanguage.GLSL,
    },
  );
  material.setFloat("uRadius", radius);
  material.setColor4("uColor", color);
  material.backFaceCulling = false;
  material.fillMode = fillMode;
  return material;
}

function densifyGeometry(
  geometry: BasemapGeometry,
  lines: boolean,
): BasemapGeometry {
  const source = geometry.positions;
  const positions: number[] = [];
  const indices: number[] = [];
  const cache = new Map<string, number>();
  type Point = readonly [number, number];
  const vertex = (
    lon: number,
    lat: number,
  ): number => {
    const wrapped = ((lon + 540) % 360) - 180;
    const key =
      wrapped.toFixed(6) + "," + lat.toFixed(6);
    const existing = cache.get(key);
    if (existing !== undefined) return existing;
    const index = positions.length / 2;
    positions.push(wrapped, lat);
    cache.set(key, index);
    return index;
  };
  const pointAt = (index: number): Point => [
    source[index * 2] ?? 0,
    source[index * 2 + 1] ?? 0,
  ];
  const lonDelta = (a: Point, b: Point): number =>
    ((b[0] - a[0] + 540) % 360) - 180;
  const edge = (a: Point, b: Point): number => {
    const meanLat = ((a[1] + b[1]) / 2) *
      Math.PI / 180;
    const dx = lonDelta(a, b) * Math.cos(meanLat);
    return Math.hypot(dx, b[1] - a[1]);
  };
  const midpoint = (a: Point, b: Point): Point => [
    a[0] + lonDelta(a, b) / 2,
    (a[1] + b[1]) / 2,
  ];
  const emit = (
    a: Point,
    b: Point,
    c: Point,
    depth: number,
  ): void => {
    const longest = Math.max(
      edge(a, b), edge(b, c), edge(c, a));
    if (longest <= 2.5 || depth >= 8) {
      indices.push(
        vertex(a[0], a[1]),
        vertex(b[0], b[1]),
        vertex(c[0], c[1]),
      );
      return;
    }
    const ab = midpoint(a, b);
    const bc = midpoint(b, c);
    const ca = midpoint(c, a);
    emit(a, ab, ca, depth + 1);
    emit(ab, b, bc, depth + 1);
    emit(ca, bc, c, depth + 1);
    emit(ab, bc, ca, depth + 1);
  };
  const emitSegment = (
    a: Point,
    b: Point,
    depth: number,
  ): void => {
    if (edge(a, b) <= 2.5 || depth >= 8) {
      indices.push(
        vertex(a[0], a[1]),
        vertex(b[0], b[1]),
      );
      return;
    }
    const mid = midpoint(a, b);
    emitSegment(a, mid, depth + 1);
    emitSegment(mid, b, depth + 1);
  };
  const step = lines ? 2 : 3;
  for (
    let i = 0;
    i < geometry.indices.length;
    i += step
  ) {
    if (lines) {
      emitSegment(
        pointAt(geometry.indices[i] ?? 0),
        pointAt(geometry.indices[i + 1] ?? 0),
        0,
      );
    } else {
      emit(
        pointAt(geometry.indices[i] ?? 0),
        pointAt(geometry.indices[i + 1] ?? 0),
        pointAt(geometry.indices[i + 2] ?? 0),
        0,
      );
    }
  }
  return {
    positions: new Float32Array(positions),
    indices: new Uint32Array(indices),
  };
}


function makeLabelElement(
  basemap: GlobeBasemap,
): HTMLDivElement {
  const root = document.createElement("div");
  root.style.cssText =
    "position:relative;width:4096px;" +
    "height:2048px;overflow:hidden;" +
    "background:transparent;" +
    "font-family:system-ui,sans-serif;";
  const addLabel = (
    labelText: string,
    lon: number,
    lat: number,
    css: string,
    centered: boolean,
  ): void => {
    const label = document.createElement("div");
    label.textContent = labelText;
    label.style.cssText =
      "position:absolute;width:360px;" +
      "white-space:nowrap;" +
      "pointer-events:none;" +
      (centered
        ? "text-align:center;"
        : "text-align:left;") +
      css;
    label.style.left =
      String(
        ((lon + 180) / 360) * 4096 -
          (centered ? 180 : 0),
      ) + "px";
    label.style.top =
      String(((90 - lat) / 180) * 2048 - 12) +
      "px";
    root.appendChild(label);
  };
  const countryCss =
    "color:#eef4f0;" +
    "font-size:20px;font-weight:650;" +
    "letter-spacing:1px;" +
    "text-shadow:0 1px 2px rgba(0,0,0,0.9)," +
    "0 0 7px rgba(0,0,0,0.65);";
  basemap.countries.forEach((country) => {
    if (country.name.length > 26) {
      return;
    }
    addLabel(
      country.name.toUpperCase(),
      country.labelLon,
      country.labelLat,
      countryCss,
      true,
    );
  });
  const placeCss =
    "color:#d6e6f2;" +
    "font-size:17px;font-weight:550;" +
    "text-shadow:0 1px 2px rgba(0,0,0,0.9)," +
    "0 0 6px rgba(0,0,0,0.65);";
  const places = [...basemap.places]
    .filter((place) => place.scaleRank <= 1)
    .sort((a, b) => b.population - a.population)
    .slice(0, 90);
  places.forEach((place) => {
    addLabel(
      "\u2022 " + place.name,
      place.lon,
      place.lat,
      placeCss,
      false,
    );
  });
  return root;
}

function makeLabelMesh(
  scene: Scene,
  basemap: GlobeBasemap,
): Mesh {
  const texture = new HtmlTexture(
    "basemap-labels-texture",
    makeLabelElement(basemap),
    {
      scene,
      width: 4096,
      height: 2048,
      generateMipMaps: true,
    },
  );
  texture.hasAlpha = true;
  const material = new StandardMaterial(
    "basemap-labels-material",
    scene,
  );
  material.diffuseTexture = texture;
  material.emissiveTexture = texture;
  material.emissiveColor = new Color3(1, 1, 1);
  material.diffuseColor = new Color3(0, 0, 0);
  material.useAlphaFromDiffuseTexture = true;
  material.disableLighting = true;
  material.specularColor = new Color3(0, 0, 0);
  material.backFaceCulling = true;
  material.transparencyMode =
    Material.MATERIAL_ALPHATESTANDBLEND;
  material.alphaCutOff = 0.05;
  material.depthFunction = Engine.LEQUAL;
  material.disableDepthWrite = false;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const cols = 145;
  const rows = 69;
  const radius = 1.006;
  for (let row = 0; row < rows; row += 1) {
    const lat = -85 + row * 2.5;
    const latRad = (lat * Math.PI) / 180;
    for (let col = 0; col < cols; col += 1) {
      const lon = -180 + col * 2.5;
      const lonRad = (lon * Math.PI) / 180;
      const ring = Math.cos(latRad) * radius;
      const x = ring * Math.sin(lonRad);
      const y = radius * Math.sin(latRad);
      const z = -ring * Math.cos(lonRad);
      positions.push(x, y, z);
      normals.push(
        x / radius,
        y / radius,
        z / radius,
      );
      uvs.push(
        (lon + 180) / 360,
        (90 - lat) / 180,
      );
    }
  }
  for (let row = 0; row < rows - 1; row += 1) {
    for (let col = 0; col < cols - 1; col += 1) {
      const a = row * cols + col;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const mesh = new Mesh("basemap-labels", scene);
  const data = new VertexData();
  data.positions = positions;
  data.normals = normals;
  data.uvs = uvs;
  data.indices = indices;
  data.applyToMesh(mesh);
  mesh.material = material;
  mesh.renderingGroupId = 1;
  mesh.isPickable = false;
  return mesh;
}

function makeBasemapMesh(
  scene: Scene,
  name: string,
  geometry: BasemapGeometry,
  material: ShaderMaterial,
): Mesh {
  const mesh = new Mesh(name, scene);
  const data = new VertexData();
  const source = geometry.positions;
  const positions = new Float32Array(
    (source.length / 2) * 3,
  );
  for (
    let read = 0, write = 0;
    read < source.length;
    read += 2, write += 3
  ) {
    positions[write] = source[read] ?? 0;
    positions[write + 1] =
      source[read + 1] ?? 0;
  }
  data.positions = positions;
  data.indices = geometry.indices;
  data.applyToMesh(mesh);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  return mesh;
}

async function makeEngine(
  canvas: HTMLCanvasElement,
): Promise<MadeEngine> {
  const supported =
    await WebGPUEngine.IsSupportedAsync;
  if (supported) {
    try {
      const engine = new WebGPUEngine(canvas);
      await engine.initAsync();
      return { engine, kind: "webgpu" };
    } catch {
      // Explicit fallback, kind is reported.
    }
  }
  const engine = new Engine(canvas, true);
  return { engine, kind: "webgl2" };
}


function loadTileImage(
  url: string,
): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

async function makeOsmTexture(
  scene: Scene,
  rows: readonly (readonly string[])[],
): Promise<DynamicTexture | null> {
  const urls = rows.flatMap((row) => [...row]);
  const images = await Promise.all(
    urls.map((url) => loadTileImage(url)),
  );
  if (images.some((image) => image === null)) {
    return null;
  }
  const cols = rows[0]?.length ?? 0;
  const size = cols * 256;
  const mercator = document.createElement("canvas");
  mercator.width = size;
  mercator.height = size;
  const mercatorContext = mercator.getContext("2d");
  if (mercatorContext === null) return null;
  images.forEach((image, index) => {
    if (image === null) return;
    const x = (index % cols) * 256;
    const y = Math.floor(index / cols) * 256;
    mercatorContext.drawImage(image, x, y, 256, 256);
  });
  const textureWidth = Math.min(size, 2048);
  const equirect = document.createElement("canvas");
  equirect.width = textureWidth;
  equirect.height = textureWidth / 2;
  const equirectContext = equirect.getContext("2d");
  if (equirectContext === null) return null;
  for (let y = 0; y < equirect.height; y += 1) {
    const lat =
      90 - ((y + 0.5) / equirect.height) * 180;
    const latRad = (lat * Math.PI) / 180;
    const fraction =
      (1 -
        Math.log(
          Math.tan(latRad) + 1 / Math.cos(latRad),
        ) /
          Math.PI) /
      2;
    const sourceY = Math.min(
      size - 1,
      Math.max(0, Math.floor(fraction * size)),
    );
    equirectContext.drawImage(
      mercator,
      0,
      sourceY,
      size,
      1,
      0,
      y,
      textureWidth,
      1,
    );
  }
  const texture = new DynamicTexture(
    "osm-basemap-texture",
    { width: textureWidth, height: textureWidth / 2 },
    scene,
    false,
  );
  texture.wrapU = Texture.WRAP_ADDRESSMODE;
  texture.wrapV = Texture.CLAMP_ADDRESSMODE;
  texture.getContext().drawImage(equirect, 0, 0);
  texture.update();
  return texture;
}

function makeOsmMesh(
  scene: Scene,
  texture: DynamicTexture,
): Mesh {
  const cols = 145;
  const lats = [
    -90,
    -87.5,
    ...Array.from(
      { length: 69 },
      (_, index) => -85 + index * 2.5,
    ),
    87.5,
    90,
  ];
  const rows = lats.length;
  const radius = 1.003;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row < rows; row += 1) {
    const lat = lats[row] ?? 90;
    const latRad = (lat * Math.PI) / 180;
    for (let col = 0; col < cols; col += 1) {
      const lon = -180 + col * 2.5;
      const lonRad = (lon * Math.PI) / 180;
      const ring = Math.cos(latRad) * radius;
      const x = ring * Math.sin(lonRad);
      const y = radius * Math.sin(latRad);
      const z = -ring * Math.cos(lonRad);
      positions.push(x, y, z);
      normals.push(x / radius, y / radius, z / radius);
      uvs.push((lon + 180) / 360, (lat + 90) / 180);
    }
  }
  for (let row = 0; row < rows - 1; row += 1) {
    for (let col = 0; col < cols - 1; col += 1) {
      const a = row * cols + col;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const material = new StandardMaterial(
    "osm-basemap-material",
    scene,
  );
  material.diffuseTexture = texture;
  material.emissiveTexture = texture;
  material.emissiveColor = new Color3(1, 1, 1);
  material.specularColor = new Color3(0, 0, 0);
  material.disableLighting = true;
  const mesh = new Mesh("osm-basemap", scene);
  const data = new VertexData();
  data.positions = positions;
  data.normals = normals;
  data.uvs = uvs;
  data.indices = indices;
  data.applyToMesh(mesh);
  mesh.material = material;
  return mesh;
}


function makeTilePatchMesh(
  scene: Scene,
  patch: GlobeTilePatch,
): Mesh {
  const cols = 5;
  const rows = 5;
  const radius = 1.005;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row < rows; row += 1) {
    const v = row / (rows - 1);
    const lat =
      patch.north + (patch.south - patch.north) * v;
    const latRad = (lat * Math.PI) / 180;
    for (let col = 0; col < cols; col += 1) {
      const u = col / (cols - 1);
      const lon =
        patch.west + (patch.east - patch.west) * u;
      const lonRad = (lon * Math.PI) / 180;
      const ring = Math.cos(latRad) * radius;
      const x = ring * Math.sin(lonRad);
      const y = radius * Math.sin(latRad);
      const z = -ring * Math.cos(lonRad);
      positions.push(x, y, z);
      normals.push(x / radius, y / radius, z / radius);
      uvs.push(u, 1 - v);
    }
  }
  for (let row = 0; row < rows - 1; row += 1) {
    for (let col = 0; col < cols - 1; col += 1) {
      const a = row * cols + col;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const texture = new DynamicTexture(
    "osm-patch-texture-" + patch.key,
    { width: 256, height: 256 },
    scene,
    false,
  );
  texture.wrapU = Texture.CLAMP_ADDRESSMODE;
  texture.wrapV = Texture.CLAMP_ADDRESSMODE;
  const material = new StandardMaterial(
    "osm-patch-material-" + patch.key,
    scene,
  );
  material.diffuseTexture = texture;
  material.emissiveTexture = texture;
  material.emissiveColor = new Color3(1, 1, 1);
  material.specularColor = new Color3(0, 0, 0);
  material.disableLighting = true;
  material.alpha = 0;
  material.disableDepthWrite = true;
  void loadTileImage(patch.url).then((image) => {
    if (image === null) return;
    texture
      .getContext()
      .drawImage(image, 0, 0, 256, 256);
    texture.update();
    material.alpha = 1;
    material.disableDepthWrite = false;
  });
  const mesh = new Mesh(
    "osm-patch-" + patch.key,
    scene,
  );
  const data = new VertexData();
  data.positions = positions;
  data.normals = normals;
  data.uvs = uvs;
  data.indices = indices;
  data.applyToMesh(mesh);
  mesh.material = material;
  return mesh;
}



export async function createGlobe(
  surfaces: GlobeSurfaces,
): Promise<GlobeHandle> {
  let activeSurface = surfaces.surface;
  const activeCanvas = (): HTMLCanvasElement =>
    activeSurface === "designer"
      ? surfaces.designer
      : surfaces.globe;
  const syncCanvasSize = (
    target: HTMLCanvasElement,
  ): void => {
    if (
      target.clientWidth > 0 &&
      target.clientHeight > 0
    ) {
      target.width = target.clientWidth;
      target.height = target.clientHeight;
    }
  };
  const workingCanvas =
    document.createElement("canvas");
  const initialCanvas = activeCanvas();
  workingCanvas.width =
    initialCanvas.clientWidth > 0
      ? initialCanvas.clientWidth
      : 1280;
  workingCanvas.height =
    initialCanvas.clientHeight > 0
      ? initialCanvas.clientHeight
      : 720;
  workingCanvas.style.position = "fixed";
  workingCanvas.style.left = "-10000px";
  workingCanvas.style.top = "0";
  workingCanvas.setAttribute("aria-hidden", "true");
  document.body.append(workingCanvas);
  const made = await makeEngine(workingCanvas);
  const engine = made.engine;
  engine.inputElement = activeCanvas();
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.09, 0.07, 0.17, 1);
  const camera = new ArcRotateCamera(
    "camera", -Math.PI / 2, Math.PI / 2.4,
    3.2, Vector3.Zero(), scene);
  camera.attachControl();
  const globeView = engine.registerView(
    surfaces.globe,
    camera,
  );
  const designerView = engine.registerView(
    surfaces.designer,
    camera,
  );
  globeView.enabled = true;
  designerView.enabled = true;
  syncCanvasSize(surfaces.globe);
  syncCanvasSize(surfaces.designer);
  camera.lowerRadiusLimit = 1.8;
  camera.minZ = 0.01;
  camera.upperRadiusLimit = 6;
  camera.panningSensibility = 0;
  const light = new HemisphericLight(
    "light", new Vector3(0.5, 1, 0.3), scene);
  light.intensity = 1.1;
  const sphere = MeshBuilder.CreateSphere(
    "globe", { diameter: 2, segments: 64 }, scene);
  const material = new StandardMaterial(
    "ocean", scene);
  material.diffuseColor =
    new Color3(0.03, 0.07, 0.15);
  material.specularColor =
    new Color3(0.04, 0.05, 0.07);
  sphere.material = material;

  let landMesh: Mesh | null = null;
  let borderMesh: Mesh | null = null;
  let labelMesh: Mesh | null = null;
  let osmMesh: Mesh | null = null;
  const patchMeshes = new Map<string, Mesh>();
  const clearPatches = (): void => {
    patchMeshes.forEach((mesh) =>
      mesh.dispose(false, true),
    );
    patchMeshes.clear();
  };
  const setBasemap = (
    basemap: GlobeBasemap,
  ): void => {
    landMesh?.dispose(false, true);
    borderMesh?.dispose(false, true);
    labelMesh?.dispose(false, true);
    osmMesh?.dispose(false, true);
    landMesh = null;
    borderMesh = null;
    labelMesh = null;
    osmMesh = null;
    clearPatches();
    landMesh = makeBasemapMesh(
      scene,
      "basemap-land",
      densifyGeometry(basemap.land, false),
      makeBasemapMaterial(
        scene,
        made.kind,
        "basemap-land-material",
        new Color4(0.20, 0.30, 0.24, 1),
        1.002,
        Material.TriangleFillMode,
      ),
    );
    borderMesh = makeBasemapMesh(
      scene,
      "basemap-borders",
      densifyGeometry(basemap.borders, true),
      makeBasemapMaterial(
        scene,
        made.kind,
        "basemap-border-material",
        new Color4(0.50, 0.62, 0.68, 1),
        1.004,
        Material.LineListDrawMode,
      ),
    );
    labelMesh = makeLabelMesh(scene, basemap);
  };
  const setOsmBasemap = async (
    rows: readonly (readonly string[])[],
  ): Promise<boolean> => {
    const texture = await makeOsmTexture(scene, rows);
    if (texture === null) return false;
    landMesh?.dispose(false, true);
    borderMesh?.dispose(false, true);
    labelMesh?.dispose(false, true);
    osmMesh?.dispose(false, true);
    landMesh = null;
    borderMesh = null;
    labelMesh = null;
    clearPatches();
    osmMesh = makeOsmMesh(scene, texture);
    return true;
  };

  engine.runRenderLoop(() => {
    scene.render();
  });
  return {
    engineKind: made.kind,
    setBasemap,
    setOsmBasemap,
    setOsmTilePatches: (patches) => {
      const wanted = new Set(
        patches.map((patch) => patch.key),
      );
      patchMeshes.forEach((mesh, key) => {
        if (!wanted.has(key)) {
          mesh.dispose(false, true);
          patchMeshes.delete(key);
        }
      });
      patches.forEach((patch) => {
        if (!patchMeshes.has(patch.key)) {
          patchMeshes.set(
            patch.key,
            makeTilePatchMesh(scene, patch),
          );
        }
      });
    },
    onCameraView: (handler) => {
      camera.onViewMatrixChangedObservable.add(
        () => {
          const p = camera.position.normalize();
          handler({
            radius: camera.radius,
            lon:
              (Math.atan2(p.x, -p.z) * 180) /
              Math.PI,
            lat: (Math.asin(p.y) * 180) / Math.PI,
          });
        },
      );
    },
    setSurface: (surface) => {
      if (surface === activeSurface) {
        syncCanvasSize(activeCanvas());
        return;
      }
      activeSurface = surface;
      globeView.enabled = true;
      designerView.enabled = true;
      camera.detachControl();
      scene.detachControl();
      engine.inputElement = activeCanvas();
      scene.attachControl();
      camera.attachControl();
      syncCanvasSize(activeCanvas());
    },
    resize: () => {
      syncCanvasSize(activeCanvas());
    },
    dispose: () => {
      engine.stopRenderLoop();
      engine.unRegisterView(surfaces.globe);
      engine.unRegisterView(surfaces.designer);
      scene.dispose();
      engine.dispose();
      workingCanvas.remove();
    },
  };
}
