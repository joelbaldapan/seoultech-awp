import { type Coordinates, distanceInMetres } from '../../core/geo.ts';
import type { Card } from '../cards/cards.repository.ts';

export interface QueuedCard extends Card {
  /** Metres from the learner to where the word was found; null when either location is unknown. */
  distanceMetres: number | null;
}

export interface QueueOrdering {
  readonly id: string;
  order(cards: Card[], learner?: Coordinates): QueuedCard[];
}

const withDistance = (card: Card, learner?: Coordinates): QueuedCard => ({
  ...card,
  distanceMetres:
    learner && card.place.lat !== null && card.place.lng !== null
      ? Math.round(distanceInMetres(learner, { lat: card.place.lat, lng: card.place.lng }))
      : null,
});

/** Oldest due first. */
export const dueFirst: QueueOrdering = {
  id: 'due',
  order: (cards, learner) => cards.map((card) => withDistance(card, learner)),
};

/** Words found closest to where the learner is standing come first; unknown places go last. */
export const nearbyFirst: QueueOrdering = {
  id: 'nearby',
  order: (cards, learner) =>
    cards
      .map((card) => withDistance(card, learner))
      .sort((a, b) => (a.distanceMetres ?? Infinity) - (b.distanceMetres ?? Infinity) || a.dueAt.localeCompare(b.dueAt)),
};
