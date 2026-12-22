import * as THREE from 'three';

// Shared uniforms keep the indirect fill in step with the clock and room switches.
// Limit work to the static house kit. Each fragment samples only its own room.
export function interiorLighting(house) {
  const lighting = (house.indirect = new THREE.Vector3());
  const prepared = new WeakSet();
  return (material) => {
    if (!material.isMeshStandardMaterial || material.transparent || prepared.has(material)) return;
    prepared.add(material);
    material.onBeforeCompile = (shader) => {
      shader.uniforms.roomPower = { value: lighting };
      shader.vertexShader =
        'varying vec3 roomPoint;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `#include <project_vertex>
        roomPoint=(modelMatrix * vec4(transformed,1.)).xyz;`,
        );
      shader.fragmentShader =
        'varying vec3 roomPoint;\nuniform vec3 roomPower;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        bool upstairs = roomPoint.y >= ${house.secondFloor.position.y.toFixed(4)};
        vec3 p = roomPoint - vec3(0.,upstairs ? ${house.secondFloor.position.y.toFixed(4)} : 0.26,0.);
        vec2 edges = (upstairs ? vec2(6.59,4.99) : vec2(5.92,4.48)) - abs(p.xz);
        float ceiling = upstairs ? 3.19 : 2.70;
        if(min(edges.x,edges.y)>0. && p.y>=-0.005 && p.y<=ceiling){
          vec3 n = inverseTransformDirection(normal, viewMatrix);
          float window = 1.-smoothstep(0.,3.6,min(edges.x,edges.y));
          vec3 daylight = vec3(.16,.192,.222) * (.38+window) * roomPower.x;
          // Upper reading lamps, bedside pair and mirror strip, in local metres.
          float power = upstairs ? roomPower.y : roomPower.z;
          vec3 source = vec3(-3.6+sign(p.x+3.6)*1.51,.94,-4.46);
          if(!upstairs) source=vec3(-3.76+sign(p.x+3.76)*1.36,.85,-3.56);
          else if(p.x>.7 && p.z<.1) source=vec3(3.12,1.167,-4.25);
          else if(p.z>.1) source=p.x>3.92 ? vec3(clamp(p.x,4.69,5.69),2.18,.5) : vec3(3.49,1.14,4.08);
          vec3 d = source-p;
          float r2 = dot(d,d);
          float falloff = (1.-smoothstep(.22,3.1,r2))/(.13+r2);
          float lambert = max(dot(n,d)*inversesqrt(.001+r2),0.);
          float bounce = upstairs ? .17 : .055;
          vec3 warm = power*vec3(1.,.62,.31)*(bounce+falloff*(.10+.42*lambert));
          outgoingLight += diffuseColor.rgb*(daylight+warm)*(.78+.22*n.y);
          // Diffuse bounce fades towards the floor and under low furniture.
          outgoingLight *= .73+.27*smoothstep(.025,.82,p.y)+.14*max(0.,n.y);
          // Soft wall gradients where ceilings and skirtings meet.
          float contact = min(p.y, ceiling-p.y);
          outgoingLight *= 1.-.48*(1.-abs(n.y))*(1.-smoothstep(0.,.42,contact));
        }
        #include <opaque_fragment>`,
        );
    };
  };
}
