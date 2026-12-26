const ORTHO_HALF_PI = Math.PI / 2;
const ORTHO_TWO_PI = Math.PI * 2;

function orthographicConvertPixels(src, size, outW, outH, centerLon, centerLat) {
  const sizeMax = size - 1;
  const sinLat0 = Math.sin(centerLat);
  const cosLat0 = Math.cos(centerLat);
  const out = new Uint8ClampedArray(outW * outH * 4);

  for (let y = 0; y < outH; y++) {
    const phi = ORTHO_HALF_PI - (y / outH) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const outRowBase = y * outW * 4;

    for (let x = 0; x < outW; x++) {
      const dLambda = (x / outW) * ORTHO_TWO_PI - Math.PI - centerLon;
      const cosDLambda = Math.cos(dLambda);

      if (sinLat0 * sinPhi + cosLat0 * cosPhi * cosDLambda < 0) {
        continue;
      }

      const nx = cosPhi * Math.sin(dLambda);
      const ny = cosLat0 * sinPhi - sinLat0 * cosPhi * cosDLambda;

      const px = (nx + 1) * 0.5 * sizeMax;
      const py = (1 - ny) * 0.5 * sizeMax;

      const x0 = px | 0;
      const y0 = py | 0;
      let x1 = x0 + 1;

      if (x1 > sizeMax) {
        x1 = sizeMax;
      }

      let y1 = y0 + 1;

      if (y1 > sizeMax) {
        y1 = sizeMax;
      }

      const dx = px - x0;
      const dy = py - y0;
      const w00 = (1 - dx) * (1 - dy);
      const w10 = dx * (1 - dy);
      const w01 = (1 - dx) * dy;
      const w11 = dx * dy;

      const i00 = (y0 * size + x0) * 4;
      const i10 = (y0 * size + x1) * 4;
      const i01 = (y1 * size + x0) * 4;
      const i11 = (y1 * size + x1) * 4;

      const oi = outRowBase + x * 4;

      for (let c = 0; c < 4; c++) {
        out[oi + c] =
          src[i00 + c] * w00 + src[i10 + c] * w10 + src[i01 + c] * w01 + src[i11 + c] * w11;
      }
    }
  }

  return { out: out, width: outW, height: outH };
}
