import { mapFeature } from '../features/map';
import type { AppFeature } from './feature';

/** Every signed-in page. Add a feature folder and list it here; routes and navigation follow. */
export const features: readonly AppFeature[] = [mapFeature];
