import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { BookingEntity, BookingStatus } from './entities/booking.entity';
import { BusinessEntity } from './entities/business.entity';
import { ServiceEntity } from './entities/service.entity';
import { StaffEntity } from './entities/staff.entity';
import { UserEntity, UserRole } from './entities/user.entity';
import { WorkingHourEntity } from './entities/working-hour.entity';

async function seed() {
  const databaseUrl = process.env.DATABASE_URL;
  const ownerPassword = process.env.SEED_OWNER_PASSWORD;
  if (!databaseUrl) throw new Error('DATABASE_URL is required to seed');
  if (!ownerPassword || ownerPassword.length < 16) {
    throw new Error('SEED_OWNER_PASSWORD must contain at least 16 characters');
  }
  const dataSource = new DataSource({
    type: 'postgres',
    url: databaseUrl,
    entities: [
      UserEntity,
      BusinessEntity,
      StaffEntity,
      WorkingHourEntity,
      ServiceEntity,
      BookingEntity,
    ],
    synchronize: false,
  });

  await dataSource.initialize();

  try {
    const userRepo = dataSource.getRepository(UserEntity);
    const businessRepo = dataSource.getRepository(BusinessEntity);
    const staffRepo = dataSource.getRepository(StaffEntity);
    const whRepo = dataSource.getRepository(WorkingHourEntity);
    const serviceRepo = dataSource.getRepository(ServiceEntity);
    const bookingRepo = dataSource.getRepository(BookingEntity);

    let owner = await userRepo.findOne({ where: { email: process.env.SEED_OWNER_EMAIL ?? 'owner@chorsu-barber.uz' } });
    if (!owner) {
      const passwordHash = await bcrypt.hash(ownerPassword, 12);
      owner = await userRepo.save(
        userRepo.create({
          fullName: 'Timur Usmanov',
          email: process.env.SEED_OWNER_EMAIL ?? 'owner@chorsu-barber.uz',
          phone: '+998901234567',
          passwordHash,
          role: UserRole.OWNER,
        }),
      );
    }

    let business = await businessRepo.findOne({ where: { slug: 'chorsu-classic' } });
    if (!business) {
      business = await businessRepo.save(
        businessRepo.create({
          name: 'Chorsu Classic Barbershop',
          slug: 'chorsu-classic',
          address: 'Tashkent, Shaykhontohur district, Beruniy Ave 12',
          phone: '+998901234567',
          timezone: 'Asia/Tashkent',
          ownerId: owner.id,
        }),
      );
    }

    const existingStaff = await staffRepo.find({ where: { businessId: business.id } });
    let azizbek = existingStaff.find((s) => s.name === 'Azizbek Karimov');
    if (!azizbek) {
      const savedStaff = await staffRepo.save([
        staffRepo.create({
          businessId: business.id,
          name: 'Azizbek Karimov',
          specialty: 'Senior Barber В· Fade & Classic',
          avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Azizbek',
          isActive: true,
          slotStepMinutes: 30,
        }),
        staffRepo.create({
          businessId: business.id,
          name: 'Sardor Rakhimov',
          specialty: 'Beard Sculpting & Hot Towel',
          avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Sardor',
          isActive: true,
          slotStepMinutes: 30,
        }),
        staffRepo.create({
          businessId: business.id,
          name: 'Dilshod Tursunov',
          specialty: 'Master Stylist',
          avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Dilshod',
          isActive: true,
          slotStepMinutes: 30,
        }),
      ]);
      azizbek = savedStaff[0];

      for (const member of savedStaff) {
        for (let day = 0; day <= 6; day += 1) {
          const isDayOff =
            (member.name === 'Azizbek Karimov' && day === 1) ||
            (member.name === 'Sardor Rakhimov' && day === 0) ||
            (member.name === 'Dilshod Tursunov' && (day === 1 || day === 2));

          await whRepo.save(
            whRepo.create({
              staffId: member.id,
              dayOfWeek: day,
              startTime: day === 0 ? '10:00' : '09:00',
              endTime: day === 0 ? '18:00' : '19:00',
              breakStart: isDayOff || day === 0 ? null : '13:00',
              breakEnd: isDayOff || day === 0 ? null : '14:00',
              isDayOff,
            }),
          );
        }
      }
    }

    const existingServices = await serviceRepo.find({ where: { businessId: business.id } });
    let comboService = existingServices.find((s) => s.title.includes('Combo'));
    if (existingServices.length === 0) {
      const savedServices = await serviceRepo.save([
        serviceRepo.create({
          businessId: business.id,
          title: 'Classic Haircut (Soch olish)',
          durationMinutes: 30,
          priceUzs: 80000,
          isActive: true,
        }),
        serviceRepo.create({
          businessId: business.id,
          title: 'Beard Trim & Hot Towel (Soqol tekislash)',
          durationMinutes: 30,
          priceUzs: 60000,
          isActive: true,
        }),
        serviceRepo.create({
          businessId: business.id,
          title: 'Haircut + Beard Combo (Kompleks)',
          durationMinutes: 60,
          priceUzs: 130000,
          isActive: true,
        }),
        serviceRepo.create({
          businessId: business.id,
          title: 'VIP Grooming Package',
          durationMinutes: 90,
          priceUzs: 200000,
          isActive: true,
        }),
      ]);
      comboService = savedServices[2];
    }

    if (azizbek && comboService) {
      const existingBooking = await bookingRepo.findOne({
        where: { bookingCode: 'NVB-1001' },
      });
      if (!existingBooking) {
        await bookingRepo.save(
          bookingRepo.create({
            businessId: business.id,
            staffId: azizbek.id,
            serviceId: comboService.id,
            customerName: 'Bobur Mirzayev',
            customerPhone: '+998903334455',
            bookingCode: 'NVB-1001',
            bookingDate: '2026-12-20',
            startTime: '15:00',
            endTime: '16:00',
            status: BookingStatus.CONFIRMED,
          }),
        );
      }
    }

    console.log('Navbat Tashkent seed completed successfully.');
  } finally {
    await dataSource.destroy();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
