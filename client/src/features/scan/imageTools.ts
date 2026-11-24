import exifr from 'exifr';
import type { Coordinates } from '../../lib/types';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export async function loadPhoto(file: File): Promise<ImageBitmap> {
  return createImageBitmap(file, { imageOrientation: 'from-image' });
}

/** GPS position stored in the photo, if the camera recorded one and the browser kept it. */
export async function readPhotoLocation(file: File): Promise<Coordinates | undefined> {
  try {
    const gps = await exifr.gps(file);
    if (gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude)) {
      return { lat: gps.latitude, lng: gps.longitude };
    }
  } catch {
    // No EXIF block, or one exifr cannot read: fall back to the device location.
  }
  return undefined;
}

function drawRegion(bitmap: ImageBitmap, region: Rect, targetWidth: number, filter?: string): HTMLCanvasElement {
  const scale = targetWidth / region.width;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(region.width * scale);
  canvas.height = Math.round(region.height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot process images.');
  if (filter) context.filter = filter;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, region.x, region.y, region.width, region.height, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the image.'))), 'image/jpeg', quality),
  );
}

export const wholeImage = (bitmap: ImageBitmap): Rect => ({ x: 0, y: 0, width: bitmap.width, height: bitmap.height });

/** Enlarged, greyscale and high-contrast: what the OCR engine reads best. */
export function regionForOcr(bitmap: ImageBitmap, region: Rect): Promise<Blob> {
  const width = Math.min(2000, Math.max(1000, region.width));
  return toJpeg(drawRegion(bitmap, region, width, 'grayscale(1) contrast(1.35)'), 0.92);
}

/**
 * The crop that gets saved: only the sign, never the whole street, and re-encoded so the
 * original photo's metadata (camera, time, exact GPS) is not uploaded.
 */
export function regionForStorage(bitmap: ImageBitmap, region: Rect): Promise<Blob> {
  return toJpeg(drawRegion(bitmap, region, Math.min(1200, region.width)), 0.85);
}
