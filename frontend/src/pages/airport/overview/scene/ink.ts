/**
 * 화면 픽셀 단위 두께를 가진 선 — 선분마다 사각형 두 삼각형을 만들어 셰이더에서 화면 방향으로 벌린다.
 * WebGL 기본 선은 두께가 1px 로 고정이라 시안에서 직접 만든 방식.
 */
import * as THREE from 'three'

export type InkMesh = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>

/** 모든 잉크 선이 공유하는 화면 크기(CSS px) — 리사이즈 때 갱신 */
export function createInk(scene: THREE.Scene) {
  const viewport = new THREE.Vector2(1, 1)

  /** points: [x,y,z, u,v,w] 선분 목록 */
  function ink(points: number[], color: THREE.ColorRepresentation, width: number, opacity: number, add = true): InkMesh {
    const pos: number[] = []
    const end: number[] = []
    const corners: number[] = []
    const indices: number[] = []
    for (let i = 0; i < points.length; i += 6) {
      const [x, y, z, u, v, w] = points.slice(i, i + 6)
      if (x === u && z === w) continue
      const j = pos.length / 3
      for (let n = 0; n < 4; n++) {
        pos.push(x, y, z)
        end.push(u, v, w)
        corners.push(n >> 1, n % 2 ? 1 : -1)
      }
      indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2)
    }
    const geom = new THREE.BufferGeometry()
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geom.setAttribute('endpoint', new THREE.Float32BufferAttribute(end, 3))
    geom.setAttribute('corner', new THREE.Float32BufferAttribute(corners, 2))
    geom.setIndex(indices)
    const material = new THREE.ShaderMaterial({
      uniforms: {
        viewportCss: { value: viewport },
        weight: { value: width },
        tone: { value: new THREE.Color(color) },
        alphaInk: { value: opacity },
      },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthTest: true,
      vertexShader: `
 attribute vec3 endpoint;
 attribute vec2 corner;
 uniform vec2 viewportCss;
 uniform float weight;
 void main(){
 vec4 a=projectionMatrix*modelViewMatrix*vec4(position,1.);
 vec4 b=projectionMatrix*modelViewMatrix*vec4(endpoint,1.);
 if(a.w<1. && b.w<1.){gl_Position=vec4(2.,2.,2.,1.);return;}
 if(a.w<1.) a=mix(a,b,(1.-a.w)/(b.w-a.w));
 if(b.w<1.) b=mix(b,a,(1.-b.w)/(a.w-b.w));
 vec2 dir=(b.xy/b.w-a.xy/a.w)*viewportCss;
 dir/=max(length(dir),0.0001);
 vec4 p=mix(a,b,corner.x);
 p.xy+=(vec2(-dir.y,dir.x)*corner.y+dir*(corner.x*2.-1.)*.45)*weight*p.w/viewportCss;
 p.z-=0.000002*p.w;
 gl_Position=p;
 }`,
      fragmentShader: `
 uniform vec3 tone;
 uniform float alphaInk;
 void main(){
 gl_FragColor=vec4(tone,alphaInk);
 #include <colorspace_fragment>
 }`,
    })
    const obj = new THREE.Mesh(geom, material)
    obj.frustumCulled = false
    obj.renderOrder = 1
    obj.raycast = () => {}
    if (add) scene.add(obj)
    return obj
  }

  return { ink, viewport }
}

/** 평면 링/선(미터) → 높이 y 의 선분 목록. closed 면 마지막 점을 처음과 잇는다. */
export function strokes(paths: number[][], y: number, closed = false): number[] {
  const a: number[] = []
  for (const r of paths)
    for (let j = 0; j < r.length - (closed ? 0 : 2); j += 2) {
      const i = (j + 2) % r.length
      a.push(r[j], y, -r[j + 1], r[i], y, -r[i + 1])
    }
  return a
}

/** 선 두께 0 이면 숨기고, 두께와 색을 바꾼다 */
export function configureStroke(mesh: InkMesh, [w, c]: [number, string]) {
  mesh.visible = w > 0
  mesh.material.uniforms.weight.value = w
  mesh.material.uniforms.tone.value.set(c)
}
