import type { Worker } from 'tesseract.js';
import type { OcrEngine, OcrProgress } from './OcrEngine';

const STATUS_MESSAGES: Record<string, string> = {
  'loading tesseract core': 'Loading the text reader (first scan only)',
  'initializing tesseract': 'Starting the text reader',
  'loading language traineddata': 'Downloading Korean (first scan only)',
  'initializing api': 'Starting the text reader',
  'recognizing text': 'Reading the sign',
};

let workerPromise: Promise<Worker> | undefined;
let listener: ((progress: OcrProgress) => void) | undefined;

function getWorker(): Promise<Worker> {
  workerPromise ??= import('tesseract.js').then(({ createWorker }) =>
    createWorker(['kor', 'eng'], 1, {
      logger: (message) => listener?.({ message: STATUS_MESSAGES[message.status] ?? 'Working', progress: message.progress }),
    }),
  );
  workerPromise.catch(() => {
    workerPromise = undefined;
  });
  return workerPromise;
}

/** Keeps lines that contain letters or numbers, and drops the stray marks and spaces Tesseract leaves behind. */
function tidy(text: string): string {
  return text
    .split('\n')
    // Sign borders often come back as | characters.
    .map((line) => line.replace(/[|｜]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((line) => /[가-힣A-Za-z0-9]/.test(line))
    .join('\n');
}

export const tesseractEngine: OcrEngine = {
  id: 'tesseract',
  async recognize(image, layout, onProgress) {
    listener = onProgress;
    try {
      const worker = await getWorker();
      const { PSM } = await import('tesseract.js');
      await worker.setParameters({ tessedit_pageseg_mode: layout === 'line' ? PSM.SINGLE_LINE : PSM.SINGLE_BLOCK });
      const { data } = await worker.recognize(image);
      return tidy(data.text);
    } finally {
      listener = undefined;
    }
  },
};
