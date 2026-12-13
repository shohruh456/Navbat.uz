import { Module } from '@nestjs/common';
import { AdminController } from './admin/admin.controller';
import { AuthModule } from './auth/auth.module';
import { BookingsController } from './bookings/bookings.controller';
import { BookingsService } from './bookings/bookings.service';
import { BusinessesController } from './businesses/businesses.controller';
import { DashboardController } from './dashboard/dashboard.controller';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health.controller';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [
    BusinessesController,
    BookingsController,
    DashboardController,
    AdminController,
    HealthController,
  ],
  providers: [BookingsService],
})
export class AppModule {}
