import * as React from 'react';
import { loadPdfJs } from './pdfjs';

type PdfDoc = Awaited<ReturnType<Awaited<ReturnType<typeof loadPdfJs>>['getDocument']>['promise']>;

const docs = new Map<string, Promise<PdfDoc>>();
const pageImages = new Map<string, Promise<string>>();

function openPdf(source: string | ArrayBuffer, key: string): Promise<PdfDoc> {
  let pending = docs.get(key);
  if (!pending) {
    pending = loadPdfJs().then((pdfjs) => pdfjs.getDocument(typeof source === 'string' ? { url: source } : { data: new Uint8Array(source) }).promise);
    pending.catch(() => docs.delete(key));
    docs.set(key, pending);
  }
  return pending;
}

/** Renders one page (0-based) to a canvas `targetWidth` pixels wide. */
export async function renderPdfPage(url: string | ArrayBuffer, pageIndex: number, targetWidth: number, key = typeof url === 'string' ? url : ''): Promise<HTMLCanvasElement> {
  const doc = await openPdf(url, key || `buffer-${Math.random()}`);
  const page = await doc.getPage(pageIndex + 1);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: targetWidth / base.width });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, canvas, viewport }).promise;
  return canvas;
}

export async function pdfPageCount(source: ArrayBuffer): Promise<number> {
  const doc = await openPdf(source, `count-${Math.random()}`);
  return doc.numPages;
}

/** Object URL of a rendered page, cached for the session (official forms never change). */
export function pdfPageImage(url: string, pageIndex: number, width = 1400): Promise<string> {
  const key = `${url}#${pageIndex}@${width}`;
  let pending = pageImages.get(key);
  if (!pending) {
    pending = renderPdfPage(url, pageIndex, width).then(
      (canvas) => new Promise<string>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error('render failed'))), 'image/jpeg', 0.9))
    );
    pending.catch(() => pageImages.delete(key));
    pageImages.set(key, pending);
  }
  return pending;
}

/** Renders every listed page of a PDF and returns their image URLs (undefined while loading). */
export function usePdfPageImages(url: string | undefined, pageCount: number, width = 1400): { images: string[] | undefined; error: boolean } {
  const [state, setState] = React.useState<{ images: string[] | undefined; error: boolean }>({ images: undefined, error: false });
  React.useEffect(() => {
    if (!url) return;
    let live = true;
    setState({ images: undefined, error: false });
    // Show each page as soon as it is drawn (large scans take a while); pages not ready yet are ''.
    const images: string[] = new Array(pageCount).fill('');
    Promise.all(Array.from({ length: pageCount }, (_, i) => pdfPageImage(url, i, width).then((img) => {
      images[i] = img;
      if (live) setState({ images: [...images], error: false });
    })))
      .catch(() => live && setState({ images: undefined, error: true }));
    return () => { live = false; };
  }, [url, pageCount, width]);
  return state;
}
