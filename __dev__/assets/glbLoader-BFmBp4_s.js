import{t as e}from"./three-render-f0RIonRF.js";import{n as t,r as n,t as r}from"./three-gltf-CZSnljjD.js";import{$n as i,U as a,Wr as o,ar as s,ea as c,jr as l,mr as u,or as d,ro as f}from"./three-core-DYovrwfO.js";import{S as p,b as m,g as h,h as g,x as ee}from"./index-Cp0eEu9b.js";import{n as _}from"./lod-bADQuZkw.js";import"./GameViewport-DGRTc0p3.js";var v=[`low`,`medium`,`high`],y=[`wall-kit-4sided`,`upper-terrace`,`ceremonial-spine`,`courtyard-landmarks`,`cliffs-and-karst`,`seasonal-trees-kit`],te={"wall-kit-4sided":{position:[0,.2,0]},"upper-terrace":{position:[0,0,-4.55]},"ceremonial-spine":{position:[0,0,2]},"courtyard-landmarks":{position:[0,.2,2.8]},"cliffs-and-karst":{position:[0,0,-1.5]},"seasonal-trees-kit":{position:[0,.2,0]}},ne=[{archetype:`cherry`,minX:-1/0,maxX:-3.5,centerX:-5.5},{archetype:`summer`,minX:-3.5,maxX:.1,centerX:-1.7},{archetype:`maple`,minX:.1,maxX:3.7,centerX:1.9},{archetype:`willow`,minX:3.7,maxX:1/0,centerX:5.5}];function re(e,t){return e===`spring`?t===`blossom`?`cherry`:`summer`:e===`summer`?`summer`:e===`autumn`?t===`secondary`?`summer`:`maple`:t===`blossom`?`cherry`:`summer`}function b(e){if(!Array.isArray(e))return[];let t=[];for(let n of e){if(!n||typeof n!=`object`)continue;let e=n,r=x({...e,buildingId:e.kitId??e.id});if(!r)continue;let i={};for(let t of v){let n=r.lods[t];n&&(i[t]={...n,glbPath:typeof e.lods?.[t]?.glbPath==`string`&&e.lods[t].glbPath.trim()?e.lods[t].glbPath.trim():`/models/environment/${r.id}/${r.id}.${t}.glb`})}t.push({id:r.id,kitId:typeof e.kitId==`string`&&e.kitId.trim()?e.kitId.trim():r.id,nameVi:r.nameVi,nameEn:r.nameEn,titleVi:r.titleVi,titleEn:r.titleEn,footprint:r.footprint,hasSnow:r.hasSnow,hasCourtyard:r.hasCourtyard,parts:r.parts,...r.blendDriveId?{blendDriveId:r.blendDriveId}:{},lods:i})}return t}function x(e){let t=typeof e.id==`string`?e.id.trim():``;if(!t)return null;let n=h(t),r={},i=e.lods&&typeof e.lods==`object`?e.lods:{};for(let e of v){let n=i[e];if(!n||typeof n!=`object`)continue;let a={glbPath:typeof n.glbPath==`string`&&n.glbPath.trim()?n.glbPath.trim():`/models/buildings/${t}/${t}.${e}.glb`};typeof n.relativeGlbPath==`string`&&n.relativeGlbPath.trim()&&(a.relativeGlbPath=n.relativeGlbPath.replace(/^\/+/,``)),typeof n.glbDriveId==`string`&&n.glbDriveId.trim()&&(a.glbDriveId=n.glbDriveId.trim()),typeof n.fileSizeBytes==`number`&&Number.isFinite(n.fileSizeBytes)&&(a.fileSizeBytes=n.fileSizeBytes),typeof n.vertices==`number`&&Number.isFinite(n.vertices)&&(a.vertices=n.vertices),typeof n.triangles==`number`&&Number.isFinite(n.triangles)&&(a.triangles=n.triangles),r[e]=a}let a=e.footprint,o=Array.isArray(a)&&a.length===2&&a.every(e=>typeof e==`number`&&Number.isFinite(e)&&e>0)?[a[0],a[1]]:[2.5,2.5],s={id:t,buildingId:typeof e.buildingId==`string`&&e.buildingId.trim()?e.buildingId.trim():t,nameVi:typeof e.nameVi==`string`&&e.nameVi.trim()?e.nameVi.trim():n,nameEn:typeof e.nameEn==`string`&&e.nameEn.trim()?e.nameEn.trim():n,titleVi:typeof e.titleVi==`string`&&e.titleVi.trim()?e.titleVi.trim():`GLB`,titleEn:typeof e.titleEn==`string`&&e.titleEn.trim()?e.titleEn.trim():`GLB`,footprint:o,hasSnow:!!e.hasSnow,hasCourtyard:!!e.hasCourtyard,parts:Array.isArray(e.parts)?e.parts.filter(e=>typeof e==`string`&&e.trim()!==``):[],lods:r};return typeof e.blendDriveId==`string`&&e.blendDriveId.trim()&&(s.blendDriveId=e.blendDriveId.trim()),s}function ie(e){if(!Array.isArray(e))return[];let t=[];for(let n of e){if(!n||typeof n!=`object`)continue;let e=x(n);e&&t.push(e)}return t}function ae(e){return e===`low`?[`low`]:e===`medium`?[`low`,`medium`]:[`low`,`high`]}function oe(e,t){return e.lods[t]?.glbPath??null}function se(e,t){let n=ae(t).filter(t=>!!e.lods[t]?.glbPath);if(n.length>0)return n;let r=(t===`high`?[`high`,`medium`,`low`]:t===`medium`?[`medium`,`low`,`high`]:[`low`,`medium`,`high`]).find(t=>!!e.lods[t]?.glbPath);return r?[r]:[]}function S(e){return/Snow_?Courtyard/i.test(e)?`snow-courtyard`:/Snow_?Core/i.test(e)||/Snow/i.test(e)?`snow-core`:/Courtyard/i.test(e)?`courtyard`:/Core/i.test(e)?`core`:`other`}function C(e,t){let n=S(e),r=t.showSnow??t.season===`winter`;return n===`courtyard`?t.showCourtyard:n===`snow-core`?r:n!==`snow-courtyard`||r&&t.showCourtyard}var w={spring:`#ffffff`,summer:`#fffdf8`,autumn:`#f6ead9`,winter:`#eef4fa`};function T(e){return w[e]}function E(e,t){return S(e)===`core`||_(t).castShadowsOnProps}function D(e={}){return!!(e.mode===`test`||e.webdriver===!0||typeof e.userAgent==`string`&&/HeadlessChrome|Playwright/i.test(e.userAgent))}function ce(){let e=typeof navigator<`u`?navigator:void 0;return D({webdriver:e?.webdriver===!0,userAgent:e?.userAgent,mode:`production`})}function le(e){return e.hasManifestEntry||e.loadFailed?!1:e.isHeadlessTest}function ue(e,t){e.shadowMap.autoUpdate=t,e.shadowMap.needsUpdate=!0}function de(e){e.shadowMap.needsUpdate=!0}var O=new Map,k=new Map,A=new Map,j=new r;j.setMeshoptDecoder(n);var M=null,N=null,P=new Set([`Mat_AuraRay`,`Mat_AuraHalo`,`Mat_SlashWhite`,`Mat_SlashPink`,`Mat_SlashViolet`,`Mat_CyanEyeGlow`,`Mat_VfxMagentaCyan`,`Mat_VfxCyanCore`]),F=new Set([`Mat_AuraRay`,`Mat_AuraHalo`]),I=new f(0,1,0),L=new o,R=new o,z=new o,B=new f,V=new f,H=new f,U=new f,W=new f,G=`
uniform float uHellfireTime;
varying vec2 vHellfireUv;
varying vec3 vFlameLocalPos;
varying vec3 vFlameViewNormal;

float hellfireHash3(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float hellfireNoise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(hellfireHash3(i + vec3(0, 0, 0)), hellfireHash3(i + vec3(1, 0, 0)), f.x),
      mix(hellfireHash3(i + vec3(0, 1, 0)), hellfireHash3(i + vec3(1, 1, 0)), f.x),
      f.y
    ),
    mix(
      mix(hellfireHash3(i + vec3(0, 0, 1)), hellfireHash3(i + vec3(1, 0, 1)), f.x),
      mix(hellfireHash3(i + vec3(0, 1, 1)), hellfireHash3(i + vec3(1, 1, 1)), f.x),
      f.y
    ),
    f.z
  );
}

float hellfireFbm3(vec3 p) {
  float v = 0.0;
  float a = 0.54;
  for (int i = 0; i < 3; i++) {
    v += a * hellfireNoise3(p);
    p = p * 2.08 + vec3(13.1, 7.7, 5.3);
    a *= 0.48;
  }
  return v;
}
`;function K(e){let t={uHellfireTime:{value:0},uFlameDrag:{value:new f(0,0,0)}};e.userData._hellfireUniforms=t,e.customProgramCacheKey=()=>`hellfire-volumetric-v2`,e.onBeforeCompile=e=>{e.uniforms.uHellfireTime=t.uHellfireTime,e.uniforms.uFlameDrag=t.uFlameDrag,e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
uniform float uHellfireTime;
uniform vec3 uFlameDrag;
varying vec2 vHellfireUv;
varying vec3 vFlameLocalPos;
varying vec3 vFlameViewNormal;`).replace(`#include <begin_vertex>`,`#include <begin_vertex>
// Derive normalized height strictly from local Y (-0.156 skull base -> +0.764 apex)
// so it is immune to glTF UV V-flip!
float hMask = clamp((position.y + 0.156) / 0.92, 0.0, 1.0);
vHellfireUv = vec2(uv.x, hMask);
float bend = hMask * hMask;
float t = uHellfireTime;
// Energetic rising flame turbulence + organic lateral lick displacement
float waveX = sin(position.y * 12.2 - t * 13.0 + position.z * 9.6) * 0.60
            + cos(position.y * 20.5 - t * 19.5 - position.x * 12.8) * 0.40;
float waveZ = cos(position.y * 12.8 - t * 14.2 + position.x * 10.2) * 0.60
            + sin(position.y * 21.8 - t * 21.0 + position.z * 11.5) * 0.40;
float surge = sin(t * 15.0 + position.x * 9.0 - position.z * 7.7) * 0.55
            + cos(t * 24.0 + position.y * 6.4) * 0.45;
transformed.x += waveX * 0.086 * bend + uFlameDrag.x * bend * 1.10;
transformed.z += waveZ * 0.086 * bend + uFlameDrag.z * bend * 1.10;
transformed.y += (0.056 * surge + 0.022 * sin(t * 11.0)) * hMask + clamp(uFlameDrag.y, -0.16, 0.22) * bend * 0.45;
vFlameLocalPos = transformed;`).replace(`#include <beginnormal_vertex>`,`#include <beginnormal_vertex>
vFlameViewNormal = normalize(normalMatrix * objectNormal);`),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>\n${G}`).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
float t = uHellfireTime;
float h = clamp(vHellfireUv.y, 0.0, 1.0);

// Vertically stretched 3D fire turbulence scrolling rapidly upward (+Y)
vec3 sampleP = vFlameLocalPos * vec3(9.4, 3.45, 9.4);
vec3 curl = vec3(
  sin(sampleP.y * 2.1 - t * 7.5 + sampleP.z * 1.1),
  0.25 * cos(sampleP.x * 1.8 - t * 6.0),
  cos(sampleP.y * 1.9 - t * 7.0 - sampleP.x * 1.1)
) * (0.34 + 0.72 * h);

float f1 = hellfireFbm3(sampleP + curl + vec3(0.0, -t * 5.2, 0.0));
float f2 = hellfireFbm3(sampleP * 2.15 - curl * 0.65 + vec3(3.1, -t * 8.8, -2.3));
float fireField = f1 * 0.62 + f2 * 0.38;

// Keep blazing fire hugging the skull sides/temples while softly feathering upper silhouette edges
float ndv = abs(dot(normalize(vFlameViewNormal), normalize(vViewPosition)));
float edgeSoft = mix(smoothstep(0.03, 0.32, ndv), smoothstep(0.08, 0.52, ndv), h);

// Clear the front face oval (eyes, nose, teeth) while brow, temples, cheeks & crown burn fiercely
float faceHoriz = 1.0 - smoothstep(0.082, 0.158, abs(vFlameLocalPos.x));
float faceFront = smoothstep(0.03, 0.145, vFlameLocalPos.z);
float faceVert = 1.0 - smoothstep(0.068, 0.165, vFlameLocalPos.y);
float faceClearance = 1.0 - 0.94 * faceHoriz * faceFront * faceVert;

// Base hugs skull smoothly (h=0..0.15), upper flame breaks into wild dancing tongues (h=0.35..1.0)
float baseFade = smoothstep(0.0, 0.12, h);
float flameEnergy = fireField + (1.0 - pow(h, 0.68)) * 0.44;
float tongues = smoothstep(0.46 + h * 0.34, 0.68 + h * 0.30, flameEnergy);
float topBreak = 1.0 - smoothstep(0.62, 0.98, h + (0.54 - fireField) * 0.52);

// Radial temperature: hot cyan-white inner core against skull -> saturated electric blue outer tongues
float radDist = length(vFlameLocalPos.xz);
float innerCore = 1.0 - smoothstep(0.13, 0.265, radDist);
float heat = clamp(
  (flameEnergy - 0.42) * 1.28 + innerCore * 0.38 * (1.0 - h * 0.72) - h * 0.42,
  0.0,
  1.0
);

float flicker = 0.88 + 0.16 * sin(t * 19.0 + vFlameLocalPos.x * 13.0) + 0.10 * cos(t * 31.0 - vFlameLocalPos.z * 11.0);
float density = baseFade * topBreak * edgeSoft * faceClearance * tongues;

// Saturated Ghost Rider blue hellfire color ramp (calibrated for 4 additive shells -> vivid blue, never flat white blob)
vec3 deepCobalt  = vec3(0.01, 0.12, 0.95);
vec3 blazeBlue   = vec3(0.03, 0.46, 1.00);
vec3 cyanCore    = vec3(0.24, 0.88, 1.00);
vec3 whiteHot    = vec3(0.84, 0.98, 1.00);

vec3 flameColor = mix(deepCobalt, blazeBlue, smoothstep(0.06, 0.42, heat));
flameColor = mix(flameColor, cyanCore, smoothstep(0.42, 0.76, heat));
flameColor = mix(flameColor, whiteHot, smoothstep(0.76, 0.98, heat));

diffuseColor.rgb = vec3(0.0);
diffuseColor.a = clamp(density * 0.52, 0.0, 1.0);
totalEmissiveRadiance = flameColor * density * (0.58 + 0.62 * innerCore * (1.0 - h * 0.5)) * flicker;`)}}function fe(e){let t={uHellfireTime:{value:0},uFlameDrag:{value:new f(0,0,0)}};e.userData._hellfireUniforms=t,e.customProgramCacheKey=()=>`hellfire-socket-v1`,e.onBeforeCompile=e=>{e.uniforms.uHellfireTime=t.uHellfireTime,e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
uniform float uHellfireTime;
varying vec2 vHellfireUv;
varying vec3 vFlameLocalPos;
varying vec3 vFlameViewNormal;`).replace(`#include <begin_vertex>`,`#include <begin_vertex>
float h = clamp(uv.x, 0.0, 1.0);
vHellfireUv = vec2(uv.y, h);
float bend = h * h;
float t = uHellfireTime;
float wx = sin(t * 17.5 - h * 7.5 + position.x * 48.0 + position.z * 30.0);
float wz = cos(t * 19.0 - h * 8.5 - position.y * 38.0 + position.x * 32.0);
float surge = sin(t * 21.0 + position.x * 32.0) * 0.55 + cos(t * 31.0 + position.y * 24.0) * 0.45;
transformed.x += wx * 0.011 * bend;
transformed.z += wz * 0.006 * bend;
transformed.y += (0.010 * surge + 0.0045 * sin(t * 14.0)) * h;
vFlameLocalPos = transformed;`).replace(`#include <beginnormal_vertex>`,`#include <beginnormal_vertex>
vFlameViewNormal = normalize(normalMatrix * objectNormal);`),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>\n${G}`).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
float t = uHellfireTime;
float h = clamp(vHellfireUv.y, 0.0, 1.0);

// Fast miniature upward-roaring 3D fire field inside the eye sockets & mouth
vec3 sp = vFlameLocalPos * vec3(37.0, 18.5, 37.0);
vec3 curl = vec3(
  sin(sp.y * 1.8 - t * 9.0 + sp.z * 0.9),
  0.0,
  cos(sp.y * 1.7 - t * 8.5 - sp.x * 0.9)
) * (0.28 + 0.65 * h);

float f1 = hellfireFbm3(sp + curl + vec3(0.0, -t * 7.2, 0.0));
float f2 = hellfireFbm3(sp * 2.1 - curl * 0.6 + vec3(2.7, -t * 11.4, -1.9));
float fireField = f1 * 0.62 + f2 * 0.38;

float ndv = abs(dot(normalize(vFlameViewNormal), normalize(vViewPosition)));
float edgeSoft = mix(smoothstep(0.04, 0.34, ndv), smoothstep(0.08, 0.52, ndv), h);

float flameEnergy = fireField + (1.0 - pow(h, 0.68)) * 0.62;
float tongues = smoothstep(0.42 + h * 0.36, 0.64 + h * 0.28, flameEnergy);
float tipFade = 1.0 - smoothstep(0.62, 0.99, h + (0.52 - fireField) * 0.48);

float coreHot = clamp((1.0 - h * 1.45) * 0.64 + (fireField - 0.38) * 0.72, 0.0, 1.0);
float flicker = 0.88 + 0.18 * sin(t * 21.0 + vFlameLocalPos.x * 32.0) + 0.10 * cos(t * 34.0 - vFlameLocalPos.y * 24.0);
float density = tipFade * edgeSoft * tongues;

// Rich saturated blue-cyan hellfire gradient matching the head crown without blowing out to flat white
vec3 deepCobalt  = vec3(0.01, 0.14, 1.00);
vec3 blazeBlue   = vec3(0.03, 0.48, 1.00);
vec3 cyanCore    = vec3(0.18, 0.86, 1.00);
vec3 whiteHot    = vec3(0.68, 0.97, 1.00);

vec3 flameColor = mix(deepCobalt, blazeBlue, smoothstep(0.05, 0.42, coreHot));
flameColor = mix(flameColor, cyanCore, smoothstep(0.42, 0.78, coreHot));
flameColor = mix(flameColor, whiteHot, smoothstep(0.78, 0.98, coreHot));

diffuseColor.rgb = vec3(0.0);
diffuseColor.a = clamp(density * 0.72, 0.0, 1.0);
totalEmissiveRadiance = flameColor * density * (0.76 + 0.62 * (1.0 - h)) * flicker;`)}}function q(e,t){let n={uHellfireTime:{value:0},uFlameDrag:{value:new f(0,0,0)}};e.userData._hellfireUniforms=n,e.customProgramCacheKey=()=>t?`spectral-vfx-pillar-v1`:`spectral-vfx-slash-v1`,e.onBeforeCompile=e=>{e.uniforms.uHellfireTime=n.uHellfireTime,e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
uniform float uHellfireTime;
varying vec2 vHellfireUv;
varying vec3 vFlameLocalPos;
varying vec3 vFlameViewNormal;`).replace(`#include <begin_vertex>`,`#include <begin_vertex>
vHellfireUv = uv;
float t = uHellfireTime;
// Subtle living energy ripple along the slash ribbon / skill pillar
float ripple = sin(position.x * 7.5 + position.y * 6.0 - t * 14.0) * 0.014
             + cos(position.z * 8.5 - t * 18.0) * 0.010;
transformed += objectNormal * ripple;
vFlameLocalPos = transformed;`).replace(`#include <beginnormal_vertex>`,`#include <beginnormal_vertex>
vFlameViewNormal = normalize(normalMatrix * objectNormal);`);let r=t?`#include <emissivemap_fragment>
float t = uHellfireTime;
// Pillar height strictly from local Y (immune to glTF UV V-flip)
float h = clamp(vFlameLocalPos.y / 1.85, 0.0, 1.0);
float u = vHellfireUv.x;

// Swirling rising spectral vortex noise
vec3 sp = vec3(vFlameLocalPos.x * 4.6, vFlameLocalPos.y * 2.2 - t * 4.8, vFlameLocalPos.z * 4.6);
float n1 = hellfireFbm3(sp);
float n2 = hellfireFbm3(sp * 2.1 + vec3(2.4, -t * 7.2, -1.7));
float energy = n1 * 0.62 + n2 * 0.38;

// Soft edge Fresnel feathering & vertical base/top fade so pillar blends smoothly into dark arena
float ndv = abs(dot(normalize(vFlameViewNormal), normalize(vViewPosition)));
float edgeSoft = smoothstep(0.05, 0.55, ndv);
float vertFade = smoothstep(0.0, 0.14, h) * (1.0 - smoothstep(0.48, 1.0, h));
float wisps = smoothstep(0.28 + h * 0.22, 0.72 + h * 0.18, energy + 0.18 * (1.0 - h));
float streaks = smoothstep(0.50, 0.82, sin(u * 18.84955 + t * 5.0 + n1 * 4.2) * 0.5 + 0.5);

float alpha = vertFade * edgeSoft * (wisps * 0.68 + streaks * wisps * 0.36);
float hot = clamp((energy - 0.35) * 1.25 + streaks * 0.32 - h * 0.35, 0.0, 1.0);

vec3 deepViolet = vec3(0.26, 0.07, 0.80);
vec3 electricBlue = vec3(0.04, 0.44, 1.00);
vec3 iceCyan = vec3(0.32, 0.90, 1.00);
vec3 col = mix(deepViolet, electricBlue, smoothstep(0.08, 0.52, hot));
col = mix(col, iceCyan, smoothstep(0.52, 0.94, hot));

diffuseColor.rgb = vec3(0.0);
diffuseColor.a = clamp(alpha * 0.68, 0.0, 0.78);
totalEmissiveRadiance = col * alpha * 0.92;`:`#include <emissivemap_fragment>
float t = uHellfireTime;
float u = clamp(vHellfireUv.x, 0.0, 1.0);
// Symmetric cross-ribbon mask (sin(PI * v) is 0 at both v=0 and v=1 -> immune to UV V-flip!)
float across = sin(clamp(vHellfireUv.y, 0.0, 1.0) * 3.14159265);
float acrossSoft = smoothstep(0.0, 0.52, across);

// Sweeping arc trail taper: soft fade at tail (u->0), crisp crescent crest near head (u~0.78), feathered tip (u->1)
float alongFade = smoothstep(0.0, 0.42, u) * (1.0 - smoothstep(0.84, 1.0, u));

// Flowing 3D energy streaks racing along the slash crescent
vec3 sp = vec3(vFlameLocalPos.x * 5.2, vFlameLocalPos.y * 5.2, vFlameLocalPos.z * 5.2)
        + vec3(-t * 4.5, -t * 3.2, t * 4.0);
float n1 = hellfireFbm3(sp);
float n2 = hellfireFbm3(sp * 2.25 + vec3(3.1, -t * 6.5, -2.1));
float energy = n1 * 0.60 + n2 * 0.40;

// Soft feathered energy bands so dark background, pedestal, and armor show through clearly
float wisps = smoothstep(0.26, 0.74, energy + across * 0.24);
float coreEdge = pow(across, 2.2) * smoothstep(0.35, 0.85, u);
float alpha = acrossSoft * alongFade * (wisps * 0.74 + coreEdge * 0.34);

float heat = clamp(coreEdge * 0.72 + (energy - 0.34) * 1.15, 0.0, 1.0);
vec3 deepViolet = vec3(0.30, 0.08, 0.86);
vec3 electricBlue = vec3(0.04, 0.46, 1.00);
vec3 iceCyan = vec3(0.36, 0.92, 1.00);

vec3 col = mix(deepViolet, electricBlue, smoothstep(0.10, 0.54, heat));
col = mix(col, iceCyan, smoothstep(0.54, 0.95, heat));

diffuseColor.rgb = vec3(0.0);
diffuseColor.a = clamp(alpha * 0.66, 0.0, 0.76);
totalEmissiveRadiance = col * alpha * 0.88;`;e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>\n${G}`).replace(`#include <emissivemap_fragment>`,r)}}function pe(e){let t=e.userData._hellfirePhysics;if(t)return t;let n={flameBone:e.getObjectByName(`FlameCrown`)??null,prevWorldPos:new f,hasPrevPos:!1,smoothDragWorld:new f};return e.userData._hellfirePhysics=n,n}function me(e,t,n=0){if(!e)return;let r=pe(e);if(W.set(0,0,0),r.flameBone&&r.flameBone.parent){e.updateMatrixWorld(!0),r.flameBone.parent.getWorldQuaternion(L),B.set(0,0,1).applyQuaternion(L),B.y=0;let t=B.lengthSq()>1e-5?Math.atan2(B.x,B.z):0;if(R.setFromAxisAngle(I,t),r.flameBone.quaternion.copy(L).invert().multiply(R),r.flameBone.updateMatrixWorld(!0),r.flameBone.getWorldPosition(V),r.hasPrevPos&&n>1e-4){H.copy(V).sub(r.prevWorldPos).divideScalar(n);let e=H.length();e>2.8&&H.multiplyScalar(2.8/e),U.set(-H.x*.14,-H.y*.08,-H.z*.14);let t=1-Math.exp(-n*10.5);r.smoothDragWorld.lerp(U,t)}else n<=0&&r.smoothDragWorld.set(0,0,0);r.prevWorldPos.copy(V),r.hasPrevPos=!0,z.copy(R).invert(),W.copy(r.smoothDragWorld).applyQuaternion(z)}e.traverse(e=>{if(!(e instanceof s))return;let n=Array.isArray(e.material)?e.material:[e.material];for(let e of n)if(e instanceof i){let n=e.userData._hellfireUniforms;n&&(n.uHellfireTime.value=t,n.uFlameDrag.value.copy(W))}})}function J(e){let t=`/NgoaLongWeb3D/__dev__/`;return!e.startsWith(`/`)||e.startsWith(t)?e:`${t.replace(/\/$/,``)}${e}`}function Y(e){let t=J(e),n=O.get(t);if(n)return n;let r=new Promise((e,n)=>{j.load(t,e,void 0,e=>{O.delete(t),n(e instanceof Error?e:Error(String(e)))})});return O.set(t,r),r}function he(){if(M)return M;let e=J(`/models/buildings/manifest.json`);return M=fetch(e,{cache:`no-store`}).then(e=>e.ok?e.json():[]).then(e=>ie(e)).catch(()=>[])}function ge(){if(N)return N;let e=J(`/models/environment/manifest.json`);return N=fetch(e,{cache:`no-store`}).then(e=>e.ok?e.json():[]).then(e=>b(e)).catch(()=>[])}function _e(e,t){let n=e;for(let e of[`map`,`normalMap`,`roughnessMap`,`metalnessMap`,`emissiveMap`,`aoMap`,`alphaMap`,`bumpMap`,`displacementMap`,`lightMap`]){let r=n[e];if(r&&typeof r==`object`&&`dispose`in r&&typeof r.dispose==`function`){let e=r;t.has(e)||(t.add(e),e.dispose())}}let r=e.userData?._origNormalMap;r&&!t.has(r)&&(t.add(r),r.dispose())}function ve(e){let t=new Set,n=new Set,r=new Set;e.traverse(e=>{if(!(e instanceof s))return;e.geometry&&!t.has(e.geometry)&&(t.add(e.geometry),e.geometry.dispose());let a=Array.isArray(e.material)?e.material:[e.material];for(let e of a)e instanceof i&&!n.has(e)&&(n.add(e),_e(e,r),e.dispose())})}function ye(e){let t=J(e),n=A.get(t);return n!==void 0&&(clearTimeout(n),A.delete(t)),k.set(t,(k.get(t)??0)+1),Y(t).catch(e=>{throw X(t,!1),e})}function X(e,t=!0){let n=J(e),r=Math.max(0,(k.get(n)??0)-1);if(r>0){k.set(n,r);return}if(k.delete(n),!t)return;let i=A.get(n);i!==void 0&&clearTimeout(i);let a=setTimeout(()=>{if(A.delete(n),(k.get(n)??0)>0)return;let e=O.get(n);e&&(O.delete(n),e.then(e=>{ve(e.scene)}).catch(()=>{}))},0);A.set(n,a)}function be(e){e instanceof u&&(e.userData._origNormalMap=e.normalMap??null,P.has(e.name)&&(e.transparent=!0,e.blending=2,e.depthWrite=!1,e.side=2),F.has(e.name)?K(e):e.name===`Mat_CyanEyeGlow`?fe(e):e.name===`Mat_VfxMagentaCyan`?q(e,!1):e.name===`Mat_VfxCyanCore`&&q(e,!0),e.envMapIntensity=e.metalness>=.35?1.35:.6,e.needsUpdate=!0)}function xe(e){e instanceof u&&(e.userData._origColor=e.color.clone(),e.userData._origEmissive=e.emissive.clone(),e.userData._origEmissiveIntensity=e.emissiveIntensity,e.userData._origNormalMap=e.normalMap??null,/Emissive/i.test(e.name)&&e.emissiveIntensity<.85&&(e.emissive.copy(e.color),e.emissiveIntensity=.85,e.userData._origEmissive=e.emissive.clone(),e.userData._origEmissiveIntensity=e.emissiveIntensity),e.needsUpdate=!0)}function Se(e){let n=t(e),r=new Map,a=e=>{let t=r.get(e);if(t)return t;let n=e.clone();return be(n),r.set(e,n),n};return n.traverse(e=>{e instanceof s&&(Array.isArray(e.material)?e.material=e.material.map(e=>a(e)):e.material instanceof i&&(e.material=a(e.material)))}),n}function Ce(e){let t=e.clone(!0),n=new Map,r=e=>{let t=n.get(e);if(t)return t;let r=e.clone();return xe(r),n.set(e,r),r};return t.traverse(e=>{e instanceof s&&(Array.isArray(e.material)?e.material=e.material.map(e=>r(e)):e.material instanceof i&&(e.material=r(e.material)))}),t}var Z=new a,we=new a(`#5c4114`),Te=new a(`#3f2e12`);function Ee(e,t){Z.set(T(t.season));let n=0,r=0,a=0,o=0,c=e=>{if(!(e instanceof u))return;let n=e.userData._origColor,r=e.userData._origEmissive,i=e.userData._origEmissiveIntensity;n&&e.color.copy(n).multiply(Z),r!==void 0&&i!==void 0&&(t.selected?(e.emissive.copy(r).add(we),e.emissiveIntensity=Math.max(i,.42)):t.highlighted?(e.emissive.copy(r).add(Te),e.emissiveIntensity=Math.max(i,.28)):(e.emissive.copy(r),e.emissiveIntensity=i))};return e.traverse(e=>{if(!(e instanceof s))return;let l=C(e.name,{season:t.season,showCourtyard:t.showCourtyard,showSnow:t.showSnow});e.visible=l,e.castShadow=l&&E(e.name,t.quality),e.receiveShadow=!0;let u=Q(e);if(n+=1,a+=u,l&&(r+=1,o+=u),Array.isArray(e.material))for(let t of e.material)c(t);else e.material instanceof i&&c(e.material)}),{visibleMeshes:r,totalMeshes:n,visibleTriangles:o,totalTriangles:a}}function De(e){let t=new Set;e.traverse(e=>{if(e instanceof s){let n=Array.isArray(e.material)?e.material:[e.material];for(let e of n)e instanceof i&&!t.has(e)&&(t.add(e),e.dispose())}})}function Q(e){let t=e.geometry.getAttribute(`position`);return e.geometry.index?Math.round(e.geometry.index.count/3):t?Math.round(t.count/3):0}function Oe(e){let t=!1;return e.traverse(e=>{!t&&e instanceof s&&g(e.name)!==null&&(t=!0)}),t}function $(e,t){if(!(e instanceof u))return;let n=e.userData._origNormalMap??null,r=t?null:n;(e.flatShading!==t||e.normalMap!==r)&&(e.flatShading=t,e.normalMap=r,e.needsUpdate=!0)}function ke(e,t){let n=_(t).textureSize===0,r=Oe(e),a=0,o=0,c=0,l=0,u=(e,d)=>{let f=r?ee(e.name,t):p(e.name,t);e.visible=f;let h=d&&f;if(e instanceof s){let r=Q(e);if(a+=1,c+=r,h&&(o+=1,l+=r),e.castShadow=m(e.name,t),Array.isArray(e.material))for(let t of e.material)$(t,n);else e.material instanceof i&&$(e.material,n)}for(let t of e.children)u(t,h)};return u(e,!0),{visibleMeshes:o,totalMeshes:a,visibleTriangles:l,totalTriangles:c}}function Ae(e,t,n){if(!e)return;let r=Math.min(.1,Math.max(0,t));e.update(r*n)}function je(t,n){let r=new c;r.background=new a(`#160e2e`);let i=[{pos:[0,6,1],rot:[Math.PI/2,0,0],size:[8,8],color:`#fff3e8`},{pos:[-6,2.5,-2.5],rot:[0,Math.PI/2,0],size:[6,6],color:`#58ecff`},{pos:[6,2.2,1.5],rot:[0,-Math.PI/2,0],size:[6,6],color:`#d874ff`},{pos:[0,1.8,6.5],rot:[0,Math.PI,0],size:[7,5],color:`#bca6ff`},{pos:[0,-5,0],rot:[-Math.PI/2,0,0],size:[10,10],color:`#2b1854`}],o=[],u=[];for(let e of i){let t=new l(e.size[0],e.size[1]),n=new d({color:e.color}),i=new s(t,n);i.position.set(...e.pos),i.rotation.set(...e.rot),r.add(i),o.push(t),u.push(n)}let f=new e(t),p=f.fromScene(r,.04),m=n.environment;n.environment=p.texture;for(let e of o)e.dispose();for(let e of u)e.dispose();return f.dispose(),()=>{n.environment===p.texture&&(n.environment=m),p.dispose()}}function Me(t,n,r){let i=new c;i.background=new a(r.hemiSky);let o=[{pos:[0,7,0],rot:[Math.PI/2,0,0],size:[18,18],color:r.hemiSky},{pos:[5,5.5,5],rot:[Math.PI/3,-Math.PI/4,0],size:[8,8],color:r.sunColor},{pos:[-8,2.5,0],rot:[0,Math.PI/2,0],size:[14,10],color:r.sky},{pos:[8,2.5,0],rot:[0,-Math.PI/2,0],size:[14,10],color:r.sky},{pos:[0,2.5,8],rot:[0,Math.PI,0],size:[14,10],color:r.hemiSky},{pos:[0,-6,0],rot:[-Math.PI/2,0,0],size:[20,20],color:r.hemiGround}],u=[],f=[];for(let e of o){let t=new l(e.size[0],e.size[1]),n=new d({color:e.color}),r=new s(t,n);r.position.set(...e.pos),r.rotation.set(...e.rot),i.add(r),u.push(t),f.push(n)}let p=new e(t),m=p.fromScene(i,.04),h=n.environment,g=n.environmentIntensity;n.environment=m.texture,n.environmentIntensity=.72;for(let e of u)e.dispose();for(let e of f)e.dispose();return p.dispose(),()=>{n.environment===m.texture&&(n.environment=h,n.environmentIntensity=g),m.dispose()}}export{re as C,oe as S,y as _,Ce as a,ce as b,Me as c,ge as d,Y as f,me as g,ue as h,ke as i,je as l,de as m,Ae as n,Se as o,X as p,Ee as r,De as s,ye as t,he as u,te as v,le as w,se as x,ne as y};