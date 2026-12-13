import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { NavbatStore } from '../database/navbat-store';

@Controller('api/businesses')
export class BusinessesController {
  constructor(private readonly store: NavbatStore) {}

  @Get()
  listAll() {
    return this.store.listBusinesses();
  }

  @Get(':slug')
  async getBySlug(@Param('slug') slug: string) {
    const business = await this.store.findBusinessBySlug(slug);
    if (!business) {
      throw new NotFoundException(`Business "${slug}" was not found`);
    }

    const [staff, services] = await Promise.all([
      this.store.listStaffByBusiness(business.id, true),
      this.store.listServicesByBusiness(business.id, true),
    ]);

    return {
      business,
      staff,
      services,
    };
  }
}
