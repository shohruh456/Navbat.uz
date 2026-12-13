import { Global, Module } from '@nestjs/common';
import { NavbatStore } from './navbat-store';

@Global()
@Module({
  providers: [NavbatStore],
  exports: [NavbatStore],
})
export class DatabaseModule {}
