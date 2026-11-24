import type { LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';

/**
 * A page of the app. Features register themselves in app/features.ts; the router and the
 * navigation are built from that list, so adding a page never means editing either of them.
 */
export interface AppFeature {
  id: string;
  path: string;
  Page: ComponentType;
  nav?: {
    label: string;
    icon: LucideIcon;
    order: number;
    /** Shows the number of words due for review beside the label. */
    showDueCount?: boolean;
    /** Rendered as the main call to action instead of a plain link. */
    primary?: boolean;
  };
}
