import { type PointerEvent, useEffect, useRef } from 'react';
import type { Rect } from './imageTools';

interface CropCanvasProps {
  bitmap: ImageBitmap;
  selection: Rect | undefined;
  /** Dim everything outside the box. Off: the whole photo stays visible, with the box outlined. */
  highlighted: boolean;
  onSelect(selection: Rect | undefined): void;
}

const MAX_DRAW_SIDE = 1400;
const MIN_SELECTION_PX = 16;

function normalise(a: { x: number; y: number }, b: { x: number; y: number }): Rect {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) };
}

/**
 * Shows the photo on a canvas and lets the learner drag a box around the text.
 * The box is kept in the photo's own pixels, whatever size the canvas is displayed at.
 */
export function CropCanvas({ bitmap, selection, highlighted, onSelect }: CropCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragStart = useRef<{ x: number; y: number } | undefined>(undefined);
  const scale = Math.min(1, MAX_DRAW_SIDE / Math.max(bitmap.width, bitmap.height));

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    if (!selection) return;
    const box = { x: selection.x * scale, y: selection.y * scale, width: selection.width * scale, height: selection.height * scale };

    context.save();
    if (highlighted) {
      context.fillStyle = 'rgba(18, 26, 44, 0.68)';
      context.beginPath();
      context.rect(0, 0, canvas.width, canvas.height);
      context.rect(box.x, box.y, box.width, box.height);
      context.fill('evenodd');
    }

    const line = Math.max(2, Math.round(canvas.width / 400));
    context.lineWidth = line * 2;
    context.strokeStyle = '#ffffff';
    context.strokeRect(box.x, box.y, box.width, box.height);
    context.lineWidth = line;
    context.strokeStyle = '#1b3a8f';
    context.strokeRect(box.x, box.y, box.width, box.height);
    context.restore();
  }, [bitmap, selection, highlighted, scale]);

  const toImagePoint = (event: PointerEvent<HTMLCanvasElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * bitmap.width;
    const y = ((event.clientY - bounds.top) / bounds.height) * bitmap.height;
    return { x: Math.min(Math.max(x, 0), bitmap.width), y: Math.min(Math.max(y, 0), bitmap.height) };
  };

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = toImagePoint(event);
    onSelect(undefined);
  };

  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!dragStart.current) return;
    onSelect(normalise(dragStart.current, toImagePoint(event)));
  };

  const onPointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!dragStart.current) return;
    const box = normalise(dragStart.current, toImagePoint(event));
    dragStart.current = undefined;
    const tooSmall = box.width * scale < MIN_SELECTION_PX || box.height * scale < MIN_SELECTION_PX;
    onSelect(tooSmall ? undefined : box);
  };

  return (
    <canvas
      ref={canvasRef}
      className="crop-canvas"
      role="img"
      aria-label={selection ? 'Photo of the sign, with the text area boxed' : 'Photo of the sign. Drag to box the text.'}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (dragStart.current = undefined)}
    />
  );
}
