import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { StaffSlotsModule } from './staff-slots/staff-slots.module.js';

@Module({
  imports: [StaffSlotsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
