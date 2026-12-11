/**
 * OmniConvert Module: PDF Splitter & Page Extractor
 * Uses pdf-lib in-browser to parse pages and PDF.js to render authentic page thumbnails
 */

class PdfSplitter {
  constructor() {
    this.pdfBytes = null;
    this.pdfDoc = null;
    this.pdfJsDoc = null;
    this.selectedPages = new Set();
    this.pageCount = 0;
    this.fileName = 'document';
    this.initElements();
    this.initEventListeners();
  }

  initElements() {
    this.dropZone = document.getElementById('pdf-split-dropzone');
    this.fileInput = document.getElementById('pdf-split-input');
    this.pageGrid = document.getElementById('pdf-split-grid');
    this.rangeInput = document.getElementById('pdf-split-range');
    this.btnExtract = document.getElementById('btn-extract-pdf');
    this.btnSelectAll = document.getElementById('btn-split-select-all');
    this.btnClear = document.getElementById('btn-split-clear');
    this.emptyState = document.getElementById('pdf-split-empty');
    this.controls = document.getElementById('pdf-split-controls');
    this.counterEl = document.getElementById('pdf-page-counter');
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
      const file = Array.from(e.dataTransfer.files).find(f => f.name.toLowerCase().endsWith('.pdf'));
      if (file) this.loadFile(file);
    });

    this.fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) this.loadFile(file);
    });

    if (this.btnSelectAll) {
      this.btnSelectAll.addEventListener('click', () => {
        for (let i = 1; i <= this.pageCount; i++) this.selectedPages.add(i);
        this.updateCheckboxes();
      });
    }

    if (this.btnClear) {
      this.btnClear.addEventListener('click', () => {
        this.selectedPages.clear();
        this.updateCheckboxes();
      });
    }

    if (this.rangeInput) {
      this.rangeInput.addEventListener('input', () => this.parseRangeInput());
    }

    if (this.btnExtract) {
      this.btnExtract.addEventListener('click', () => this.extractSelectedPages());
    }
  }

  async loadFile(file) {
    this.fileName = file.name.replace(/\.[^/.]+$/, '');
    this.pdfBytes = await file.arrayBuffer();

    try {
      const { PDFDocument } = window.PDFLib;
      this.pdfDoc = await PDFDocument.load(this.pdfBytes);
      this.pageCount = this.pdfDoc.getPageCount();
      this.selectedPages.clear();

      // Load into PDF.js for visual thumbnails if available
      if (window['pdfjs-dist/build/pdf']) {
        const pdfjsLib = window['pdfjs-dist/build/pdf'];
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        this.pdfJsDoc = await pdfjsLib.getDocument({ data: this.pdfBytes }).promise;
      }

      for (let i = 1; i <= this.pageCount; i++) this.selectedPages.add(i);

      if (this.emptyState) this.emptyState.classList.add('hidden');
      if (this.controls) this.controls.classList.remove('hidden');
      this.renderPages();
    } catch (err) {
      console.error('PDF load error:', err);
      alert('Error parsing PDF: ' + err.message);
    }
  }

  async renderPages() {
    if (!this.pageGrid) return;
    this.pageGrid.innerHTML = '';

    for (let p = 1; p <= this.pageCount; p++) {
      const isSelected = this.selectedPages.has(p);
      const card = document.createElement('div');
      card.className = `ios-card p-2.5 flex flex-col items-center justify-between cursor-pointer transition-all border ${isSelected ? 'border-[#e50914] bg-[#e50914]/5' : 'border-[var(--border)]'}`;
      card.dataset.page = p;

      card.innerHTML = `
        <div class="w-full aspect-[3/4] rounded-lg bg-[var(--pill-bg)] border border-[var(--border)] flex items-center justify-center overflow-hidden mb-2 relative">
          <canvas id="pdf-thumb-${p}" class="w-full h-full object-contain hidden"></canvas>
          <span id="pdf-thumb-ph-${p}" class="text-xs font-mono text-[var(--text-muted)]">P. ${p}</span>
        </div>
        <div class="flex items-center justify-between w-full px-1 text-xs">
          <span class="font-medium text-[var(--text-main)]">Page ${p}</span>
          <input type="checkbox" ${isSelected ? 'checked' : ''} class="rounded text-[#e50914] pointer-events-none" />
        </div>
      `;

      card.addEventListener('click', () => {
        if (this.selectedPages.has(p)) {
          this.selectedPages.delete(p);
        } else {
          this.selectedPages.add(p);
        }
        this.updateCheckboxes();
      });

      this.pageGrid.appendChild(card);

      // Render thumbnail asynchronously via pdf.js
      if (this.pdfJsDoc) {
        this.renderThumbnail(p);
      }
    }
    this.updateRangeInputText();
  }

  async renderThumbnail(pageNumber) {
    try {
      const page = await this.pdfJsDoc.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 0.35 });
      const canvas = document.getElementById(`pdf-thumb-${pageNumber}`);
      const placeholder = document.getElementById(`pdf-thumb-ph-${pageNumber}`);
      if (!canvas) return;

      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      await page.render({ canvasContext: ctx, viewport }).promise;

      canvas.classList.remove('hidden');
      if (placeholder) placeholder.classList.add('hidden');
    } catch (e) {
      console.warn(`Could not render thumbnail for page ${pageNumber}`, e);
    }
  }

  updateCheckboxes() {
    const cards = this.pageGrid.querySelectorAll('[data-page]');
    cards.forEach(c => {
      const p = parseInt(c.dataset.page, 10);
      const isSelected = this.selectedPages.has(p);
      c.className = `ios-card p-2.5 flex flex-col items-center justify-between cursor-pointer transition-all border ${isSelected ? 'border-[#e50914] bg-[#e50914]/5' : 'border-[var(--border)]'}`;
      const cb = c.querySelector('input');
      if (cb) cb.checked = isSelected;
    });
    this.updateRangeInputText();
  }

  updateRangeInputText() {
    if (this.counterEl) {
      this.counterEl.textContent = `${this.selectedPages.size} / ${this.pageCount} selected`;
    }
    if (!this.rangeInput) return;
    const sorted = Array.from(this.selectedPages).sort((a,b) => a-b);
    this.rangeInput.value = sorted.join(', ');
  }

  parseRangeInput() {
    const val = this.rangeInput.value.trim();
    if (!val) return;
    this.selectedPages.clear();
    const parts = val.split(',');
    parts.forEach(part => {
      part = part.trim();
      if (part.includes('-')) {
        const [start, end] = part.split('-').map(n => parseInt(n.trim(), 10));
        if (start && end) {
          for (let i = start; i <= Math.min(end, this.pageCount); i++) this.selectedPages.add(i);
        }
      } else {
        const num = parseInt(part, 10);
        if (num && num <= this.pageCount) this.selectedPages.add(num);
      }
    });
    this.updateCheckboxes();
  }

  async extractSelectedPages() {
    if (!this.pdfDoc || this.selectedPages.size === 0) {
      alert('Select at least one page to extract.');
      return;
    }

    const { PDFDocument } = window.PDFLib;
    const newDoc = await PDFDocument.create();
    const sortedIndices = Array.from(this.selectedPages).sort((a,b) => a-b).map(p => p - 1);

    const copiedPages = await newDoc.copyPages(this.pdfDoc, sortedIndices);
    copiedPages.forEach(page => newDoc.addPage(page));

    const newPdfBytes = await newDoc.save();
    const blob = new Blob([newPdfBytes], { type: 'application/pdf' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${this.fileName}_extracted.pdf`;
    a.click();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.pdfSplitter = new PdfSplitter();
});
