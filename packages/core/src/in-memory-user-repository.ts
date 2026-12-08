import type { User } from '@personalkanban/shared';
import type { UserRepository } from './user-repository';

export class InMemoryUserRepository implements UserRepository {
  private user: User | undefined;

  get(): Promise<User | undefined> {
    return Promise.resolve(this.user === undefined ? undefined : { ...this.user });
  }

  save(user: User): Promise<void> {
    this.user = { ...user };
    return Promise.resolve();
  }
}
