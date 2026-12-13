import { HttpException, HttpStatus, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '../database/entities';
import { NavbatStore } from '../database/navbat-store';
import { AuthService } from './auth.service';

describe('AuthService security', () => {
  let store: NavbatStore;
  let authService: AuthService;

  beforeEach(async () => {
    delete process.env.DATABASE_URL;
    store = new NavbatStore();
    await store.onModuleInit();
    const jwt = new JwtService({ secret: 'test-secret-key-at-least-32-chars-long' });
    authService = new AuthService(store, jwt);
  });

  afterEach(async () => {
    await store.onModuleDestroy();
  });

  it('always assigns CLIENT role on public registration', async () => {
    const res = await authService.register({
      fullName: 'New User',
      email: 'newclient@example.uz',
      password: 'StrongPassword#2026',
    });
    expect(res.user.role).toBe(UserRole.CLIENT);
  });

  it('locks login after 5 consecutive failed attempts (429)', async () => {
    const email = 'akmal@ustoz.uz';
    for (let i = 0; i < 5; i += 1) {
      await expect(
        authService.login({ email, password: 'wrong-password' }),
      ).rejects.toThrow(UnauthorizedException);
    }

    try {
      await authService.login({ email, password: 'Ustoz#Own7k26!' });
      throw new Error('Expected rate limit exception');
    } catch (err) {
      expect(err).toBeInstanceOf(HttpException);
      expect((err as HttpException).getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    }
  });
});
