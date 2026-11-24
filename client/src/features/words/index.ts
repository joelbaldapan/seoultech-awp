import { BookOpenText } from 'lucide-react';
import { lazy } from 'react';
import type { AppFeature } from '../../app/feature';

export const wordsFeature: AppFeature = {
  id: 'words',
  path: '/words',
  Page: lazy(() => import('./WordsPage').then((module) => ({ default: module.WordsPage }))),
  nav: { label: 'Words', icon: BookOpenText, order: 20 },
};

export const signFeature: AppFeature = {
  id: 'sign',
  path: '/signs/:id',
  Page: lazy(() => import('./SignPage').then((module) => ({ default: module.SignPage }))),
};
