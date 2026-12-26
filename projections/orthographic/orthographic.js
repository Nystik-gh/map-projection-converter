// The equirectangular output is twice as wide as the square source is tall.
function orthographicOutputSize(size) {
  return ProjectionUtils.clampCanvasSize(size * 2, size);
}

function orthographicToEquirectangular(image, center) {
  const src = ProjectionUtils.getSourceData(image).data;
  const outSize = orthographicOutputSize(image.height);
  const result = orthographicConvertPixels(
    src,
    image.height,
    outSize.width,
    outSize.height,
    center.lon,
    center.lat,
  );
  const canvas = document.createElement("canvas");
  canvas.width = result.width;
  canvas.height = result.height;
  const ctx = canvas.getContext("2d");
  const imgData = ctx.createImageData(result.width, result.height);
  imgData.data.set(result.out);
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

const orthographic = {
  id: "orthographic",
  name: "Orthographic",
  description: "One hemisphere as a disc (1:1 ratio)",

  renderConfig(container, onChange) {
    ProjectionUtils.renderConfig(this, container, onChange);
  },

  showConfig() {
    ProjectionUtils.showSliders(this, "orthographic", [
      { id: "CenterLon", label: "Center longitude", min: -180, max: 180, step: 0.1, value: 0 },
      { id: "CenterLat", label: "Center latitude", min: -90, max: 90, step: 0.1, value: 0 },
    ]);
  },

  renderInputOverlay(ctx, width, height) {
    ProjectionUtils.renderOverlayMask(
      ctx,
      width,
      height,
      function (oCtx, w, h) {
        oCtx.beginPath();
        oCtx.arc(w / 2, h / 2, h / 2, 0, 2 * Math.PI);
        oCtx.fill();
      },
    );
  },

  getConfig() {
    return ProjectionUtils.getSliderConfig("orthographic");
  },

  // The point of the globe at the middle of the disc, in radians.
  center() {
    const read = function (id) {
      const el = document.getElementById(id);
      const degrees = el ? parseFloat(el.value) || 0 : 0;
      return (degrees * Math.PI) / 180;
    };

    return { lon: read("orthographicCenterLon"), lat: read("orthographicCenterLat") };
  },

  prepareImage(image, config) {
    const prepared = ProjectionUtils.prepareImage(image, config, 1);
    const full = prepared.fullResolutionSize;
    const out = orthographicOutputSize(full.height);
    prepared.fullResolutionSize = {
      width: out.width,
      height: out.height,
      clamped: full.clamped || out.clamped,
    };
    return prepared;
  },

  convert(image) {
    return orthographicToEquirectangular(
      ProjectionUtils.downscaleForPreview(image),
      this.center(),
    );
  },

  convertFullRes(image) {
    const center = this.center();
    return ProjectionUtils.convertWithWorker(
      image,
      "projections/orthographic/orthographic-worker.js",
      function (sourceData, img) {
        const outSize = orthographicOutputSize(img.height);
        return {
          data: {
            src: sourceData.data,
            size: img.height,
            outW: outSize.width,
            outH: outSize.height,
            centerLon: center.lon,
            centerLat: center.lat,
          },
          transfer: [sourceData.data.buffer],
        };
      },
    );
  },
};
