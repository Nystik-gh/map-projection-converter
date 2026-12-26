importScripts("orthographic-core.js");

self.onmessage = function (e) {
  const d = e.data;
  const result = orthographicConvertPixels(d.src, d.size, d.outW, d.outH, d.centerLon, d.centerLat);
  self.postMessage(result, [result.out.buffer]);
};
