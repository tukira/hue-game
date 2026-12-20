import {Color, ShaderMaterial, UniformsLib, UniformsUtils, type ColorRepresentation} from 'three'

export interface ContourStyle {
  minorStep: number
  majorStep: number
  lineColor: ColorRepresentation
  opacity: number
}

export const palette = ['#103b70','#23bdc5','#f2d794','#b5d981','#699e59','#215b45','#916444','#b6b0a1','#e6e5de']

export function terrainMaterial(waterLevel: number) {
  return new ShaderMaterial({
    lights: true,
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.lights),
      ramp: {value: palette.map(hex => new Color(hex))},
      waterLevel: {value: waterLevel},
      minorStep: {value: 10}, majorStep: {value: 50},
      lineColor: {value: new Color('#182e25')}, lineOpacity: {value: 0.62}
    },
    vertexShader: `
      varying float elevation;
      varying vec3 surfaceNormal;
      void main(){
        elevation = position.y;
        surfaceNormal = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying float elevation;
      varying vec3 surfaceNormal;
      uniform vec3 ambientLightColor, ramp[9], lineColor;
      uniform float waterLevel, minorStep, majorStep, lineOpacity;
      #if NUM_DIR_LIGHTS > 0
        struct DirectionalLight {vec3 direction; vec3 color;};
        uniform DirectionalLight directionalLights[NUM_DIR_LIGHTS];
      #endif
      vec3 tint(float h){
        if(h <= 0.) return mix(ramp[0],ramp[1],smoothstep(-22.,0.,h));
        vec3 c = mix(ramp[2],ramp[3],smoothstep(0.,9.,h));
        c = mix(c,ramp[4],smoothstep(9.,25.,h));
        c = mix(c,ramp[5],smoothstep(25.,57.,h));
        c = mix(c,ramp[6],smoothstep(57.,128.,h));
        c = mix(c,ramp[7],smoothstep(128.,185.,h));
        return mix(c,ramp[8],smoothstep(185.,218.,h));
      }
      float isoline(float stepSize, float width, float slope){
        float dist = abs(fract(elevation / stepSize + .5) - .5) * stepSize;
        float px = dist / max(slope, .00001);
        // Fade unresolved contours and suppress level plateaus.
        return (1. - smoothstep(width-.45,width+.45,px)) *
               smoothstep(.0001,.004,slope) * (1.-smoothstep(.20,.65,slope/stepSize));
      }
      void main(){
        vec3 light = ambientLightColor;
        vec3 N = normalize(surfaceNormal);
        #if NUM_DIR_LIGHTS > 0
          for(int i=0;i<NUM_DIR_LIGHTS;i++){
            light += directionalLights[i].color * max(dot(N,directionalLights[i].direction),0.);
          }
        #endif
        float slope = fwidth(elevation);
        float lines = max(.58 * isoline(minorStep,.48,slope),isoline(majorStep,1.,slope));
        vec3 base = tint(elevation-waterLevel) * light;
        gl_FragColor = vec4(mix(base,lineColor,lines*lineOpacity),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
}
