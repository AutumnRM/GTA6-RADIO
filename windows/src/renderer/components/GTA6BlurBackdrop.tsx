import React, { useEffect, useRef, useState } from 'react'

interface GTA6BlurBackdropProps {
  imageUrl: string | undefined
  backdropSeq: number
  visible: boolean
  blurStrength: number
  chromaticAberration: number
  darkness: number
  onFrameReady?: (seq: number) => void
}

const VERTEX_SHADER = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`

// Pass 1 & 2: Smooth 13-tap separable Gaussian bokeh blur (169 effective taps — completely melts dense text!)
const BLUR_PASS_FRAG = `
  precision highp float;
  uniform sampler2D u_tex;
  uniform vec2 u_dir;
  uniform float u_flipY;
  uniform float u_bokehBoost;
  varying vec2 v_uv;

  vec2 sampleUv(vec2 uv) {
    vec2 p = vec2(uv.x, u_flipY > 0.5 ? (1.0 - uv.y) : uv.y);
    return clamp(p, vec2(0.002), vec2(0.998));
  }

  void main() {
    // 13-tap smooth wide Gaussian weights
    vec3 sum = vec3(0.0);
    float wSum = 0.0;

    for (int i = -6; i <= 6; i++) {
      float fi = float(i);
      float w = exp(-(fi * fi) / 14.0);
      vec3 c = texture2D(u_tex, sampleUv(v_uv + u_dir * fi)).rgb;
      // Creamy soft highlight bokeh lift on pass 2
      if (u_bokehBoost > 0.01) {
        float luma = dot(c, vec3(0.299, 0.587, 0.114));
        w *= (1.0 + u_bokehBoost * 0.35 * pow(luma, 2.4));
      }
      sum += c * w;
      wSum += w;
    }
    gl_FragColor = vec4(sum / wSum, 1.0);
  }
`

// Pass 3: Macro-Edge-Only Chromatic Dispersion + Soft Bokeh Finish
// Small text lines cancel out completely in the blurred FBO; ONLY large window borders & major silhouettes disperse!
const FINAL_COMPOSITE_FRAG = `
  precision highp float;
  uniform sampler2D u_tex;
  uniform vec2 u_resolution;
  uniform float u_ca;
  uniform float u_darkness;
  varying vec2 v_uv;

  vec2 clampUv(vec2 uv) {
    return clamp(uv, vec2(0.003), vec2(0.997));
  }

  void main() {
    vec2 aspect = vec2(u_resolution.y / max(1.0, u_resolution.x), 1.0);
    // Slight inward crop avoids edge clamping artifacts
    vec2 uv = (v_uv - 0.5) * 0.955 + 0.5;
    vec2 fromCenter = uv - 0.5;
    float r = length(fromCenter);

    vec3 base = texture2D(u_tex, clampUv(uv)).rgb;
    vec3 color = base;

    if (u_ca > 0.01) {
      // Wide macro-stride gradient on the ALREADY blurred FBO:
      // ignores fine text lines, isolates large window frames / major light-dark boundaries!
      vec2 macroStep = vec2(0.034) * aspect;
      vec3 cL = texture2D(u_tex, clampUv(uv - vec2(macroStep.x, 0.0))).rgb;
      vec3 cR = texture2D(u_tex, clampUv(uv + vec2(macroStep.x, 0.0))).rgb;
      vec3 cT = texture2D(u_tex, clampUv(uv - vec2(0.0, macroStep.y))).rgb;
      vec3 cB = texture2D(u_tex, clampUv(uv + vec2(0.0, macroStep.y))).rgb;

      float gx = dot(cR - cL, vec3(0.299, 0.587, 0.114));
      float gy = dot(cB - cT, vec3(0.299, 0.587, 0.114));
      float macroGrad = length(vec2(gx, gy));

      // Threshold out low-contrast / fine-text chatter; trigger cleanly on large borders
      float macroMask = smoothstep(0.10, 0.32, macroGrad);
      float edgeZone = smoothstep(0.22, 0.72, r);
      float caMask = clamp(macroMask * (0.45 + 0.55 * edgeZone) + edgeZone * macroMask * 0.35, 0.0, 1.0);

      vec2 radialDir = normalize(fromCenter + vec2(0.0001, 0.0));
      vec2 edgeDir = normalize(vec2(gx, gy) + radialDir * 0.35);
      vec2 shift = mix(radialDir, edgeDir, 0.55) * (u_ca * 0.0125 * (0.4 + 1.15 * r)) * aspect;

      vec3 dispersed = vec3(
        texture2D(u_tex, clampUv(uv + shift)).r,
        base.g,
        texture2D(u_tex, clampUv(uv - shift)).b
      );
      color = mix(base, dispersed, caMask);
    }

    // Gentle saturation + smooth vignette + user darkness
    float gray = dot(color, vec3(0.299, 0.587, 0.114));
    color = mix(vec3(gray), color, 1.06);
    float vignette = 1.0 - smoothstep(0.36, 0.96, r) * 0.25;
    color *= vignette * (1.0 - u_darkness * 0.56);

    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }
`

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, src)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function createProgram(gl: WebGLRenderingContext, vsSrc: string, fsSrc: string): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc)
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc)
  if (!vs || !fs) return null
  const prog = gl.createProgram()
  if (!prog) return null
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog)
    return null
  }
  return prog
}

function createRenderTarget(gl: WebGLRenderingContext, width: number, height: number) {
  const tex = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)

  const fbo = gl.createFramebuffer()!
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  return { fbo, tex, width, height }
}

export const GTA6BlurBackdrop: React.FC<GTA6BlurBackdropProps> = ({
  imageUrl,
  backdropSeq,
  visible,
  blurStrength,
  chromaticAberration,
  darkness,
  onFrameReady
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const glStateRef = useRef<{
    gl: WebGLRenderingContext
    blurProg: WebGLProgram
    finalProg: WebGLProgram
    srcTex: WebGLTexture
    rtA: { fbo: WebGLFramebuffer; tex: WebGLTexture; width: number; height: number }
    rtB: { fbo: WebGLFramebuffer; tex: WebGLTexture; width: number; height: number }
    hasImage: boolean
  } | null>(null)
  const lastDrawnUrlRef = useRef<string | undefined>(undefined)
  const onFrameReadyRef = useRef(onFrameReady)
  onFrameReadyRef.current = onFrameReady
  const [hasImage, setHasImage] = useState(false)
  const [fallbackCss, setFallbackCss] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true
    })
    if (!gl) {
      setFallbackCss(true)
      return
    }

    const blurProg = createProgram(gl, VERTEX_SHADER, BLUR_PASS_FRAG)
    const finalProg = createProgram(gl, VERTEX_SHADER, FINAL_COMPOSITE_FRAG)
    if (!blurProg || !finalProg) {
      setFallbackCss(true)
      return
    }

    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    )

    const srcTex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, srcTex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)

    const rtW = 480
    const rtH = 270
    const rtA = createRenderTarget(gl, rtW, rtH)
    const rtB = createRenderTarget(gl, rtW, rtH)

    glStateRef.current = { gl, blurProg, finalProg, srcTex, rtA, rtB, hasImage: false }

    return () => {
      gl.deleteTexture(srcTex)
      gl.deleteTexture(rtA.tex)
      gl.deleteTexture(rtB.tex)
      gl.deleteFramebuffer(rtA.fbo)
      gl.deleteFramebuffer(rtB.fbo)
      gl.deleteProgram(blurProg)
      gl.deleteProgram(finalProg)
      glStateRef.current = null
    }
  }, [])

  const drawFrame = () => {
    const state = glStateRef.current
    const canvas = canvasRef.current
    if (!state || !canvas || !state.hasImage) return
    const { gl, blurProg, finalProg, srcTex, rtA, rtB } = state

    const outW = Math.max(640, Math.round(window.innerWidth * 0.6))
    const outH = Math.max(360, Math.round(window.innerHeight * 0.6))
    if (canvas.width !== outW || canvas.height !== outH) {
      canvas.width = outW
      canvas.height = outH
    }

    const stepX = (0.0014 + blurStrength * 0.0042)
    const stepY = stepX * (outW / Math.max(1, outH))

    const bindQuad = (prog: WebGLProgram) => {
      const loc = gl.getAttribLocation(prog, 'a_pos')
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    }

    // Pass 1: Horizontal smooth Gaussian blur (srcTex -> rtA)
    gl.bindFramebuffer(gl.FRAMEBUFFER, rtA.fbo)
    gl.viewport(0, 0, rtA.width, rtA.height)
    gl.useProgram(blurProg)
    bindQuad(blurProg)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, srcTex)
    gl.uniform1i(gl.getUniformLocation(blurProg, 'u_tex'), 0)
    gl.uniform2f(gl.getUniformLocation(blurProg, 'u_dir'), stepX, 0)
    gl.uniform1f(gl.getUniformLocation(blurProg, 'u_flipY'), 1.0)
    gl.uniform1f(gl.getUniformLocation(blurProg, 'u_bokehBoost'), 0.0)
    gl.drawArrays(gl.TRIANGLES, 0, 6)

    // Pass 2: Vertical smooth Gaussian blur + subtle bokeh highlight lift (rtA -> rtB)
    gl.bindFramebuffer(gl.FRAMEBUFFER, rtB.fbo)
    gl.viewport(0, 0, rtB.width, rtB.height)
    gl.bindTexture(gl.TEXTURE_2D, rtA.tex)
    gl.uniform2f(gl.getUniformLocation(blurProg, 'u_dir'), 0, stepY)
    gl.uniform1f(gl.getUniformLocation(blurProg, 'u_flipY'), 0.0)
    gl.uniform1f(gl.getUniformLocation(blurProg, 'u_bokehBoost'), 1.0)
    gl.drawArrays(gl.TRIANGLES, 0, 6)

    // Pass 2b: Extra half-step softening pass when blurStrength > 0.45 so dense text is velvety smooth
    if (blurStrength > 0.45) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, rtA.fbo)
      gl.bindTexture(gl.TEXTURE_2D, rtB.tex)
      gl.uniform2f(gl.getUniformLocation(blurProg, 'u_dir'), stepX * 0.65, 0)
      gl.uniform1f(gl.getUniformLocation(blurProg, 'u_bokehBoost'), 0.0)
      gl.drawArrays(gl.TRIANGLES, 0, 6)

      gl.bindFramebuffer(gl.FRAMEBUFFER, rtB.fbo)
      gl.bindTexture(gl.TEXTURE_2D, rtA.tex)
      gl.uniform2f(gl.getUniformLocation(blurProg, 'u_dir'), 0, stepY * 0.65)
      gl.uniform1f(gl.getUniformLocation(blurProg, 'u_bokehBoost'), 0.6)
      gl.drawArrays(gl.TRIANGLES, 0, 6)
    }

    // Pass 3: Macro-Edge-Only Chromatic Aberration + Vignette -> Screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, outW, outH)
    gl.useProgram(finalProg)
    bindQuad(finalProg)
    gl.bindTexture(gl.TEXTURE_2D, rtB.tex)
    gl.uniform1i(gl.getUniformLocation(finalProg, 'u_tex'), 0)
    gl.uniform2f(gl.getUniformLocation(finalProg, 'u_resolution'), outW, outH)
    gl.uniform1f(gl.getUniformLocation(finalProg, 'u_ca'), chromaticAberration)
    gl.uniform1f(gl.getUniformLocation(finalProg, 'u_darkness'), darkness)
    gl.drawArrays(gl.TRIANGLES, 0, 6)
  }

  useEffect(() => {
    if (backdropSeq <= 0) return
    if (!imageUrl) {
      lastDrawnUrlRef.current = undefined
      if (glStateRef.current) glStateRef.current.hasImage = false
      setHasImage(false)
      onFrameReadyRef.current?.(backdropSeq)
      return
    }

    if (fallbackCss) {
      let cancelled = false
      const img = new Image()
      img.onload = () => {
        if (cancelled) return
        setHasImage(true)
        onFrameReadyRef.current?.(backdropSeq)
      }
      img.onerror = () => {
        if (cancelled) return
        onFrameReadyRef.current?.(backdropSeq)
      }
      img.src = imageUrl
      return () => {
        cancelled = true
      }
    }

    const state = glStateRef.current
    if (state && state.hasImage && lastDrawnUrlRef.current === imageUrl) {
      drawFrame()
      state.gl.flush()
      onFrameReadyRef.current?.(backdropSeq)
      return
    }

    let cancelled = false
    const img = new Image()
    img.onload = () => {
      if (cancelled) return
      const cur = glStateRef.current
      if (!cur) {
        onFrameReadyRef.current?.(backdropSeq)
        return
      }
      cur.gl.bindTexture(cur.gl.TEXTURE_2D, cur.srcTex)
      cur.gl.texImage2D(
        cur.gl.TEXTURE_2D,
        0,
        cur.gl.RGBA,
        cur.gl.RGBA,
        cur.gl.UNSIGNED_BYTE,
        img
      )
      cur.hasImage = true
      lastDrawnUrlRef.current = imageUrl
      drawFrame()
      cur.gl.flush()
      setHasImage(true)
      onFrameReadyRef.current?.(backdropSeq)
    }
    img.onerror = () => {
      if (cancelled) return
      onFrameReadyRef.current?.(backdropSeq)
    }
    img.src = imageUrl
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageUrl, backdropSeq, fallbackCss])

  useEffect(() => {
    if (!fallbackCss) {
      drawFrame()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blurStrength, chromaticAberration, darkness, fallbackCss])

  const stateClass = visible ? 'visible-state' : 'hidden-state'

  if (fallbackCss) {
    const blurPx = Math.round(8 + blurStrength * 26)
    return (
      <div className={`vi-backdrop ${stateClass}`} style={{ overflow: 'hidden' }}>
        {imageUrl && hasImage ? (
          <img
            src={imageUrl}
            alt=""
            draggable={false}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: 'scale(1.06)',
              filter: `blur(${blurPx}px) brightness(${(1 - darkness * 0.55).toFixed(2)})`
            }}
          />
        ) : (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `radial-gradient(ellipse at top center, rgba(22,24,36,${(0.32 + darkness * 0.5).toFixed(2)}), rgba(8,9,14,${(0.46 + darkness * 0.42).toFixed(2)}))`
            }}
          />
        )}
      </div>
    )
  }

  return (
    <div
      className={`vi-backdrop ${stateClass}`}
      style={{
        overflow: 'hidden'
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          opacity: hasImage ? 1 : 0
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: hasImage
            ? `linear-gradient(to bottom, rgba(12,14,22,${(0.14 + darkness * 0.34).toFixed(2)}), rgba(10,10,14,${(0.04 + darkness * 0.18).toFixed(2)}) 45%, rgba(8,9,14,${(0.18 + darkness * 0.3).toFixed(2)}))`
            : `radial-gradient(ellipse at top center, rgba(22,24,36,${(0.32 + darkness * 0.5).toFixed(2)}), rgba(8,9,14,${(0.46 + darkness * 0.42).toFixed(2)}))`
        }}
      />
    </div>
  )
}
