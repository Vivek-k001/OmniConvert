/**
 * OmniConvert Module: Client-Side OCR (Image to Text)
 * Uses Tesseract.js WebAssembly entirely in-browser with worker reuse & visual laser scanner
 */

class ImageOcrStudio {
  constructor() {
    this.worker = null;
    this.selectedFile = null;
    this.initElements();
    this.initEventListeners();
  }

  initElements() {
    this.dropZone = document.getElementById('ocr-dropzone');
    this.fileInput = document.getElementById('ocr-input');
    this.previewContainer = document.getElementById('ocr-preview-container');
    this.previewImg = document.getElementById('ocr-preview-img');
    this.laser = document.getElementById('ocr-scanner-laser');
    this.outputText = document.getElementById('ocr-output-text');
    this.statusText = document.getElementById('ocr-status-text');
    this.progressPercent = document.getElementById('ocr-progress-percent');
    this.progressBarContainer = document.getElementById('ocr-progress-bar-container');
    this.progressBar = document.getElementById('ocr-progress-bar');
    this.btnCopy = document.getElementById('btn-copy-ocr');
    this.btnStart = document.getElementById('btn-start-ocr');
    this.btnSpinner = document.getElementById('btn-ocr-spinner');
    this.btnText = document.getElementById('btn-ocr-text');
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
      const file = Array.from(e.dataTransfer.files).find(f => f.type.startsWith('image/'));
      if (file) this.loadFile(file);
    });

    this.fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) this.loadFile(file);
    });

    if (this.btnStart) {
      this.btnStart.addEventListener('click', () => this.runOcr());
    }

    if (this.btnCopy) {
      this.btnCopy.addEventListener('click', () => {
        if (!this.outputText || !this.outputText.value) return;
        navigator.clipboard.writeText(this.outputText.value);
        this.btnCopy.textContent = 'Copied!';
        setTimeout(() => { this.btnCopy.textContent = 'Copy Text'; }, 2000);
      });
    }
  }

  loadFile(file) {
    this.selectedFile = file;
    const reader = new FileReader();
    reader.onload = (e) => {
      if (this.previewImg) {
        this.previewImg.src = e.target.result;
      }
      if (this.previewContainer) {
        this.previewContainer.classList.remove('hidden');
      }
      if (this.btnStart) this.btnStart.disabled = false;
      if (this.statusText) this.statusText.textContent = `Loaded ${file.name}. Ready to scan.`;
    };
    reader.readAsDataURL(file);
  }

  setScanningState(isScanning) {
    if (this.btnStart) this.btnStart.disabled = isScanning;
    if (this.btnSpinner) {
      if (isScanning) this.btnSpinner.classList.remove('hidden');
      else this.btnSpinner.classList.add('hidden');
    }
    if (this.btnText) {
      this.btnText.textContent = isScanning ? 'Scanning Text...' : 'Extract Text Now';
    }
    if (this.laser) {
      if (isScanning) this.laser.classList.add('active');
      else this.laser.classList.remove('active');
    }
    if (this.progressBarContainer) {
      if (isScanning) this.progressBarContainer.classList.remove('hidden');
      else this.progressBarContainer.classList.add('hidden');
    }
    if (this.progressPercent) {
      if (isScanning) this.progressPercent.classList.remove('hidden');
      else this.progressPercent.classList.add('hidden');
    }
  }

  async runOcr() {
    if (!this.selectedFile || !window.Tesseract) return;

    this.setScanningState(true);
    if (this.progressBar) this.progressBar.style.width = '0%';
    if (this.statusText) this.statusText.textContent = 'Initializing in-browser neural engine...';

    try {
      const { data: { text } } = await Tesseract.recognize(
        this.selectedFile,
        'eng',
        {
          logger: m => {
            if (m.status === 'recognizing text') {
              const pct = Math.round(m.progress * 100);
              if (this.statusText) this.statusText.textContent = `Scanning & decoding text (${pct}%)...`;
              if (this.progressPercent) this.progressPercent.textContent = `${pct}%`;
              if (this.progressBar) this.progressBar.style.width = `${pct}%`;
            } else if (m.status === 'loading tesseract core') {
              if (this.statusText) this.statusText.textContent = 'Loading WebAssembly engine...';
            } else if (m.status === 'loading language traineddata') {
              if (this.statusText) this.statusText.textContent = 'Loading OCR language models...';
            } else if (m.status === 'initializing api') {
              if (this.statusText) this.statusText.textContent = 'Preparing optical analyzer...';
            }
          }
        }
      );

      if (this.outputText) this.outputText.value = text;
      if (this.statusText) this.statusText.textContent = '✓ Optical scan complete!';
      if (this.progressBar) this.progressBar.style.width = '100%';
    } catch (err) {
      console.error('OCR Error:', err);
      if (this.statusText) this.statusText.textContent = 'Error: ' + err.message;
    } finally {
      this.setScanningState(false);
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.imageOcrStudio = new ImageOcrStudio();
});
