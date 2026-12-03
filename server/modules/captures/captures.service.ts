import { NotFoundError } from '../../core/http/errors.ts';
import type { Capture, CapturePatch, CaptureRepository, CaptureWithImage, Highlight } from './captures.repository.ts';
import type { ImageStore } from './imageStore.ts';

export interface CreateCaptureInput {
  text: string;
  placeLabel?: string | null | undefined;
  lat?: number | undefined;
  lng?: number | undefined;
  image?: Buffer | undefined;
  /** Only kept together with a photo: it marks the text inside it. */
  highlight?: Highlight | undefined;
}

export const CAPTURE_NOT_FOUND = 'We could not find that sign in your collection.';

export class CaptureService {
  constructor(
    private readonly captures: CaptureRepository,
    private readonly images: ImageStore,
  ) {}

  list(ownerId: number, page: { limit: number; offset: number }) {
    return { captures: this.captures.list(ownerId, page), total: this.captures.count(ownerId) };
  }

  /** Throws 404 both when the capture does not exist and when it belongs to someone else. */
  get(ownerId: number, id: number): CaptureWithImage {
    const capture = this.captures.find(ownerId, id);
    if (!capture) throw new NotFoundError(CAPTURE_NOT_FOUND);
    return capture;
  }

  async create(ownerId: number, input: CreateCaptureInput): Promise<Capture> {
    const stored = input.image ? await this.images.save(input.image) : undefined;
    try {
      return this.captures.create(ownerId, {
        text: input.text,
        placeLabel: input.placeLabel ?? null,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        imageFile: stored?.fileName ?? null,
        highlight: stored && input.highlight ? input.highlight : null,
      });
    } catch (error) {
      if (stored) await this.images.remove(stored.fileName);
      throw error;
    }
  }

  update(ownerId: number, id: number, patch: CapturePatch): Capture {
    const capture = this.captures.update(ownerId, id, patch);
    if (!capture) throw new NotFoundError(CAPTURE_NOT_FOUND);
    return capture;
  }

  async delete(ownerId: number, id: number): Promise<void> {
    const deleted = this.captures.delete(ownerId, id);
    if (!deleted) throw new NotFoundError(CAPTURE_NOT_FOUND);
    if (deleted.imageFile) await this.images.remove(deleted.imageFile);
  }

  imagePath(ownerId: number, id: number): string {
    const capture = this.get(ownerId, id);
    if (!capture.imageFile) throw new NotFoundError('This sign was saved without a photo.');
    return this.images.pathOf(capture.imageFile);
  }
}
