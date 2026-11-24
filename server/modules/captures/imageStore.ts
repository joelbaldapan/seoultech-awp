import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BadRequestError } from '../../core/http/errors.ts';

export interface StoredImage {
  fileName: string;
  contentType: string;
}

export interface ImageStore {
  save(bytes: Buffer): Promise<StoredImage>;
  pathOf(fileName: string): string;
  remove(fileName: string): Promise<void>;
}

interface ImageFormat {
  extension: string;
  contentType: string;
  matches(bytes: Buffer): boolean;
}

/** Detect the format from the file's first bytes; the browser's claimed MIME type is not trusted. */
const FORMATS: readonly ImageFormat[] = [
  { extension: 'jpg', contentType: 'image/jpeg', matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { extension: 'png', contentType: 'image/png', matches: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { extension: 'webp', contentType: 'image/webp', matches: (b) => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP' },
];

export const contentTypeOf = (fileName: string) =>
  FORMATS.find((format) => fileName.endsWith(`.${format.extension}`))?.contentType ?? 'application/octet-stream';

export class LocalDiskImageStore implements ImageStore {
  constructor(private readonly directory: string) {}

  async save(bytes: Buffer): Promise<StoredImage> {
    const format = FORMATS.find((candidate) => candidate.matches(bytes));
    if (!format) throw new BadRequestError('The photo must be a JPEG, PNG or WebP image.', { image: 'Unsupported image format.' });

    await fs.mkdir(this.directory, { recursive: true });
    const fileName = `${randomBytes(16).toString('hex')}.${format.extension}`;
    await fs.writeFile(this.pathOf(fileName), bytes, { flag: 'wx' });
    return { fileName, contentType: format.contentType };
  }

  pathOf(fileName: string): string {
    // Stored names are generated above; basename() keeps a tampered name inside the directory anyway.
    return path.join(this.directory, path.basename(fileName));
  }

  async remove(fileName: string): Promise<void> {
    await fs.rm(this.pathOf(fileName), { force: true });
  }
}
