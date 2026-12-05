export interface Caps { webgl: boolean; lowEnd: boolean; reducedMotion: boolean; renderer: string }

/** Feature / GPU probe. `?fx=1` forces full effects, `?fx=0` forces simple mode (also for screenshots / tests). */
export function probe(): Caps {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let webgl = false;
  let renderer = '';
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    if (gl) {
      webgl = true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch { webgl = false; }
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const cores = navigator.hardwareConcurrency || 4;
  const mem = nav.deviceMemory || 4;
  const software = /swiftshader|llvmpipe|software|basic render/i.test(renderer);
  let lowEnd = (cores <= 2) || (mem <= 2) || software || !!nav.connection?.saveData;
  const fx = new URLSearchParams(location.search).get('fx');
  if (fx === '1') lowEnd = false;
  if (fx === '0') lowEnd = true;
  return { webgl, lowEnd, reducedMotion: fx === '1' ? false : reducedMotion, renderer };
}
