import { UserRepository } from './user.repository';
import type { UpdateUserDTO } from './user.types';

export class UserService {
  private readonly repository: UserRepository;
  constructor(repository: UserRepository) {
    this.repository = repository;
  }

  async getProfile(id: string) {
    return this.repository.findById(id);
  }

  async updateProfile(id: string, data: UpdateUserDTO) {
    return this.repository.update(id, data);
  }

  async getPreferences(id: string) {
    const user = await this.repository.findById(id);
    return { botTips: user?.botTips ?? true };
  }

  async updatePreferences(id: string, prefs: { botTips: boolean }) {
    const user = await this.repository.update(id, { botTips: prefs.botTips });
    return { botTips: user.botTips };
  }

  async deleteAccount(id: string) {
    return this.repository.delete(id);
  }
}
