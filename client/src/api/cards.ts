import { http } from '../lib/http';
import type { Card } from '../lib/types';

export interface NewCard {
  captureId: number;
  term: string;
  meaning: string;
  sourceId?: string | null | undefined;
}

export const cardsApi = {
  list: (filter: { captureId?: number } = {}, signal?: AbortSignal) =>
    http.get<{ cards: Card[] }>('/cards', filter, signal).then((r) => r.cards),
  summary: (signal?: AbortSignal) => http.get<{ total: number; due: number }>('/cards/summary', undefined, signal),
  create: (card: NewCard) => http.post<{ card: Card }>('/cards', card).then((r) => r.card),
  update: (id: number, patch: { term?: string; meaning?: string }) => http.patch<{ card: Card }>(`/cards/${id}`, patch).then((r) => r.card),
  remove: (id: number) => http.delete(`/cards/${id}`),
};
