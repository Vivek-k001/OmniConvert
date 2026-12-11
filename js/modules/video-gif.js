/**
 * OmniConvert Module: Video to Real Animated GIF Maker
 * Multi-frame extraction + gif.js in-memory worker encoding
 */

class VideoToGifMaker {
  constructor() {
    this.videoFile = null;
    this.initElements();
    this.initEventListeners();
  }

  initElements() {
    this.dropZone = document.getElementById('gif-dropzone');
    this.fileInput = document.getElementById('gif-input');
    this.videoEl = document.getElementById('gif-video-preview');
    this.fpsInput = document.getElementById('gif-fps');
    this.widthInput = document.getElementById('gif-width');
    this.durationInput = document.getElementById('gif-duration');
    this.btnConvert = document.getElementById('btn-convert-gif');
    this.btnSpinner = document.getElementById('btn-gif-spinner');
    this.btnText = document.getElementById('btn-gif-text');
    this.progressWrapper = document.getElementById('gif-progress-wrapper');
    this.statusEl = document.getElementById('gif-status');
    this.percentEl = document.getElementById('gif-percent');
    this.progressBar = document.getElementById('gif-progress-bar');
  }

  initEventListeners() {
    if (!this.dropZone) return;

    ['dragenter', 'dragover'].forEach(name => {
      this.dropZone.addEventListener(name, (e) => {
        e.preventDefault();
        this.dropZone.classList.add('drag-over');
      });
    });

    ['dragleave', 'drop'].forEach(name => {
      this.dropZone.addEventListener(name, (e) => {
        e.preventDefault();
        this.dropZone.classList.remove('drag-over');
      });
    });

    this.dropZone.addEventListener('drop', (e) => {
      const file = Array.from(e.dataTransfer.files).find(f => f.type.startsWith('video/'));
      if (file) this.loadVideo(file);
    });

    this.fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) this.loadVideo(file);
    });

    if (this.btnConvert) {
      this.btnConvert.addEventListener('click', () => this.generateGif());
    }
  }

  loadVideo(file) {
    this.videoFile = file;
    const url = URL.createObjectURL(file);
    if (this.videoEl) {
      this.videoEl.src = url;
      this.videoEl.classList.remove('hidden');
      if (this.btnConvert) this.btnConvert.disabled = false;
      if (this.statusEl) this.statusEl.textContent = `Loaded ${file.name}. Ready to convert.`;
    }
  }

  setConverting(converting) {
    if (this.btnConvert) this.btnConvert.disabled = converting;
    if (this.btnSpinner) {
      if (converting) this.btnSpinner.classList.remove('hidden');
      else this.btnSpinner.classList.add('hidden');
    }
    if (this.btnText) {
      this.btnText.textContent = converting ? 'Encoding GIF...' : 'Generate & Download GIF';
    }
    if (this.progressWrapper) {
      if (converting) this.progressWrapper.classList.remove('hidden');
    }
  }

  async generateGif() {
    if (!this.videoEl || !this.videoFile) return;

    const video = this.videoEl;
    this.setConverting(true);

    try {
      const fps = parseInt(this.fpsInput ? this.fpsInput.value : 10, 10);
      const targetWidth = parseInt(this.widthInput ? this.widthInput.value : 320, 10);
      const maxDuration = parseInt(this.durationInput ? this.durationInput.value : 5, 10);

      const aspect = (video.videoHeight || 9) / (video.videoWidth || 16);
      const targetHeight = Math.round(targetWidth * aspect);

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');

      const duration = Math.min(video.duration || maxDuration, maxDuration);
      const frameInterval = 1 / fps;
      const totalFrames = Math.max(1, Math.floor(duration * fps));

      const workerUrl = window.GIF_WORKER_BLOB_URL || 'js/gif.worker.js';
      const gif = new GIF({
        workers: 2,
        quality: 10,
        width: targetWidth,
        height: targetHeight,
        workerScript: workerUrl
      });

      gif.on('progress', (p) => {
        const pct = Math.round(p * 100);
        if (this.statusEl) this.statusEl.textContent = `Rendering frames: ${pct}%`;
        if (this.percentEl) this.percentEl.textContent = `${pct}%`;
        if (this.progressBar) this.progressBar.style.width = `${pct}%`;
      });

      gif.on('finished', (blob) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        const name = this.videoFile.name.replace(/\.[^/.]+$/, '');
        a.download = `${name}_animated.gif`;
        a.click();

        if (this.statusEl) this.statusEl.textContent = '✓ Animated GIF ready & downloaded!';
        if (this.percentEl) this.percentEl.textContent = '100%';
        if (this.progressBar) this.progressBar.style.width = '100%';
        this.setConverting(false);
      });

      // Capture frames
      for (let i = 0; i < totalFrames; i++) {
        video.currentTime = i * frameInterval;
        await new Promise(r => { video.onseeked = r; });

        ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
        gif.addFrame(ctx, { copy: true, delay: Math.round(frameInterval * 1000) });

        const capturePct = Math.round(((i + 1) / totalFrames) * 50); // first 50%
        if (this.statusEl) this.statusEl.textContent = `Extracting frame ${i + 1} of ${totalFrames}...`;
        if (this.percentEl) this.percentEl.textContent = `${capturePct}%`;
        if (this.progressBar) this.progressBar.style.width = `${capturePct}%`;
      }

      if (this.statusEl) this.statusEl.textContent = 'Encoding palette & assembling GIF...';
      gif.render();

    } catch (err) {
      console.error('GIF error:', err);
      if (this.statusEl) this.statusEl.textContent = 'Error: ' + err.message;
      this.setConverting(false);
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.videoToGifMaker = new VideoToGifMaker();
});
