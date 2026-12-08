import * as pdfjsLib from 'pdfjs-dist';

export const PDFJS_COMMON_OPTIONS = {
  cMapUrl: '/pdfjs/cmaps/',
  cMapPacked: true,
  standardFontDataUrl: '/pdfjs/standard_fonts/',
  wasmUrl: '/pdfjs/wasm/',
  useSystemFonts: true,
};

interface CachedPdfEntry {
  key: string;
  pdf: pdfjsLib.PDFDocumentProxy;
  loadingTask: pdfjsLib.PDFDocumentLoadingTask;
  blobUrl?: string;
  baseWidth: number;
  baseHeight: number;
  lastUsedAt: number;
}

const MAX_CACHED_PDFS = 2;
const openPdfCache = new Map<string, CachedPdfEntry>();

export async function getOrLoadPdfDocument(
  materialKey: string,
  source: { buffer: ArrayBuffer } | { url: string }
): Promise<{ pdf: pdfjsLib.PDFDocumentProxy; baseWidth: number; baseHeight: number; fromCache: boolean }> {
  const existing = openPdfCache.get(materialKey);
  if (existing) {
    existing.lastUsedAt = Date.now();
    return {
      pdf: existing.pdf,
      baseWidth: existing.baseWidth,
      baseHeight: existing.baseHeight,
      fromCache: true,
    };
  }

  let blobUrl: string | undefined;
  let loadingTask: pdfjsLib.PDFDocumentLoadingTask;

  if ('buffer' in source) {
    // Blob URL avoids cloning large ArrayBuffers on the main thread and allows fast worker seeking
    const blob = new Blob([source.buffer], { type: 'application/pdf' });
    blobUrl = URL.createObjectURL(blob);
    loadingTask = pdfjsLib.getDocument({
      url: blobUrl,
      disableAutoFetch: true,
      disableStream: false,
      ...PDFJS_COMMON_OPTIONS,
    });
  } else {
    loadingTask = pdfjsLib.getDocument({
      url: source.url,
      disableAutoFetch: true,
      ...PDFJS_COMMON_OPTIONS,
    });
  }

  let pdf: pdfjsLib.PDFDocumentProxy;
  try {
    pdf = await loadingTask.promise;
  } catch (err) {
    if (blobUrl) {
      URL.revokeObjectURL(blobUrl);
      blobUrl = undefined;
    }
    if ('buffer' in source) {
      // Fallback to direct Uint8Array buffer transfer if blob fetch is blocked
      loadingTask = pdfjsLib.getDocument({
        data: new Uint8Array(source.buffer.slice(0)),
        ...PDFJS_COMMON_OPTIONS,
      });
      pdf = await loadingTask.promise;
    } else {
      throw err;
    }
  }

  // Probe page 1 dimensions once (~1ms) so every placeholder page height is accurate from t=0
  let baseWidth = 800;
  let baseHeight = 1080;
  try {
    const firstPage = await pdf.getPage(1);
    const vp = firstPage.getViewport({ scale: 1 });
    if (vp.width > 0 && vp.height > 0) {
      baseWidth = vp.width;
      baseHeight = vp.height;
    }
  } catch {
    // Keep sensible fallback aspect ratio
  }

  // Evict oldest cached PDF if cache is full
  if (openPdfCache.size >= MAX_CACHED_PDFS) {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;
    for (const [k, v] of openPdfCache.entries()) {
      if (v.lastUsedAt < oldestTime) {
        oldestTime = v.lastUsedAt;
        oldestKey = k;
      }
    }
    if (oldestKey) {
      const evicted = openPdfCache.get(oldestKey);
      openPdfCache.delete(oldestKey);
      if (evicted) {
        evicted.pdf.cleanup().catch(() => {});
        evicted.loadingTask.destroy().catch(() => {});
        if (evicted.blobUrl) URL.revokeObjectURL(evicted.blobUrl);
      }
    }
  }

  openPdfCache.set(materialKey, {
    key: materialKey,
    pdf,
    loadingTask,
    blobUrl,
    baseWidth,
    baseHeight,
    lastUsedAt: Date.now(),
  });

  return { pdf, baseWidth, baseHeight, fromCache: false };
}

export function evictCachedPdfDocument(materialKey: string): void {
  const entry = openPdfCache.get(materialKey);
  if (!entry) return;
  openPdfCache.delete(materialKey);
  entry.pdf.cleanup().catch(() => {});
  entry.loadingTask.destroy().catch(() => {});
  if (entry.blobUrl) {
    URL.revokeObjectURL(entry.blobUrl);
  }
}

// Priority PDF render queue: guarantees target page renders FIRST with bounded concurrency (2 workers)
interface RenderQueueJob {
  id: string;
  pageNumber: number;
  run: () => Promise<void>;
  reject: (err: unknown) => void;
  canceled: boolean;
}

class PdfRenderScheduler {
  private queue: RenderQueueJob[] = [];
  private activeCount = 0;
  private maxConcurrency = 2;
  private priorityPage = 1;

  setPriorityPage(pageNumber: number) {
    this.priorityPage = Math.max(1, Math.round(pageNumber));
  }

  schedule(id: string, pageNumber: number, run: () => Promise<void>): { cancel: () => void; done: Promise<void> } {
    // Cancel any older pending job with same id
    this.cancelById(id);

    let jobRef: RenderQueueJob | null = null;
    const done = new Promise<void>((resolve, reject) => {
      const job: RenderQueueJob = {
        id,
        pageNumber,
        run: async () => {
          try {
            await run();
            resolve();
          } catch (err) {
            reject(err);
          }
        },
        reject,
        canceled: false,
      };
      jobRef = job;
      this.queue.push(job);
      this.drain();
    });

    const cancel = () => {
      if (jobRef) {
        jobRef.canceled = true;
      }
      this.cancelById(id);
    };

    return { cancel, done };
  }

  private cancelById(id: string) {
    this.queue = this.queue.filter((j) => {
      if (j.id === id) {
        j.canceled = true;
        return false;
      }
      return true;
    });
  }

  private drain() {
    while (this.activeCount < this.maxConcurrency && this.queue.length > 0) {
      // Pick closest page to current priorityPage
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < this.queue.length; i++) {
        const j = this.queue[i];
        if (j.canceled) {
          bestIdx = i;
          bestDist = -1;
          break;
        }
        const dist = Math.abs(j.pageNumber - this.priorityPage);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }

      const [nextJob] = this.queue.splice(bestIdx, 1);
      if (!nextJob || nextJob.canceled) continue;

      this.activeCount += 1;
      nextJob
        .run()
        .catch(() => {})
        .finally(() => {
          this.activeCount = Math.max(0, this.activeCount - 1);
          this.drain();
        });
    }
  }
}

export const pdfRenderScheduler = new PdfRenderScheduler();

// Lightweight in-memory LRU cache of recently rendered page canvases (instant back-and-forth scrolling)
interface CachedRenderedPage {
  canvas: HTMLCanvasElement;
  cssW: number;
  cssH: number;
  lastUsedAt: number;
}

const MAX_RENDERED_PAGES_CACHE = 8;
const renderedPageBitmapCache = new Map<string, CachedRenderedPage>();

export function getCachedRenderedPage(cacheKey: string): CachedRenderedPage | null {
  const hit = renderedPageBitmapCache.get(cacheKey);
  if (!hit) return null;
  hit.lastUsedAt = Date.now();
  return hit;
}

export function setCachedRenderedPage(cacheKey: string, cssW: number, cssH: number, sourceCanvas: HTMLCanvasElement): void {
  if (renderedPageBitmapCache.size >= MAX_RENDERED_PAGES_CACHE && !renderedPageBitmapCache.has(cacheKey)) {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;
    for (const [k, v] of renderedPageBitmapCache.entries()) {
      if (v.lastUsedAt < oldestTime) {
        oldestTime = v.lastUsedAt;
        oldestKey = k;
      }
    }
    if (oldestKey) {
      renderedPageBitmapCache.delete(oldestKey);
    }
  }

  const copy = document.createElement('canvas');
  copy.width = sourceCanvas.width;
  copy.height = sourceCanvas.height;
  const ctx = copy.getContext('2d');
  if (ctx) {
    ctx.drawImage(sourceCanvas, 0, 0);
    renderedPageBitmapCache.set(cacheKey, {
      canvas: copy,
      cssW,
      cssH,
      lastUsedAt: Date.now(),
    });
  }
}

export function clearRenderedPagesCacheForMaterial(materialId: string): void {
  for (const key of Array.from(renderedPageBitmapCache.keys())) {
    if (key.startsWith(`${materialId}::`)) {
      renderedPageBitmapCache.delete(key);
    }
  }
}
