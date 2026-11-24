import { Camera } from 'lucide-react';
import { lazy } from 'react';
import type { AppFeature } from '../../app/feature';

export const scanFeature: AppFeature = {
  id: 'scan',
  path: '/scan',
  Page: lazy(() => import('./ScanPage').then((module) => ({ default: module.ScanPage }))),
  nav: { label: 'Scan a sign', icon: Camera, order: 25, primary: true },
};
