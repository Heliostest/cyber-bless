import * as THREE from 'three'
import { applySubjectFinish, finishMeshes, rgb } from '@wbr/scene-runtime/subject-finish'

// Reuse the authored centre lines. Taper the ends of the paint on the curved face.
function brush(mesh: THREE.Mesh, ink: boolean) {
  const geo = mesh.geometry as THREE.TubeGeometry
  const { path, tubularSegments, radialSegments, radius } = geo.parameters
  const p = geo.attributes.position
  const point = new THREE.Vector3()
  const profile = ink ? .88 : .86
  for (let n = 0; n <= tubularSegments; n++) {
    const t = n / tubularSegments
    const center = path.getPointAt(t)
    const weight = profile * (.09 + 1.14 * Math.pow(Math.sin(t * Math.PI), .66) * (.77 + .42 * (1 - t)))
    for (let j = 0; j <= radialSegments; j++) {
      const k = n * (radialSegments + 1) + j
      point.fromBufferAttribute(p, k).sub(center)
      const x = center.x + point.x * weight
      const y = center.y + point.y * weight
      const u = THREE.MathUtils.clamp((y - .82) / .9, -1, 1)
      const r = .72 * Math.sqrt(1 - u*u) * (1 - u*.12)
      const surface = .82 * Math.sqrt(Math.max(0, r*r - x*x))
      const z = surface + (ink ? .019 : .015) + point.z * .16 * weight + .002 * radius
      p.setXYZ(k, x, y, z)
    }
  }
  p.needsUpdate = true
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  mesh.castShadow = false
}

export function finishDaruma(doll: THREE.Group, shell: THREE.Mesh, face: THREE.Mesh, ink: THREE.Material, gold: THREE.Material) {
  applySubjectFinish(shell, 'daruma-shell', `
        float t=keyLight*.79+.21*smoothstep(0.,1.6,P.y);
        t=mix(t,.22+.29*smoothstep(.36,.38,t)+.33*smoothstep(.72,.74,t),.55);
        vec3 paint=ramp(${rgb(0x9a162c)},${rgb(0xf14236)},${rgb(0xff8d59)},t);
        float bloom=pow(gloss,60.);
        float fibre=wash(P.xy*vec2(90.,180.))-.5;
        paint+=vec3(1.,.78,.61)*(.20*pow(rim,3.)+0.23*bloom);
        paint+=.024*(wash(P.xy*vec2(11.,28.))-.5)+fibre*0.016;
        float stripe=P.y-.149-.022*cos(14.*P.x);
          float line=ribbon(stripe,.008)+.71*ribbon(stripe+.046,.004);
          float flower=blossom(vec2(abs(P.x)-.17,P.y-.351)*11.);
          paint=mix(paint,vec3(1.,.79,.38),clamp(line+flower,0.,1.));
        col=paint*(.90+.1*L)*(.62+.38*smoothstep(0.,.24,P.y));`)
  applySubjectFinish(face, 'daruma-face', `
        vec2 cheek=vec2(abs(P.x)-.318,P.y-.847);
        float blush=oval(cheek,vec2(.112,.069),.91);
        col=mix(${rgb(0xffeac7)},vec3(1.,.979,.87),.87*keyLight);
        col=mix(col,vec3(.992,.41,.33),blush*0.408);
        col+=.036*(wash(P.xy*170.)-.5);
        col*=.87+.13*smoothstep(.0,.28,N.z);`)
  finishMeshes(doll, part => {
    if (part.name.startsWith('daruma-pupil')) {
      applySubjectFinish(part, 'daruma-eye', `
        vec2 q=P.xy/vec2(.105,.119);
        float spec=oval(q-vec2(-.33,.48),vec2(.19,.105),.58);
        col=${rgb(0x352133)}+.025*wash(P.xy*72.);
        col+=vec3(.84,.76,.66)*spec*.77;
        col+=.14*oval(q-vec2(-.26,.44),vec2(.46,.25),.63);`)
    } else if (part.geometry.type === 'TubeGeometry') {
      brush(part, part.material === ink)
      if (part.material === ink) {
        applySubjectFinish(part, 'daruma-ink', `
          col=${rgb(0x372036)}+vec3(.045,.024,.015)*wash(U*vec2(8.,51.));
        `)
      }
    }
    if (part.material === gold) {
      applySubjectFinish(part, 'daruma-gilt', `
        col=mix(vec3(.84,.433,.127),vec3(1.,.866,.422),keyLight+.08);
        col+=.22*ribbon(sin(P.x*13.+P.y*8.),.19);`)
    }
  })
}
