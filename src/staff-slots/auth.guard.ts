import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

export interface AuthUser {
  id: number;
  role: 'owner' | 'staff' | 'customer';
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export const ROLES_KEY = 'roles';
export const Roles = (...roles: AuthUser['role'][]) => SetMetadata(ROLES_KEY, roles);

/**
 * This sample API has no JWT verifier, so mock identities are development-only.
 * Public booking routes remain available without authentication.
 */
@Injectable()
export class MockAuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const { method, route } = request;
    const isPublicBookingRoute =
      (method === 'GET' && (route?.path === '/' || route?.path === '/:id/slots')) ||
      (method === 'POST' && route?.path === '/:id/bookings');
    if (isPublicBookingRoute) return true;

    const mockEnabled = process.env.AUTH_MOCK === 'true' && process.env.NODE_ENV !== 'production';
    if (!mockEnabled) {
      throw new UnauthorizedException('Authentication is not configured for this API');
    }

    if (request.headers.authorization) {
      throw new UnauthorizedException('Bearer authentication is not configured for this API');
    }

    if (!request.user) {
      const mockRoleHeader = request.headers['x-mock-role'];
      const role: AuthUser['role'] =
        mockRoleHeader === 'customer' || mockRoleHeader === 'staff' || mockRoleHeader === 'owner'
          ? mockRoleHeader
          : 'owner';
      request.user = { id: 1, role };
    }

    const requiredRoles = this.reflector.getAllAndOverride<AuthUser['role'][] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (requiredRoles && requiredRoles.length > 0 && !requiredRoles.includes(request.user.role)) {
      throw new ForbiddenException('You do not have permission to perform this action');
    }

    return true;
  }
}
