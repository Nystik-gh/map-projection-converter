const PROJ_PREVIEW_MAX_HEIGHT = 1000
// Smallest per-side canvas limit among current browsers (Firefox).
const MAX_CANVAS_SIDE = 32767

const ProjectionUtils = {
  isCanvasSizeSupported(width, height) {
    const c = document.createElement('canvas')
    c.width = width
    c.height = height
    const ctx = c.getContext('2d')
    let supported = false

    if (ctx) {
      ctx.fillStyle = '#000'
      ctx.fillRect(width - 1, height - 1, 1, 1)

      try {
        supported = ctx.getImageData(width - 1, height - 1, 1, 1).data[3] === 255
      } catch (e) {
        supported = false
      }
    }

    c.width = 0
    c.height = 0
    return supported
  },

  getMaxCanvasArea() {
    if (!this._maxCanvasArea) {
      const side =
        [16384, 11585, 8192, 5793, 4096].find((s) => this.isCanvasSizeSupported(s, s)) ||
        4096
      this._maxCanvasArea = side * side
    }

    return this._maxCanvasArea
  },

  clampCanvasSize(width, height) {
    const area = this.getMaxCanvasArea()
    const factor = Math.min(
      1,
      Math.sqrt(area / (width * height)),
      Math.sqrt(area / (width * (width / 2 + 1))),
      MAX_CANVAS_SIDE / width,
      MAX_CANVAS_SIDE / height
    )

    return {
      width: Math.floor(width * factor),
      height: Math.floor(height * factor),
      clamped: factor < 1,
    }
  },

  clampImageSize(image) {
    const size = this.clampCanvasSize(image.width, image.height)

    if (!size.clamped) {
      return image
    }

    const c = document.createElement('canvas')
    c.width = size.width
    c.height = size.height
    c.getContext('2d').drawImage(image, 0, 0, size.width, size.height)
    return c
  },

  getSourceData(image) {
    const c = document.createElement('canvas')
    c.width = image.width
    c.height = image.height
    const ctx = c.getContext('2d')
    ctx.drawImage(image, 0, 0)
    return ctx.getImageData(0, 0, image.width, image.height)
  },

  downscaleForPreview(image) {
    if (image.height <= PROJ_PREVIEW_MAX_HEIGHT) return image
    const ratio = PROJ_PREVIEW_MAX_HEIGHT / image.height
    const w = Math.round(image.width * ratio)
    const h = PROJ_PREVIEW_MAX_HEIGHT
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')
    ctx.drawImage(image, 0, 0, w, h)
    return c
  },

  getPreparedSize(imageHeight, config, aspectRatio = 2) {
    const height = imageHeight / (config.scale || 1)
    return this.clampCanvasSize(height * aspectRatio, height)
  },

  prepareImage(image, config, aspectRatio = 2) {
    const scale = config.scale || 1
    const scaleX = config.scaleX || 1
    const scaleY = config.scaleY || 1
    const originalHeight = config.originalHeight || image.height
    const size = this.getPreparedSize(image.height, config, aspectRatio)
    const canvasWidth = size.width
    const canvasHeight = size.height

    const prepared = document.createElement('canvas')
    prepared.width = canvasWidth
    prepared.height = canvasHeight
    prepared.fullResolutionSize = this.getPreparedSize(
      originalHeight,
      config,
      aspectRatio
    )
    const ctx = prepared.getContext('2d')

    const scaledWidth =
      image.width * (canvasHeight / image.height) * scale * scaleX
    const scaledHeight = canvasHeight * scale * scaleY
    const offsetScale = (canvasHeight * scale) / originalHeight
    const offsetX =
      (canvasWidth - scaledWidth) / 2 + (config.offsetX || 0) * offsetScale
    const offsetY =
      (canvasHeight - scaledHeight) / 2 + (config.offsetY || 0) * offsetScale

    ctx.drawImage(image, offsetX, offsetY, scaledWidth, scaledHeight)
    return prepared
  },

  renderConfig(projection, container, onChange) {
    container.innerHTML = ''
    projection._onChange = onChange
    projection._onInput = null
  },

  showSliders(projection, prefix, extraRows = []) {
    if (document.getElementById(prefix + 'Scale')) return
    const container = document.getElementById('projectionConfig')
    container.innerHTML =
      `
      <div class="slider-row">
        <label>Scale</label>
        <input type="range" id="${prefix}Scale" min="0.5" max="1.5" step="0.001" value="1">
        <input type="number" id="${prefix}ScaleInput" min="0.5" max="1.5" step="0.001" value="1">
      </div>
      <div class="slider-row">
        <label>Scale X</label>
        <input type="range" id="${prefix}ScaleX" min="0.5" max="1.5" step="0.001" value="1">
        <input type="number" id="${prefix}ScaleXInput" min="0.5" max="1.5" step="0.001" value="1">
      </div>
      <div class="slider-row">
        <label>Scale Y</label>
        <input type="range" id="${prefix}ScaleY" min="0.5" max="1.5" step="0.001" value="1">
        <input type="number" id="${prefix}ScaleYInput" min="0.5" max="1.5" step="0.001" value="1">
      </div>
      <div class="slider-row">
        <label>Offset X</label>
        <input type="range" id="${prefix}OffsetX" min="-100" max="100" step="0.001" value="0">
        <input type="number" id="${prefix}OffsetXInput" min="-100" max="100" step="0.001" value="0">
      </div>
      <div class="slider-row">
        <label>Offset Y</label>
        <input type="range" id="${prefix}OffsetY" min="-100" max="100" step="0.001" value="0">
        <input type="number" id="${prefix}OffsetYInput" min="-100" max="100" step="0.001" value="0">
      </div>
    ` +
      extraRows
        .map(
          (row) => `
      <div class="slider-row">
        <label>${row.label}</label>
        <input type="range" id="${prefix}${row.id}" min="${row.min}" max="${row.max}" step="${row.step}" value="${row.value}">
        <input type="number" id="${prefix}${row.id}Input" min="${row.min}" max="${row.max}" step="${row.step}" value="${row.value}">
      </div>
    `
        )
        .join('')

    const setupControl = function (sliderId, inputId) {
      const slider = document.getElementById(sliderId)
      const input = document.getElementById(inputId)
      slider.addEventListener('input', function () {
        input.value = slider.value
        if (projection._onInput) projection._onInput()
      })
      slider.addEventListener('change', function () {
        if (projection._onChange) projection._onChange()
      })
      input.addEventListener('input', function () {
        slider.value = input.value
        if (projection._onInput) projection._onInput()
      })
      input.addEventListener('change', function () {
        if (projection._onChange) projection._onChange()
      })
    }

    setupControl(prefix + 'Scale', prefix + 'ScaleInput')
    setupControl(prefix + 'ScaleX', prefix + 'ScaleXInput')
    setupControl(prefix + 'ScaleY', prefix + 'ScaleYInput')
    setupControl(prefix + 'OffsetX', prefix + 'OffsetXInput')
    setupControl(prefix + 'OffsetY', prefix + 'OffsetYInput')

    for (const row of extraRows) {
      setupControl(prefix + row.id, prefix + row.id + 'Input')
    }
  },

  getSliderConfig(prefix) {
    const scaleEl = document.getElementById(prefix + 'Scale')
    const scaleXEl = document.getElementById(prefix + 'ScaleX')
    const scaleYEl = document.getElementById(prefix + 'ScaleY')
    const offXEl = document.getElementById(prefix + 'OffsetX')
    const offYEl = document.getElementById(prefix + 'OffsetY')
    return {
      scale: scaleEl ? parseFloat(scaleEl.value) : 1,
      scaleX: scaleXEl ? parseFloat(scaleXEl.value) : 1,
      scaleY: scaleYEl ? parseFloat(scaleYEl.value) : 1,
      offsetX: offXEl ? parseFloat(offXEl.value) : 0,
      offsetY: offYEl ? parseFloat(offYEl.value) : 0,
    }
  },

  convertWithWorker(image, workerPath, buildMessage) {
    return new Promise(function (resolve, reject) {
      const sourceData = ProjectionUtils.getSourceData(image)
      const msg = buildMessage(sourceData, image)
      const worker = new Worker(workerPath)
      worker.onmessage = function (e) {
        const outW = e.data.width
        const outH = e.data.height
        const canvas = document.createElement('canvas')
        canvas.width = outW
        canvas.height = outH
        const ctx = canvas.getContext('2d')
        const imgData = ctx.createImageData(outW, outH)
        imgData.data.set(e.data.out)
        ctx.putImageData(imgData, 0, 0)
        worker.terminate()
        resolve(canvas)
      }
      worker.onerror = function (err) {
        worker.terminate()
        reject(err)
      }
      worker.postMessage(msg.data, msg.transfer)
    })
  },

  renderOverlayMask(ctx, width, height, drawCutouts) {
    const overlay = document.createElement('canvas')
    overlay.width = width
    overlay.height = height
    const oCtx = overlay.getContext('2d')

    oCtx.fillStyle = 'rgba(0, 0, 0, 0.5)'
    oCtx.fillRect(0, 0, width, height)

    oCtx.globalCompositeOperation = 'destination-out'
    oCtx.fillStyle = 'black'
    drawCutouts(oCtx, width, height)

    ctx.drawImage(overlay, 0, 0)
  },
}
