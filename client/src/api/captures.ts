import { http } from '../lib/http';
import type { Capture, Highlight } from '../lib/types';

export interface NewCapture {
  text: string;
  placeLabel: string;
  lat?: number | undefined;
  lng?: number | undefined;
  image?: Blob | undefined;
  /** Where the text is inside the image. */
  highlight?: Highlight | undefined;
}

export interface CapturePatch {
  text?: string;
  placeLabel?: string;
  lat?: number;
  lng?: number;
}

export const capturesApi = {
  list: (signal?: AbortSignal) => http.get<{ captures: Capture[]; total: number }>('/captures', { limit: 100 }, signal),
  get: (id: number, signal?: AbortSignal) => http.get<{ capture: Capture }>(`/captures/${id}`, undefined, signal).then((r) => r.capture),
  create: (capture: NewCapture) => {
    const form = new FormData();
    form.set('text', capture.text);
    form.set('placeLabel', capture.placeLabel);
    if (capture.lat !== undefined && capture.lng !== undefined) {
      form.set('lat', String(capture.lat));
      form.set('lng', String(capture.lng));
    }
    if (capture.image) form.set('image', capture.image, 'sign.jpg');
    if (capture.image && capture.highlight) {
      form.set('highlightX', String(capture.highlight.x));
      form.set('highlightY', String(capture.highlight.y));
      form.set('highlightWidth', String(capture.highlight.width));
      form.set('highlightHeight', String(capture.highlight.height));
    }
    return http.post<{ capture: Capture }>('/captures', form).then((r) => r.capture);
  },
  update: (id: number, patch: CapturePatch) => http.patch<{ capture: Capture }>(`/captures/${id}`, patch).then((r) => r.capture),
  remove: (id: number) => http.delete(`/captures/${id}`),
  imageUrl: (id: number) => `/api/captures/${id}/image`,
};
