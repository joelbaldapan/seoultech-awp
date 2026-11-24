export interface OcrProgress {
  message: string;
  /** 0 to 1. */
  progress: number;
}

/** Reads text out of an image. Tesseract is the default; any engine with this shape can replace it. */
export interface OcrEngine {
  readonly id: string;
  recognize(image: Blob, onProgress?: (progress: OcrProgress) => void): Promise<string>;
}
