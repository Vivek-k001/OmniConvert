/**
 * OmniConvert: Icon & Favicon Generator Studio
 * Generates valid multi-resolution Windows .ico (16x16, 32x32, 48x48 binary header)
 * Apple Touch Icons (180x180), and complete ZIP bundle via JSZip
 */

class FaviconGenerator {
  constructor() {
    this.sourceImage = null;
    this.initElements();
    this.initEventListeners();
  }

  initElements() {
    this.dropZone = document.getElementById('favicon-dropzone');
    this.fileInput = document.getElementById('favicon-input');
    this.previewContainer = document.getElementById('favicon-preview-grid');
    this.previewGrid = document.getElementById('favicon-cards-grid');
    this.btnDownloadIco = document.getElementById('btn-download-ico');
    this.btnDownloadZip = document.getElementById('btn-download-icon-pack');
    this.emptyState = document.getElementById('favicon-empty');
    this.summaryBar = document.getElementById('favicon-summary');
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

    if (this.btnDownloadIco) {
      this.btnDownloadIco.addEventListener('click', () => this.generateRealIco());
    }

    if (this.btnDownloadZip) {
      this.btnDownloadZip.addEventListener('click', () => this.downloadZipPack());
    }
  }

  loadFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        this.sourceImage = img;
        if (this.emptyState) this.emptyState.classList.add('hidden');
        if (this.previewContainer) this.previewContainer.classList.remove('hidden');
        if (this.btnDownloadIco) this.btnDownloadIco.disabled = false;
        if (this.btnDownloadZip) this.btnDownloadZip.disabled = false;
        this.renderPreviews();
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  renderPreviews() {
    if (!this.previewGrid || !this.sourceImage) return;
    this.previewGrid.innerHTML = '';

    const sizes = [
      { size: 180, label: 'Apple Touch (180px)', isSquircle: true },
      { size: 64, label: 'Standard Web (64px)' },
      { size: 48, label: 'Taskbar Tab (48px)' },
      { size: 32, label: 'Browser Tab (32px)' },
      { size: 16, label: 'Mini Favicon (16px)' }
    ];

    sizes.forEach(s => {
      const card = document.createElement('div');
      card.className = 'ios-card p-3 flex flex-col items-center justify-between text-center gap-2';
      
      const canvas = document.createElement('canvas');
      canvas.width = s.size;
      canvas.height = s.size;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.sourceImage, 0, 0, s.size, s.size);

      const previewImg = document.createElement('img');
      previewImg.src = canvas.toDataURL('image/png');
      previewImg.className = s.isSquircle 
        ? 'w-14 h-14 rounded-[14px] shadow-md border border-[var(--border)] object-contain' 
        : 'w-10 h-10 object-contain';

      card.appendChild(previewImg);
      const span = document.createElement('span');
      span.className = 'text-[11px] font-mono text-[var(--text-muted)]';
      span.textContent = s.label;
      card.appendChild(span);

      this.previewGrid.appendChild(card);
    });
  }

  generateCanvas(size) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.sourceImage, 0, 0, size, size);
    return canvas;
  }

  // Generates genuine binary Windows ICO file containing 16x16, 32x32, and 48x48 PNG chunks
  async generateRealIco() {
    if (!this.sourceImage) return;

    const sizes = [16, 32, 48];
    const pngBlobs = await Promise.all(
      sizes.map(size => {
        const c = this.generateCanvas(size);
        return new Promise(resolve => c.toBlob(blob => blob.arrayBuffer().then(buf => resolve(new Uint8Array(buf))), 'image/png'));
      })
    );

    // Build standard ICO directory structure
    const numImages = sizes.length;
    const headerSize = 6;
    const dirEntrySize = 16;
    let offset = headerSize + (numImages * dirEntrySize);

    const totalSize = offset + pngBlobs.reduce((acc, b) => acc + b.length, 0);
    const icoBuffer = new Uint8Array(totalSize);
    const view = new DataView(icoBuffer.buffer);

    // ICO Header
    view.setUint16(0, 0, true); // Reserved (0)
    view.setUint16(2, 1, true); // Image type (1 = ICO)
    view.setUint16(4, numImages, true); // Number of images

    // Directory Entries
    let entryOffset = 6;
    let dataOffset = offset;

    for (let i = 0; i < numImages; i++) {
      const s = sizes[i];
      const pngData = pngBlobs[i];

      view.setUint8(entryOffset + 0, s === 256 ? 0 : s); // Width
      view.setUint8(entryOffset + 1, s === 256 ? 0 : s); // Height
      view.setUint8(entryOffset + 2, 0); // Palette colors
      view.setUint8(entryOffset + 3, 0); // Reserved
      view.setUint16(entryOffset + 4, 1, true); // Color planes
      view.setUint16(entryOffset + 6, 32, true); // Bits per pixel
      view.setUint32(entryOffset + 8, pngData.length, true); // Data length
      view.setUint32(entryOffset + 12, dataOffset, true); // Offset of data

      icoBuffer.set(pngData, dataOffset);
      entryOffset += dirEntrySize;
      dataOffset += pngData.length;
    }

    const blob = new Blob([icoBuffer], { type: 'image/x-icon' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'favicon.ico';
    a.click();
  }

  async downloadZipPack() {
    if (!this.sourceImage || !window.JSZip) return;

    const zip = new JSZip();

    // 1. Generate real .ico
    const sizes = [16, 32, 48];
    const pngBlobs = await Promise.all(
      sizes.map(size => {
        const c = this.generateCanvas(size);
        return new Promise(resolve => c.toBlob(blob => blob.arrayBuffer().then(buf => resolve(new Uint8Array(buf))), 'image/png'));
      })
    );
    const numImages = sizes.length;
    let offset = 6 + (numImages * 16);
    const totalSize = offset + pngBlobs.reduce((acc, b) => acc + b.length, 0);
    const icoBuffer = new Uint8Array(totalSize);
    const view = new DataView(icoBuffer.buffer);
    view.setUint16(0, 0, true);
    view.setUint16(2, 1, true);
    view.setUint16(4, numImages, true);
    let entryOffset = 6;
    let dataOffset = offset;
    for (let i = 0; i < numImages; i++) {
      const s = sizes[i];
      const pngData = pngBlobs[i];
      view.setUint8(entryOffset + 0, s);
      view.setUint8(entryOffset + 1, s);
      view.setUint8(entryOffset + 2, 0);
      view.setUint8(entryOffset + 3, 0);
      view.setUint16(entryOffset + 4, 1, true);
      view.setUint16(entryOffset + 6, 32, true);
      view.setUint32(entryOffset + 8, pngData.length, true);
      view.setUint32(entryOffset + 12, dataOffset, true);
      icoBuffer.set(pngData, dataOffset);
      entryOffset += 16;
      dataOffset += pngData.length;
    }
    zip.file('favicon.ico', icoBuffer);

    // 2. Individual PNGs
    [16, 32, 48, 64, 180, 192, 512].forEach(size => {
      const c = this.generateCanvas(size);
      const dataUrl = c.toDataURL('image/png').split(',')[1];
      const name = size === 180 ? 'apple-touch-icon.png' : `icon-${size}x${size}.png`;
      zip.file(name, dataUrl, { base64: true });
    });

    // 3. Web App Manifest
    const manifest = {
      name: "My App",
      short_name: "App",
      icons: [
        { src: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
        { src: "/icon-512x512.png", sizes: "512x512", type: "image/png" }
      ],
      theme_color: "#ffffff",
      background_color: "#ffffff",
      display: "standalone"
    };
    zip.file('site.webmanifest', JSON.stringify(manifest, null, 2));

    const content = await zip.generateAsync({ type: 'blob' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(content);
    a.download = 'favicon_app_pack.zip';
    a.click();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.faviconGenerator = new FaviconGenerator();
});
