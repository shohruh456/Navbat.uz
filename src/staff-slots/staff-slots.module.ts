import { Module } from '@nestjs/common';
import { MockAuthGuard } from './auth.guard.js';
import { StaffSlotsController } from './staff-slots.controller.js';
import { StaffSlotsRepository } from './staff-slots.repository.js';
import { StaffSlotsService } from './staff-slots.service.js';

@Module({
  controllers: [StaffSlotsController],
  providers: [StaffSlotsRepository, StaffSlotsService, MockAuthGuard],
  exports: [StaffSlotsService],
})
export class StaffSlotsModule {}
