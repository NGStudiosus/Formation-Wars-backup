export const PARTICLE_VERTEX_SHADER = `#version 300 es
in vec3 a_position;
in vec4 a_color;
in float a_size;

uniform vec2 u_resolution;
uniform float u_dpr;
uniform int u_scene; // 0: orbital, 1: warp, 2: swarm, 3: grid

out vec4 v_color;
out float v_size;

void main() {
  vec2 screenPos;

  if (u_scene == 1) {
    // Warp matrix 3D perspective projection
    float fov = 350.0;
    float z = max(a_position.z, 5.0);
    float scale = fov / z;
    vec2 center = u_resolution * 0.5;
    screenPos = center + (a_position.xy - center) * scale;
    gl_PointSize = max(1.0, a_size * scale * u_dpr * 0.8);
  } else {
    screenPos = a_position.xy;
    gl_PointSize = max(1.0, a_size * u_dpr);
  }

  // Convert from pixel space to clip space [-1, 1]
  vec2 zeroToOne = screenPos / u_resolution;
  vec2 zeroToTwo = zeroToOne * 2.0;
  vec2 clipSpace = zeroToTwo - 1.0;

  gl_Position = vec4(clipSpace * vec2(1.0, -1.0), 0.0, 1.0);
  v_color = a_color;
  v_size = gl_PointSize;
}
`;

export const PARTICLE_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec4 v_color;
in float v_size;

out vec4 fragColor;

void main() {
  // Compute circular point sprite with soft anti-aliased glow falloff
  vec2 coord = gl_PointCoord - vec2(0.5);
  float dist = length(coord);

  if (dist > 0.5) {
    discard;
  }

  // Soft glow core
  float alpha = smoothstep(0.5, 0.05, dist) * v_color.a;
  float core = smoothstep(0.2, 0.0, dist) * 0.6;

  fragColor = vec4(v_color.rgb + core, alpha);
}
`;

export const LINE_VERTEX_SHADER = `#version 300 es
in vec2 a_position;
in vec4 a_color;

uniform vec2 u_resolution;

out vec4 v_color;

void main() {
  vec2 zeroToOne = a_position / u_resolution;
  vec2 zeroToTwo = zeroToOne * 2.0;
  vec2 clipSpace = zeroToTwo - 1.0;

  gl_Position = vec4(clipSpace * vec2(1.0, -1.0), 0.0, 1.0);
  v_color = a_color;
}
`;

export const LINE_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec4 v_color;
out vec4 fragColor;

void main() {
  fragColor = v_color;
}
`;

// Fallback WebGL 1.0 Shaders in case WebGL2 is not supported on legacy hardware
export const PARTICLE_VERTEX_SHADER_V1 = `
attribute vec3 a_position;
attribute vec4 a_color;
attribute float a_size;

uniform vec2 u_resolution;
uniform float u_dpr;
uniform int u_scene;

varying vec4 v_color;

void main() {
  vec2 screenPos;
  if (u_scene == 1) {
    float fov = 350.0;
    float z = max(a_position.z, 5.0);
    float scale = fov / z;
    vec2 center = u_resolution * 0.5;
    screenPos = center + (a_position.xy - center) * scale;
    gl_PointSize = max(1.0, a_size * scale * u_dpr * 0.8);
  } else {
    screenPos = a_position.xy;
    gl_PointSize = max(1.0, a_size * u_dpr);
  }

  vec2 zeroToOne = screenPos / u_resolution;
  vec2 clipSpace = (zeroToOne * 2.0 - 1.0) * vec2(1.0, -1.0);
  gl_Position = vec4(clipSpace, 0.0, 1.0);
  v_color = a_color;
}
`;

export const PARTICLE_FRAGMENT_SHADER_V1 = `
precision highp float;
varying vec4 v_color;

void main() {
  vec2 coord = gl_PointCoord - vec2(0.5);
  float dist = length(coord);
  if (dist > 0.5) {
    discard;
  }
  float alpha = smoothstep(0.5, 0.05, dist) * v_color.a;
  gl_FragColor = vec4(v_color.rgb, alpha);
}
`;
