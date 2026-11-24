import { mapFeature } from '../features/map';
import { reviewFeature } from '../features/review';
import { scanFeature } from '../features/scan';
import { signFeature, wordsFeature } from '../features/words';
import type { AppFeature } from './feature';

/** Every signed-in page. Add a feature folder and list it here; routes and navigation follow. */
export const features: readonly AppFeature[] = [mapFeature, wordsFeature, signFeature, scanFeature, reviewFeature];
