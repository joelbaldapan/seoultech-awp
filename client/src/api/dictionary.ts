import { http } from '../lib/http';
import type { Analysis, DictionaryStatus } from '../lib/types';

export const dictionaryApi = {
  status: () => http.get<DictionaryStatus>('/dictionary/status'),
  analyze: (text: string) => http.post<Analysis>('/dictionary/analyze', { text }),
};
