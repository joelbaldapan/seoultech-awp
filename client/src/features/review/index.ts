import { Repeat } from 'lucide-react';
import { lazy } from 'react';
import type { AppFeature } from '../../app/feature';

export const reviewFeature: AppFeature = {
  id: 'review',
  path: '/review',
  Page: lazy(() => import('./ReviewPage').then((module) => ({ default: module.ReviewPage }))),
  nav: { label: 'Review', icon: Repeat, order: 30, showDueCount: true },
};
