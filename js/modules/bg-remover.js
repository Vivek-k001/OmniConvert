/**
 * OmniConvert Module: State-of-the-Art In-Browser AI Background Remover
 * Runs heavy ONNX/WASM neural model inside Web Worker to NEVER freeze the UI
 * Bulletproof config: Auto-detects device, sets explicit publicPath for ONNX/WASM assets,
 * and falls back gracefully to CPU WebAssembly if WebGPU is restricted in the browser.
 */

(function () {
  let sourceFile = null;
  let processedBlob = null;

  function init() {
    const dropZone = document.getElementById('bg-dropzone');
    const fileInput = document.getElementById('bg-input');
    const emptyState = document.getElementById('bg-empty');
    const previewWrapper = document.getElementById('preview-wrapper');
    const previewImg = document.getElementById('bg-preview-img');
    const laser = document.getElementById('bg-scanner-laser');
    const statusBadge = document.getElementById('ai-status-badge');
    const statusDetail = document.getElementById('ai-status-detail');
    const progressContainer = document.getElementById('bg-progress-container');
    const progressLabel = document.getElementById('bg-progress-label');
    const progressPercent = document.getElementById('bg-progress-percent');
    const progressBar = document.getElementById('bg-progress-bar');
    const btnRun = document.getElementById('btn-run-cutout');
    const btnSpinner = document.getElementById('btn-cutout-spinner');
    const btnText = document.getElementById('btn-cutout-text');
    const btnDownload = document.getElementById('btn-download-nobg');

    if (!dropZone || !fileInput) return;

    function handleFile(file) {
      if (!file || !file.type.startsWith('image/')) return;
      sourceFile = file;
      processedBlob = null;
      if (btnDownload) btnDownload.disabled = true;

      const reader = new FileReader();
      reader.onload = function (e) {
        if (previewImg) previewImg.src = e.target.result;
        if (emptyState) emptyState.classList.add('hidden');
        if (previewWrapper) previewWrapper.classList.remove('hidden');
        if (btnRun) btnRun.disabled = false;
        if (statusBadge) {
          statusBadge.textContent = 'Image Ready';
          statusBadge.className = 'font-mono text-[11px] px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 font-semibold';
        }
        if (statusDetail) {
          statusDetail.textContent = `Loaded ${file.name}. Click "Remove Background Now" to run neural AI cutout.`;
        }
      };
      reader.readAsDataURL(file);
    }

    // Drag-and-drop
    ['dragenter', 'dragover'].forEach(evt => {
      dropZone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropZone.classList.add('drag-over');
      });
    });

    ['dragleave', 'drop'].forEach(evt => {
      dropZone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropZone.classList.remove('drag-over');
      });
    });

    dropZone.addEventListener('drop', (e) => {
      const file = Array.from(e.dataTransfer.files).find(f => f.type.startsWith('image/'));
      if (file) handleFile(file);
    });

    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) handleFile(file);
    });

    dropZone.addEventListener('click', (e) => {
      if (e.target !== fileInput) {
        fileInput.click();
      }
    });

    if (btnRun) {
      btnRun.addEventListener('click', async () => {
        if (!sourceFile) return;

        btnRun.disabled = true;
        if (btnSpinner) btnSpinner.classList.remove('hidden');
        if (btnText) btnText.textContent = 'AI Processing...';
        if (laser) laser.classList.add('active');
        if (progressContainer) progressContainer.classList.remove('hidden');
        if (statusBadge) {
          statusBadge.textContent = 'Processing';
          statusBadge.className = 'font-mono text-[11px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 font-semibold';
        }
        if (statusDetail) {
          statusDetail.textContent = 'Running neural network in background worker (UI is responsive)...';
          statusDetail.textContent = 'Initializing neural engine...';
        }

        try {
          // Downscale huge camera photos (e.g. 4000x3000) to max 1920px before feeding to ONNX
          // This prevents browser memory exhaustion while keeping crystal-clear quality
          const resizedBlob = await resizeImageIfLarge(sourceFile, 1920);
          // Pre-scale large camera captures to max 1600px for optimal speed & memory
          const processedSource = await resizeImageIfLarge(sourceFile, 1600);

          const mod = await import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.7/+esm');
          const removeBg = mod.removeBackground || mod.default;

          const config = {
            device: 'gpu', // WebGPU / WebGL acceleration
            model: 'medium', // Balanced accuracy and fast inference
            proxyToWorker: true, // Forces execution into a Web Worker so page never freezes!
            progress: (key, current, total) => {
              if (total > 0) {
                const pct = Math.min(100, Math.round((current / total) * 100));
                if (progressPercent) progressPercent.textContent = `${pct}%`;
                if (progressBar) progressBar.style.width = `${pct}%`;
                if (progressLabel) {
                  progressLabel.textContent = key && key.includes('fetch') ? 'Loading model...' : 'Segmenting subject...';
                }
          const progressHandler = (key, current, total) => {
            if (total > 0) {
              const pct = Math.min(100, Math.round((current / total) * 100));
              if (progressPercent) progressPercent.textContent = `${pct}%`;
              if (progressBar) progressBar.style.width = `${pct}%`;
              if (progressLabel) {
                progressLabel.textContent = key && key.includes('fetch') ? 'Loading AI weights...' : 'Segmenting subject...';
              }
            }
          };

          const blob = await removeBg(resizedBlob, config);
          // Explicit publicPath ensures ONNX & WASM binaries load reliably without 404 or backend crashes
          const baseConfig = {
            publicPath: 'https://staticimgly.com/@imgly/background-removal-data/1.5.7/dist/',
            progress: progressHandler
          };

          let blob;
          try {
            // Try GPU first
            if (navigator.gpu) {
              blob = await removeBg(processedSource, { ...baseConfig, device: 'gpu' });
            } else {
              // Standard CPU WebAssembly (broadest compatibility, works on every computer)
              blob = await removeBg(processedSource, { ...baseConfig, device: 'cpu' });
            }
          } catch (gpuErr) {
            console.warn('GPU backend unavailable, falling back to CPU WebAssembly:', gpuErr);
            if (statusDetail) statusDetail.textContent = 'Switching to CPU WebAssembly neural engine...';
            blob = await removeBg(processedSource, { ...baseConfig, device: 'cpu' });
          }

          processedBlob = blob;

          const resultUrl = URL.createObjectURL(blob);
          if (previewImg) previewImg.src = resultUrl;

          if (btnDownload) btnDownload.disabled = false;
          if (statusBadge) {
            statusBadge.textContent = 'Complete';
            statusBadge.className = 'font-mono text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold';
          }
          if (statusDetail) {
            statusDetail.textContent = '✓ Background removed with clean hair & edge transparency! Ready to download.';
            statusDetail.textContent = '✓ Background removed with clean transparency! Ready to download.';
          }
        } catch (err) {
          console.error('AI Cutout error:', err);
          if (statusBadge) {
            statusBadge.textContent = 'Error';
            statusBadge.className = 'font-mono text-[11px] px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 font-semibold';
          }
          if (statusDetail) {
            statusDetail.textContent = 'Error: ' + (err.message || 'Processing failed');
          }
        } finally {
          btnRun.disabled = false;
          if (btnSpinner) btnSpinner.classList.add('hidden');
          if (btnText) btnText.textContent = 'Remove Background Now';
          if (laser) laser.classList.remove('active');
        }
      });
    }

    if (btnDownload) {
      btnDownload.addEventListener('click', () => {
        if (!processedBlob) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(processedBlob);
        const name = sourceFile ? sourceFile.name.replace(/\.[^/.]+$/, '') : 'cutout';
        a.download = `${name}_no_bg.png`;
        a.click();
      });
    }
  }

  // Pre-resizer helper: keeps high-DPI while preventing gigabyte memory spikes on raw photos
  function resizeImageIfLarge(file, maxDimension) {
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        let { width, height } = img;
        if (width <= maxDimension && height <= maxDimension) {
          resolve(file); // No resize needed
          resolve(file);
          return;
        }

        if (width > height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob((blob) => {
          resolve(blob || file);
        }, 'image/png');
      };
      img.onerror = () => resolve(file);
      img.src = url;
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
