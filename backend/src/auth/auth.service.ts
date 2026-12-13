import {
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UserRole } from '../database/entities';
import { NavbatStore, StoreUser } from '../database/navbat-store';
import { LoginDto, RegisterDto } from './auth.dto';

const DUMMY_BCRYPT_HASH =
  '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 5 * 60 * 1000;

@Injectable()
export class AuthService {
  private readonly failedAttempts = new Map<
    string,
    { count: number; lockedUntil: number | null }
  >();

  constructor(
    private readonly store: NavbatStore,
    private readonly jwtService: JwtService,
  ) {}

  private toPublicUser(user: StoreUser) {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
    };
  }

  async register(dto: RegisterDto) {
    const passwordHash = await bcrypt.hash(dto.password, 12);
    // Public registration always assigns CLIENT role to prevent privilege escalation
    const user = await this.store.createUser({
      fullName: dto.fullName.trim(),
      email: dto.email.trim().toLowerCase(),
      phone: dto.phone ?? null,
      passwordHash,
      role: UserRole.CLIENT,
    });

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      accessToken,
      user: this.toPublicUser(user),
    };
  }

  async login(dto: LoginDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const record = this.failedAttempts.get(normalizedEmail);
    const now = Date.now();

    if (record?.lockedUntil && record.lockedUntil > now) {
      throw new HttpException(
        'Too many failed login attempts. Please try again in a few minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.store.findUserByEmail(normalizedEmail);
    // Always run bcrypt.compare to keep login response timing uniform
    const valid = await bcrypt.compare(
      dto.password,
      user ? user.passwordHash : DUMMY_BCRYPT_HASH,
    );

    if (!user || !valid) {
      const nextCount = (record?.lockedUntil && record.lockedUntil <= now ? 0 : record?.count ?? 0) + 1;
      this.failedAttempts.set(normalizedEmail, {
        count: nextCount,
        lockedUntil: nextCount >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_WINDOW_MS : null,
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    this.failedAttempts.delete(normalizedEmail);

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      accessToken,
      user: this.toPublicUser(user),
    };
  }

  async me(userId: number) {
    const user = await this.store.findUserById(userId);
    if (!user) {
      throw new UnauthorizedException();
    }
    return this.toPublicUser(user);
  }
}
