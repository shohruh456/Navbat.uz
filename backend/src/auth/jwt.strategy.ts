import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { NavbatStore } from '../database/navbat-store';

export interface JwtPayload {
  sub: number;
  email: string;
  role: string;
}

const configuredSecret = process.env.JWT_SECRET;
if (process.env.NODE_ENV === 'production' && (!configuredSecret || configuredSecret.length < 32)) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters in production');
}

export const JWT_SECRET =
  configuredSecret ?? 'development-only-secret-change-before-production-32chars';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly store: NavbatStore) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: JWT_SECRET,
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.store.findUserById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('User session is no longer valid');
    }
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
    };
  }
}
