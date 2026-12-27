import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from 'maplibre-gl'
import type { LonLat } from '../lib/geo.ts'

const FLOATS_PER_VERTEX = 6

/** Web Mercator in 0..1, except that latitudes past the edge of the map go outside that range. */
function toMercator([lon, lat]: LonLat): [number, number] {
  const phi = (Math.max(-89.99, Math.min(89.99, lat)) * Math.PI) / 180
  return [(lon + 180) / 360, (1 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / Math.PI) / 2]
}

/** Two triangles per segment. The vertex shader widens them to the line width. */
function buildVertices(lines: LonLat[][]): Float32Array {
  const values: number[] = []
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const a = toMercator(line[i - 1])
      const b = toMercator(line[i])
      // position, other end, side of the line, direction to the other end
      const a1 = [...a, ...b, 1, 1]
      const a2 = [...a, ...b, -1, 1]
      const b1 = [...b, ...a, 1, -1]
      const b2 = [...b, ...a, -1, -1]
      values.push(...a1, ...a2, ...b1, ...b1, ...a2, ...b2)
    }
  }
  return new Float32Array(values)
}

const vertexSource = ({ shaderData }: CustomRenderMethodInput) => `#version 300 es
${shaderData.vertexShaderPrelude}
${shaderData.define}
uniform vec2 u_viewport;
uniform float u_half_width;
in vec2 a_pos;
in vec2 a_other;
in float a_side;
in float a_direction;
out float v_offset;
void main() {
  vec4 here = projectTile(a_pos);
  vec4 there = projectTile(a_other);
  vec2 direction = (there.xy / there.w - here.xy / here.w) * u_viewport * a_direction;
  float len = length(direction);
  vec2 normal = len > 0.0 ? vec2(-direction.y, direction.x) / len : vec2(0.0);
  float extent = u_half_width + 1.0;
  v_offset = a_side * extent;
  here.xy += normal * a_side * extent * 2.0 / u_viewport * here.w;
  gl_Position = here;
}`

const fragmentSource = `#version 300 es
precision highp float;
uniform vec3 u_color;
uniform float u_half_width;
in float v_offset;
out vec4 fragColor;
void main() {
  float alpha = clamp(u_half_width + 0.5 - abs(v_offset), 0.0, 1.0);
  fragColor = vec4(u_color * alpha, alpha);
}`

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)!
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(`Polar layer shader: ${gl.getShaderInfoLog(shader)}`)
  }
  return shader
}

function link(gl: WebGL2RenderingContext, input: CustomRenderMethodInput): WebGLProgram {
  const program = gl.createProgram()
  const shaders = [
    compile(gl, gl.VERTEX_SHADER, vertexSource(input)),
    compile(gl, gl.FRAGMENT_SHADER, fragmentSource),
  ]
  for (const shader of shaders) gl.attachShader(program, shader)
  gl.linkProgram(program)
  for (const shader of shaders) gl.deleteShader(shader)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`Polar layer program: ${gl.getProgramInfoLog(program)}`)
  }
  return program
}

const hexToRgb = (hex: string) =>
  [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255) as [
    number,
    number,
    number,
  ]

export interface PolarLayer extends CustomLayerInterface {
  setLines(lines: LonLat[][]): void
}

/**
 * Draws route lines close to the poles on the globe. MapLibre cuts GeoJSON
 * lines off at 85 degrees, where its tiles end, which would bend a polar route
 * around the pole instead of taking it across.
 */
export function createPolarLayer(id: string, color: string, width: number): PolarLayer {
  const programs = new Map<string, WebGLProgram>()
  let map: MapLibreMap | null = null
  let buffer: WebGLBuffer | null = null
  let vertices = new Float32Array()
  let needsUpload = true

  return {
    id,
    type: 'custom',
    renderingMode: '2d',

    setLines(lines) {
      vertices = buildVertices(lines) as Float32Array<ArrayBuffer>
      needsUpload = true
      map?.triggerRepaint()
    },

    onAdd(addedTo, gl) {
      map = addedTo
      buffer = gl.createBuffer()
      needsUpload = true
    },

    onRemove(_map, gl) {
      for (const program of programs.values()) gl.deleteProgram(program)
      programs.clear()
      gl.deleteBuffer(buffer)
      buffer = null
      map = null
    },

    render(gl, input) {
      if (vertices.length === 0 || !(gl instanceof WebGL2RenderingContext)) return

      const { variantName } = input.shaderData
      let program = programs.get(variantName)
      if (!program) {
        program = link(gl, input)
        programs.set(variantName, program)
      }
      gl.useProgram(program)

      const uniform = (name: string) => gl.getUniformLocation(program, name)
      const projection = input.defaultProjectionData
      gl.uniformMatrix4fv(uniform('u_projection_matrix'), false, projection.mainMatrix)
      gl.uniformMatrix4fv(uniform('u_projection_fallback_matrix'), false, projection.fallbackMatrix)
      gl.uniform4fv(uniform('u_projection_tile_mercator_coords'), projection.tileMercatorCoords)
      gl.uniform4fv(uniform('u_projection_clipping_plane'), projection.clippingPlane)
      gl.uniform4fv(uniform('u_projection_tile_origin'), projection.tileOrigin)
      gl.uniform2fv(uniform('u_projection_tile_origin_position'), projection.tileOriginPosition)
      gl.uniform1f(uniform('u_projection_transition'), projection.projectionTransition)

      const pixelRatio = map?.getPixelRatio() ?? 1
      gl.uniform2f(
        uniform('u_viewport'),
        gl.drawingBufferWidth / pixelRatio,
        gl.drawingBufferHeight / pixelRatio,
      )
      gl.uniform1f(uniform('u_half_width'), width / 2)
      gl.uniform3fv(uniform('u_color'), hexToRgb(color))

      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      if (needsUpload) {
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
        needsUpload = false
      }
      const stride = FLOATS_PER_VERTEX * 4
      const attributes: [name: string, size: number, offset: number][] = [
        ['a_pos', 2, 0],
        ['a_other', 2, 8],
        ['a_side', 1, 16],
        ['a_direction', 1, 20],
      ]
      for (const [name, size, offset] of attributes) {
        const location = gl.getAttribLocation(program, name)
        gl.enableVertexAttribArray(location)
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset)
      }
      gl.disable(gl.CULL_FACE)
      gl.drawArrays(gl.TRIANGLES, 0, vertices.length / FLOATS_PER_VERTEX)
    },
  }
}
