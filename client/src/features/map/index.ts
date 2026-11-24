import { Map } from 'lucide-react';
import { lazy } from 'react';
import type { AppFeature } from '../../app/feature';

export const mapFeature: AppFeature = {
  id: 'map',
  path: '/',
  Page: lazy(() => import('./MapPage').then((module) => ({ default: module.MapPage }))),
  nav: { label: 'Map', icon: Map, order: 10 },
};
