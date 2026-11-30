/** Keep point-sprite sizes in step with the renderer after the frame governor changes resolution. */
export function syncPixelRatio(ctx) {
  const pr = ctx.renderer.getPixelRatio();
  ctx.stardust?.setPixelRatio(pr);
  ctx.backdrop?.setPixelRatio(pr);
  ctx.fx?.setPixelRatio(pr);
}
