// Offline import for Brian (Mixamo). Bake a looping gait from his standing pose.
// Units in the source rig are centimetres, with +Z pointing forwards.
import * as T from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const folder = process.argv[2];
if (!folder) throw new Error('Supply a folder containing resident.fbx and walking.fbx');

// Decode embedded textures offline instead of instantiating browser Image elements.
globalThis.window = { URL };
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const images = new Map();
URL.createObjectURL = (blob) => {
  const id = 'blob:' + images.size;
  images.set(id, blob);
  return id;
};
T.TextureLoader.prototype.load = (url) => {
  const texture = new T.Texture();
  texture.sourceBlob = images.get(url);
  return texture;
};
function readFBX(name) {
  const bytes = readFileSync(join(folder, name + '.fbx'));
  return new FBXLoader().parse(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
}
const model = readFBX('resident');
const idle = model.animations.find((c) => c.duration > 0);
idle.name = 'Idle';
const rise = readFBX('walking').animations.find((c) => c.duration > 0);
const prefix = idle.tracks.find((t) => t.name.endsWith('Hips.position')).name.split('Hips.')[0];
const bone = (name) => model.getObjectByName(prefix + name);
const hips = bone('Hips');
const skin = model.getObjectByName('Ch01_Body');
const diffuse = skin.material.map.sourceBlob;
const shoes = model.getObjectByName('Ch01_Sneakers');
const material = new T.MeshStandardMaterial({ roughness: 0.82 });
// FBXLoader represents joints shared by clothing as extra identity child bones.
const duplicates = [];
model.traverse((o) => {
  if (o.isBone && o.name === o.parent.name) duplicates.push(o);
  if (!o.isSkinnedMesh) return;
  o.skeleton.bones = o.skeleton.bones.map((b) => model.getObjectByName(b.name));
  o.material = material;
  o.geometry = mergeVertices(o.geometry);
  const uv = o.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
});
for (const o of duplicates) o.removeFromParent();
model.getObjectByName('Ch01_Eyelashes')?.removeFromParent();

const vec = () => new T.Vector3(),
  quat = () => new T.Quaternion();
const pos = (b) => b.getWorldPosition(vec()),
  rot = (b) => b.getWorldQuaternion(quat());
const axisX = new T.Vector3(1, 0, 0),
  axisY = new T.Vector3(0, 1, 0);
function worldRotation(b, q) {
  b.quaternion.copy(rot(b.parent).invert().multiply(q));
}
function aim(parent, child, target) {
  const origin = pos(parent);
  const q = quat().setFromUnitVectors(
    pos(child).sub(origin).normalize(),
    target.clone().sub(origin).normalize(),
  );
  worldRotation(parent, q.multiply(rot(parent)));
}
function samplePose(clip, time) {
  for (const track of clip.tracks) {
    const [name, property] = track.name.split('.');
    const joint = model.getObjectByName(name.replace(/^mixamorig\d*/, prefix));
    joint[property].fromArray(track.createInterpolant().evaluate(time));
  }
}
const solePoint = vec();
function sole() {
  model.updateMatrixWorld(true);
  let y = Infinity;
  for (let i = 0; i < shoes.geometry.attributes.position.count; i++)
    y = Math.min(y, shoes.getVertexPosition(i, solePoint).y);
  return y;
}
// Correct small vertical offsets on the imported animation, using the shoe mesh.
const translation = idle.tracks.find((t) => t.name.endsWith('Hips.position'));
for (let i = 0; i < translation.times.length; i++) {
  samplePose(idle, translation.times[i]);
  translation.values[i * 3 + 1] -= sole();
}
samplePose(rise, rise.duration);
const sides = ['Left', 'Right'].map((side, i) => {
  const thigh = bone(side + 'UpLeg'),
    shin = bone(side + 'Leg'),
    foot = bone(side + 'Foot');
  const toe = bone(side + 'ToeBase'),
    arm = bone(side + 'Arm');
  const v = pos(toe).sub(pos(foot));
  return {
    sign: i === 0 ? 1 : -1,
    thigh,
    shin,
    foot,
    arm,
    armRest: rot(arm),
    footRest: quat()
      .setFromAxisAngle(axisY, -Math.atan2(v.x, v.z) * 0.82)
      .multiply(rot(foot)),
    upper: shin.position.length(),
    lower: foot.position.length(),
  };
});
const spine = bone('Spine1'),
  spineRest = rot(spine);
function stride(t) {
  const phase = t * Math.PI * 2;
  hips.position.set(2.15 * Math.sin(phase), 96.4 - 1.85 * Math.cos(2 * phase), 0);
  hips.quaternion.setFromEuler(
    new T.Euler(0.03, -0.085 * Math.cos(phase), 0.035 * Math.sin(phase)),
  );
  worldRotation(
    spine,
    quat()
      .setFromAxisAngle(axisY, 0.09 * Math.cos(phase))
      .multiply(spineRest),
  );
  for (const { sign, thigh, shin, foot, arm, armRest, footRest, upper, lower } of sides) {
    const f = (t + (sign < 0 ? 0.5 : 0)) % 1;
    const swing = Math.max(0, (f - 0.56) / 0.44);
    const lift = Math.sin(swing * Math.PI);
    // Feet travel backwards at the route speed throughout ground contact.
    const z = 29.68 - 106 * f + 106 * T.MathUtils.smoothstep(swing, 0, 1);
    const ankle = new T.Vector3(sign * 8.8, 11.8 + 10 * lift * lift, z);
    const hip = pos(thigh),
      line = ankle.clone().sub(hip),
      distance = line.length();
    const along = (upper ** 2 - lower ** 2 + distance ** 2) / (2 * distance);
    const bend = Math.sqrt(Math.max(0, upper ** 2 - along ** 2));
    line.normalize();
    const pole = new T.Vector3(sign * 0.08, 0, 1).projectOnPlane(line).normalize();
    const knee = hip.addScaledVector(line, along).addScaledVector(pole, bend);
    aim(thigh, shin, knee);
    aim(shin, foot, ankle);
    worldRotation(
      foot,
      quat()
        .setFromAxisAngle(axisX, 0.32 * lift * (1 - swing))
        .multiply(footRest),
    );
    worldRotation(
      arm,
      quat()
        .setFromAxisAngle(axisX, sign * 0.3 * Math.cos(phase))
        .multiply(armRest),
    );
  }
  hips.position.y -= sole();
  // Keep Brian looking along his route instead of up at the end of the rise.
  worldRotation(bone('Head'), quat().setFromAxisAngle(axisX, 0.065));
}
// Sample contact densely to keep the sole grounded between interpolated poses.
const frames = 145;
const times = Array.from({ length: frames }, (_, i) => (i * 1.12) / (frames - 1));
const tracks = idle.tracks.map((t) => ({ track: t, values: [] }));
for (let i = 0; i < frames; i++) {
  stride(i / (frames - 1));
  for (const { track, values } of tracks) {
    const [name, property] = track.name.split('.');
    model.getObjectByName(name)[property].toArray(values, values.length);
  }
}
const walk = new T.AnimationClip(
  'Walk',
  -1,
  tracks.map(({ track, values }) => new track.constructor(track.name, times, values)),
);
samplePose(idle, 0);
model.scale.setScalar(0.01);
model.updateMatrixWorld(true);
const binary = await new GLTFExporter().parseAsync(model, {
  binary: true,
  animations: [idle.optimize(), walk.optimize()],
});
const image = execFileSync(
  'python',
  [
    '-c',
    `from PIL import Image
import sys,io
im=Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGB')
im.thumbnail((1536,1536),Image.Resampling.LANCZOS)
im.save(sys.stdout.buffer,format='JPEG',quality=91,optimize=True)`,
  ],
  { input: Buffer.from(await diffuse.arrayBuffer()), maxBuffer: 5000000 },
);
// Append one shared compressed albedo atlas to the GLB binary chunk.
const glb = Buffer.from(binary),
  end = 20 + glb.readUInt32LE(12);
const json = JSON.parse(glb.subarray(20, end).toString());
const data = glb.subarray(end + 8);
json.images = [{ bufferView: json.bufferViews.length, mimeType: 'image/jpeg' }];
json.bufferViews.push({ buffer: 0, byteOffset: data.length, byteLength: image.length });
json.textures = [{ source: 0 }];
for (const m of json.materials) m.pbrMetallicRoughness.baseColorTexture = { index: 0 };
json.buffers[0].byteLength = data.length + image.length;
const padded = (b, pad = 0) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, pad)]);
const meta = padded(Buffer.from(JSON.stringify(json)), 32),
  pixels = padded(image);
const header = glb.subarray(0, 20),
  binHeader = glb.subarray(end, end + 8);
header.writeUInt32LE(28 + meta.length + data.length + pixels.length, 8);
header.writeUInt32LE(meta.length, 12);
binHeader.writeUInt32LE(data.length + pixels.length, 0);
mkdirSync('public/models/characters', { recursive: true });
writeFileSync(
  'public/models/characters/brian.glb',
  Buffer.concat([header, meta, binHeader, data, pixels]),
);
console.log(
  json.animations.map((c) => c.name),
  json.nodes.length,
  header.readUInt32LE(8),
  'bytes',
);
