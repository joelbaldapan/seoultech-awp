import { http } from '../lib/http';
import type { Card, Coordinates, Grade, ReviewQueue } from '../lib/types';

export const reviewsApi = {
  queue: (learner: Coordinates | undefined, signal?: AbortSignal) =>
    http.get<ReviewQueue>('/reviews/queue', { lat: learner?.lat, lng: learner?.lng, limit: 50 }, signal),
  record: (cardId: number, grade: Grade, learner?: Coordinates) =>
    http.post<{ card: Card }>('/reviews', { cardId, grade, lat: learner?.lat, lng: learner?.lng }),
};
