import exifr from 'exifr';
import type { Coordinates, Highlight } from '../../lib/types';
import type { OcrLayout } from './ocr/OcrEngine';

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

/** A box much wider than it is tall is read as a single line of text. */
export function layoutFor(region: Rect): OcrLayout {
  return region.width >= region.height * 2.2 ? 'line' : 'block';
}

const MAX_STORED_SIDE = 1600;

/**
 * The photo that gets saved: the whole picture, shrunk to at most 1600 px on its longest
 * side and re-encoded, so the original's metadata (camera, time, exact GPS) is not uploaded.
 */
export function photoForStorage(bitmap: ImageBitmap): Promise<Blob> {
  const scale = Math.min(1, MAX_STORED_SIDE / Math.max(bitmap.width, bitmap.height));
  return toJpeg(drawRegion(bitmap, wholeImage(bitmap), Math.round(bitmap.width * scale)), 0.85);
}

/** The box as fractions of the photo, so it still fits after the photo is resized. */
export function toHighlight(bitmap: ImageBitmap, region: Rect): Highlight {
  const round = (value: number) => Math.round(value * 10_000) / 10_000;
  const x = round(region.x / bitmap.width);
  const y = round(region.y / bitmap.height);
  return {
    x,
    y,
    width: Math.min(round(region.width / bitmap.width), 1 - x),
    height: Math.min(round(region.height / bitmap.height), 1 - y),
  };
}
