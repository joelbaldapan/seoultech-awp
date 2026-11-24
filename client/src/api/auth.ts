import { http } from '../lib/http';
import type { User } from '../lib/types';

export interface Credentials {
  email: string;
  password: string;
}

export const authApi = {
  me: () => http.get<{ user: User }>('/auth/me').then((r) => r.user),
  login: (credentials: Credentials) => http.post<{ user: User }>('/auth/login', credentials).then((r) => r.user),
  register: (credentials: Credentials) => http.post<{ user: User }>('/auth/register', credentials).then((r) => r.user),
  logout: () => http.post<{ signedOut: true }>('/auth/logout'),
};
