import { ConflictError, UnauthorizedError } from '../../core/http/errors.ts';
import type { PasswordHasher } from './passwordHasher.ts';
import type { User, UserRepository } from './users.repository.ts';

export const INVALID_LOGIN_MESSAGE = 'That email and password do not match an account.';

export class AuthService {
  /** Compared against when the email is unknown, so both failures take the same time. */
  private dummyHash: Promise<string> | undefined;

  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async register(email: string, password: string): Promise<User> {
    if (this.users.findByEmail(email)) {
      throw new ConflictError('An account with this email already exists. Sign in instead.');
    }
    const passwordHash = await this.hasher.hash(password);
    return this.users.create(email, passwordHash);
  }

  async login(email: string, password: string): Promise<User> {
    const user = this.users.findByEmail(email);
    const hash = user?.passwordHash ?? (await this.getDummyHash());
    const matches = await this.hasher.verify(password, hash);
    if (!user || !matches) throw new UnauthorizedError(INVALID_LOGIN_MESSAGE);
    return { id: user.id, email: user.email, createdAt: user.createdAt };
  }

  findUser(id: number): User | undefined {
    return this.users.findById(id);
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= this.hasher.hash('signpost-placeholder-password');
    return this.dummyHash;
  }
}
