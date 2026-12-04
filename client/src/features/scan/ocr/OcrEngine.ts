export interface OcrProgress {
  message: string;
  /** 0 to 1. */
  progress: number;
}

/** 'line' when the box holds one row of text; Tesseract splits tall stacked syllables otherwise. */
export type OcrLayout = 'line' | 'block';

/** Reads text out of an image. Tesseract is the default; any engine with this shape can replace it. */
export interface OcrEngine {
  readonly id: string;
  recognize(image: Blob, layout: OcrLayout, onProgress?: (progress: OcrProgress) => void): Promise<string>;
}
