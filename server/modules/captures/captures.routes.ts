import { Router } from 'express';
import multer from 'multer';
import { pagination } from '../../core/http/schemas.ts';
import { parseId, parseInput } from '../../core/http/validation.ts';
import { currentUserId, requireAuth } from '../../core/security/requireAuth.ts';
import { CreateCaptureSchema, UpdateCaptureSchema } from './captures.schemas.ts';
import type { CaptureService } from './captures.service.ts';
import { contentTypeOf } from './imageStore.ts';

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export function createCapturesRouter(captures: CaptureService): Router {
  const router = Router();
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 8 } });

  router.use(requireAuth);

  router.get('/', (req, res) => {
    const page = parseInput(pagination, req.query);
    res.json(captures.list(currentUserId(req), page));
  });

  router.post('/', upload.single('image'), async (req, res) => {
    const input = parseInput(CreateCaptureSchema, req.body);
    const capture = await captures.create(currentUserId(req), { ...input, image: req.file?.buffer });
    res.status(201).json({ capture });
  });

  router.get('/:id', (req, res) => {
    const { imageFile: _imageFile, ...capture } = captures.get(currentUserId(req), parseId(req.params.id));
    res.json({ capture });
  });

  router.get('/:id/image', (req, res) => {
    const filePath = captures.imagePath(currentUserId(req), parseId(req.params.id));
    res.set('Cache-Control', 'private, max-age=86400');
    res.type(contentTypeOf(filePath));
    res.sendFile(filePath);
  });

  router.patch('/:id', (req, res) => {
    const patch = parseInput(UpdateCaptureSchema, req.body);
    const capture = captures.update(currentUserId(req), parseId(req.params.id), patch);
    res.json({ capture });
  });

  router.delete('/:id', async (req, res) => {
    await captures.delete(currentUserId(req), parseId(req.params.id));
    res.status(204).end();
  });

  return router;
}
