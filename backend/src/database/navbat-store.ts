import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import {
  BookingEntity,
  BookingStatus,
  BusinessEntity,
  ServiceEntity,
  StaffEntity,
  UserEntity,
  UserRole,
  WorkingHourEntity,
} from './entities';
import {
  formatMinutesToTime,
  parseTimeToMinutes,
} from '../common/utils/slot-calculator';

const DEMO_STAFF_NAMES: Record<number, { name: string; specialty: string }> = {
  1: { name: 'Шохрух Юлдашев', specialty: 'Топ-барбер · Fade & Classic' },
  2: { name: 'Жамшид Кодиров', specialty: 'Борода и королевское бритьё' },
  3: { name: 'Бекзод Рахимов', specialty: 'Мастер-стилист' },
  4: { name: 'Мадина Азимова', specialty: 'Топ-стилист и визажист' },
  5: { name: 'Севара Нурматова', specialty: 'Ногтевой мастер' },
  6: { name: 'Жавлон Саидов', specialty: 'Стоматолог-терапевт' },
  7: { name: 'Гульнора Тошева', specialty: 'Стоматолог-ортодонт' },
  8: { name: 'Дилрух Мирзаева', specialty: 'Массажист' },
  9: { name: 'Фаррух Хасанов', specialty: 'Спортивный массажист' },
};

const DEMO_SERVICE_NAMES: Record<number, string> = {
  1: 'Мужская стрижка',
  2: 'Оформление бороды',
  3: 'Стрижка + борода',
  4: 'VIP-уход и укладка',
  5: 'Маникюр + гель-лак',
  6: 'Вечерняя укладка',
  7: 'Косметика и уход за лицом',
  8: 'Педикюр и SPA-уход',
  9: 'Консультация стоматолога',
  10: 'Профессиональная чистка',
  11: 'Отбеливание зубов',
  12: 'Классический массаж',
  13: 'Спортивное восстановление',
  14: 'Массаж спины и шеи',
};

export interface StoreUser {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
}

export interface StoreBusiness {
  id: number;
  name: string;
  slug: string;
  address: string;
  phone: string;
  timezone: string;
  ownerId: number;
}

export interface StoreStaff {
  id: number;
  businessId: number;
  name: string;
  specialty: string;
  avatarUrl: string | null;
  isActive: boolean;
  slotStepMinutes: number;
}

export interface StoreWorkingHour {
  id: number;
  staffId: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  breakStart: string | null;
  breakEnd: string | null;
  isDayOff: boolean;
}

export interface StoreService {
  id: number;
  businessId: number;
  title: string;
  durationMinutes: number;
  priceUzs: number;
  isActive: boolean;
}

export interface StoreBooking {
  id: number;
  businessId: number;
  staffId: number;
  serviceId: number;
  customerName: string;
  customerPhone: string;
  bookingCode: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  status: BookingStatus;
  createdAt: Date;
}

export interface EnrichedBooking extends StoreBooking {
  staffName: string;
  serviceTitle: string;
  priceUzs: number;
  durationMinutes: number;
}

/**
 * Unified persistence layer for Navbat.
 * Uses PostgreSQL via TypeORM when DATABASE_URL is configured; otherwise initializes
 * a realistic Tashkent in-memory store so the MVP can run and be tested immediately.
 */
@Injectable()
export class NavbatStore implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NavbatStore.name);
  private dataSource: DataSource | null = null;

  private users: StoreUser[] = [];
  private businesses: StoreBusiness[] = [];
  private staff: StoreStaff[] = [];
  private workingHours: StoreWorkingHour[] = [];
  private services: StoreService[] = [];
  private bookings: StoreBooking[] = [];
  private nextIds = {
    user: 1,
    business: 1,
    staff: 1,
    workingHour: 1,
    service: 1,
    booking: 1,
  };

  async onModuleInit(): Promise<void> {
    const dbUrl = process.env.DATABASE_URL?.trim();
    if (dbUrl) {
      this.dataSource = new DataSource({
        type: 'postgres',
        url: dbUrl,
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
      await this.dataSource.initialize();
      this.logger.log('Connected to PostgreSQL via TypeORM');
      return;
    }

    if (process.env.NODE_ENV === 'production') {
      throw new Error('DATABASE_URL is required in production');
    }

    await this.seedInMemory();
    this.logger.log('DATABASE_URL not set; running with seeded Tashkent in-memory store');
  }

  async onModuleDestroy(): Promise<void> {
    if (this.dataSource?.isInitialized) {
      await this.dataSource.destroy();
    }
  }

  private async seedInMemory(): Promise<void> {
    const ownerPass = process.env.SEED_OWNER_PASSWORD ?? 'Ustoz#Own7k26!';
    const adminPass = process.env.SEED_ADMIN_PASSWORD ?? 'Navbat#Adm9x26!';
    const [ownerHash, adminHash] = await Promise.all([
      bcrypt.hash(ownerPass, 12),
      bcrypt.hash(adminPass, 12),
    ]);

    this.users = [
      {
        id: 1,
        fullName: 'Акмал Мирзаев',
        email: process.env.SEED_OWNER_EMAIL ?? 'akmal@ustoz.uz',
        phone: '+998901234567',
        passwordHash: ownerHash,
        role: UserRole.OWNER,
        createdAt: new Date(),
      },
      {
        id: 2,
        fullName: 'Шохрух Юлдашев',
        email: 'shoxrux@ustoz.uz',
        phone: '+998901112233',
        passwordHash: ownerHash,
        role: UserRole.STAFF,
        createdAt: new Date(),
      },
      {
        id: 3,
        fullName: 'Шерзод Каримов',
        email: process.env.SEED_ADMIN_EMAIL ?? 'control@navbat.uz',
        phone: '+998909990001',
        passwordHash: adminHash,
        role: UserRole.ADMIN,
        createdAt: new Date(),
      },
    ];

    this.businesses = [
      {
        id: 1,
        name: 'Ustoz Barbershop',
        slug: 'ustoz-barber',
        address: 'РўР°С€РєРµРЅС‚, РњРёСЂР·Рѕ-РЈР»СѓРіР±РµРєСЃРєРёР№ СЂ-РЅ, Р‘СѓСЋРє РРїР°Рє Р™СѓР»Рё, 45',
        phone: '+998901234567',
        timezone: 'Asia/Tashkent',
        ownerId: 1,
      },
      {
        id: 2,
        name: 'РЎР°Р»РѕРЅ В«РњР°СЂРІР°СЂРёРґВ»',
        slug: 'marvarid-salon',
        address: 'РўР°С€РєРµРЅС‚, РњРёСЂР°Р±Р°РґСЃРєРёР№ СЂ-РЅ, СѓР». РўР°СЂР°СЃР° РЁРµРІС‡РµРЅРєРѕ, 24',
        phone: '+998905554433',
        timezone: 'Asia/Tashkent',
        ownerId: 3,
      },
      {
        id: 3,
        name: 'Nur Dental',
        slug: 'nur-dental',
        address: 'Ташкент, Чиланзарский район, Чиланзар 18',
        phone: '+998935556677',
        timezone: 'Asia/Tashkent',
        ownerId: 1,
      },
      {
        id: 4,
        name: 'Shifo Massage',
        slug: 'shifo-massage',
        address: 'Ташкент, Юнусабадский район, Тахтапуль 10',
        phone: '+998997778899',
        timezone: 'Asia/Tashkent',
        ownerId: 1,
      },
    ];

    this.staff = [
      {
        id: 1,
        businessId: 1,
        name: 'РЁРѕС…СЂСѓС… Р®Р»РґР°С€РµРІ',
        specialty: 'РўРѕРї-Р±Р°СЂР±РµСЂ В· Fade & Classic',
        avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Shoxrux',
        isActive: true,
        slotStepMinutes: 30,
      },
      {
        id: 2,
        businessId: 1,
        name: 'Р–Р°РјС€РёРґ РљРѕРґРёСЂРѕРІ',
        specialty: 'Р‘РѕСЂРѕРґР° Рё РєРѕСЂРѕР»РµРІСЃРєРѕРµ Р±СЂРёС‚СЊС‘',
        avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Jamshid',
        isActive: true,
        slotStepMinutes: 30,
      },
      {
        id: 3,
        businessId: 1,
        name: 'Р‘РµРєР·РѕРґ Р Р°С…РёРјРѕРІ',
        specialty: 'РњР°СЃС‚РµСЂ-СЃС‚РёР»РёСЃС‚',
        avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Bekzod',
        isActive: true,
        slotStepMinutes: 30,
      },
      {
        id: 4,
        businessId: 2,
        name: 'РњР°РґРёРЅР° РђР·РёРјРѕРІР°',
        specialty: 'РўРѕРї-СЃС‚РёР»РёСЃС‚ Рё РІРёР·Р°Р¶РёСЃС‚',
        avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Madina',
        isActive: true,
        slotStepMinutes: 30,
      },
      {
        id: 5,
        businessId: 2,
        name: 'Севара Нурматова',
        specialty: 'Ногтевой мастер',
        avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Sevara',
        isActive: true,
        slotStepMinutes: 30,
      },
      {
        id: 6,
        businessId: 3,
        name: 'Жавлон Саидов',
        specialty: 'Стоматолог-терапевт',
        avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Javlon',
        isActive: true,
        slotStepMinutes: 30,
      },
      {
        id: 7,
        businessId: 3,
        name: 'Гульнора Тошева',
        specialty: 'Стоматолог-ортодонт',
        avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Gulnora',
        isActive: true,
        slotStepMinutes: 30,
      },
      {
        id: 8,
        businessId: 4,
        name: 'Дилрух Мирзаева',
        specialty: 'Массажист',
        avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Dilrukh',
        isActive: true,
        slotStepMinutes: 30,
      },
      {
        id: 9,
        businessId: 4,
        name: 'Фаррух Хасанов',
        specialty: 'Спортивный массажист',
        avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Farrukh',
        isActive: true,
        slotStepMinutes: 30,
      },
    ];

    let whId = 1;
    this.workingHours = [];
    for (const member of this.staff) {
      for (let day = 0; day <= 6; day += 1) {
        const isDayOff =
          (member.id === 1 && day === 1) ||
          (member.id === 2 && day === 0) ||
          (member.id === 3 && (day === 1 || day === 2));

        this.workingHours.push({
          id: whId++,
          staffId: member.id,
          dayOfWeek: day,
          startTime: day === 0 ? '10:00' : '09:00',
          endTime: day === 0 ? '18:00' : '19:00',
          breakStart: isDayOff || day === 0 ? null : '13:00',
          breakEnd: isDayOff || day === 0 ? null : '14:00',
          isDayOff,
        });
      }
    }

    this.services = [
      {
        id: 1,
        businessId: 1,
        title: 'РњСѓР¶СЃРєР°СЏ СЃС‚СЂРёР¶РєР°',
        durationMinutes: 30,
        priceUzs: 80000,
        isActive: true,
      },
      {
        id: 2,
        businessId: 1,
        title: 'РћС„РѕСЂРјР»РµРЅРёРµ Р±РѕСЂРѕРґС‹',
        durationMinutes: 30,
        priceUzs: 60000,
        isActive: true,
      },
      {
        id: 3,
        businessId: 1,
        title: 'РЎС‚СЂРёР¶РєР° + Р±РѕСЂРѕРґР° (РљРѕРјРїР»РµРєСЃ)',
        durationMinutes: 60,
        priceUzs: 130000,
        isActive: true,
      },
      {
        id: 4,
        businessId: 1,
        title: 'VIP-СѓС…РѕРґ Рё СѓРєР»Р°РґРєР°',
        durationMinutes: 90,
        priceUzs: 200000,
        isActive: true,
      },
      {
        id: 5,
        businessId: 2,
        title: 'РњР°РЅРёРєСЋСЂ + РіРµР»СЊ-Р»Р°Рє',
        durationMinutes: 60,
        priceUzs: 160000,
        isActive: true,
      },
      {
        id: 6,
        businessId: 2,
        title: 'Р’РµС‡РµСЂРЅСЏСЏ СѓРєР»Р°РґРєР°',
        durationMinutes: 45,
        priceUzs: 140000,
        isActive: true,
      },
      {
        id: 7,
        businessId: 2,
        title: 'Косметика и уход за лицом',
        durationMinutes: 75,
        priceUzs: 220000,
        isActive: true,
      },
      {
        id: 8,
        businessId: 2,
        title: 'Педикюр и SPA-уход',
        durationMinutes: 60,
        priceUzs: 190000,
        isActive: true,
      },
      {
        id: 9,
        businessId: 3,
        title: 'Консультация стоматолога',
        durationMinutes: 30,
        priceUzs: 100000,
        isActive: true,
      },
      {
        id: 10,
        businessId: 3,
        title: 'Профессиональная чистка',
        durationMinutes: 60,
        priceUzs: 350000,
        isActive: true,
      },
      {
        id: 11,
        businessId: 3,
        title: 'Отбеливание зубов',
        durationMinutes: 90,
        priceUzs: 900000,
        isActive: true,
      },
      {
        id: 12,
        businessId: 4,
        title: 'Классический массаж',
        durationMinutes: 60,
        priceUzs: 180000,
        isActive: true,
      },
      {
        id: 13,
        businessId: 4,
        title: 'Спортивное восстановление',
        durationMinutes: 75,
        priceUzs: 260000,
        isActive: true,
      },
      {
        id: 14,
        businessId: 4,
        title: 'Массаж спины и шеи',
        durationMinutes: 45,
        priceUzs: 140000,
        isActive: true,
      },
    ];

    const todayTashkent = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tashkent',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

    this.bookings = [
      {
        id: 1,
        businessId: 1,
        staffId: 1,
        serviceId: 1,
        customerName: 'Bobur Mirzayev',
        customerPhone: '+998903334455',
        bookingCode: 'NVB-1001',
        bookingDate: '2026-12-20',
        startTime: '11:30',
        endTime: '12:00',
        status: BookingStatus.CONFIRMED,
        createdAt: new Date(),
      },
      {
        id: 2,
        businessId: 1,
        staffId: 1,
        serviceId: 3,
        customerName: 'Jasur Alimov',
        customerPhone: '+998907778899',
        bookingCode: 'NVB-1002',
        bookingDate: '2026-12-20',
        startTime: '15:00',
        endTime: '16:00',
        status: BookingStatus.PENDING,
        createdAt: new Date(),
      },
      {
        id: 3,
        businessId: 1,
        staffId: 2,
        serviceId: 3,
        customerName: 'Otabek Saidov',
        customerPhone: '+998935551122',
        bookingCode: 'NVB-1003',
        bookingDate: todayTashkent,
        startTime: '17:00',
        endTime: '18:00',
        status: BookingStatus.CONFIRMED,
        createdAt: new Date(),
      },
      {
        id: 4,
        businessId: 2,
        staffId: 4,
        serviceId: 5,
        customerName: 'РќРёР»СѓС„Р°СЂ Р Р°С…РёРјРѕРІР°',
        customerPhone: '+998904442211',
        bookingCode: 'NVB-1004',
        bookingDate: todayTashkent,
        startTime: '14:00',
        endTime: '15:00',
        status: BookingStatus.CONFIRMED,
        createdAt: new Date(),
      },
    ];

    this.nextIds = {
      user: 4,
      business: 3,
      staff: 5,
      workingHour: whId,
      service: 7,
      booking: 5,
    };
  }

  // --- Users ---
  async findUserByEmail(email: string): Promise<StoreUser | null> {
    if (this.dataSource) {
      return this.dataSource.getRepository(UserEntity).findOne({ where: { email } });
    }
    return this.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null;
  }

  async findUserById(id: number): Promise<StoreUser | null> {
    if (this.dataSource) {
      return this.dataSource.getRepository(UserEntity).findOne({ where: { id } });
    }
    return this.users.find((u) => u.id === id) ?? null;
  }

  async createUser(input: {
    fullName: string;
    email: string;
    phone: string | null;
    passwordHash: string;
    role: UserRole;
  }): Promise<StoreUser> {
    if (this.dataSource) {
      try {
        const repo = this.dataSource.getRepository(UserEntity);
        return await repo.save(repo.create(input));
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code === '23505') {
          throw new ConflictException('Email is already registered');
        }
        throw err;
      }
    }

    if (this.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) {
      throw new ConflictException('Email is already registered');
    }
    const created: StoreUser = {
      id: this.nextIds.user++,
      ...input,
      createdAt: new Date(),
    };
    this.users.push(created);
    return created;
  }

  // --- Businesses ---
  async listBusinesses(): Promise<StoreBusiness[]> {
    if (this.dataSource) {
      return this.dataSource.getRepository(BusinessEntity).find({ order: { id: 'ASC' } });
    }
    return this.businesses;
  }

  async findBusinessBySlug(slug: string): Promise<StoreBusiness | null> {
    if (this.dataSource) {
      return this.dataSource.getRepository(BusinessEntity).findOne({ where: { slug } });
    }
    const business = this.businesses.find((b) => b.slug === slug) ?? null;
    if (!business) return null;
    const names: Record<string, { name: string; address: string }> = {
      'ustoz-barber': { name: 'Ustoz Barbershop', address: 'Ташкент, Мирзо-Улугбекский район, Буюк Ипак Йули, 45' },
      'marvarid-salon': { name: 'Салон «Марварид»', address: 'Ташкент, Мирободский район, улица Тараса Шевченко, 24' },
      'nur-dental': { name: 'Nur Dental', address: 'Ташкент, Чиланзарский район, Чиланзар 18' },
      'shifo-massage': { name: 'Shifo Massage', address: 'Ташкент, Юнусабадский район, Тахтапуль 10' },
    };
    return { ...business, ...names[slug] };
  }

  async findBusinessByOwnerId(ownerId: number): Promise<StoreBusiness | null> {
    if (this.dataSource) {
      return this.dataSource.getRepository(BusinessEntity).findOne({ where: { ownerId } });
    }
    return this.businesses.find((b) => b.ownerId === ownerId) ?? this.businesses[0] ?? null;
  }

  async findBusinessById(id: number): Promise<StoreBusiness | null> {
    if (this.dataSource) {
      return this.dataSource.getRepository(BusinessEntity).findOne({ where: { id } });
    }
    const business = this.businesses.find((b) => b.id === id) ?? null;
    if (!business) return null;
    const names: Record<number, { name: string; address: string }> = {
      1: { name: 'Ustoz Barbershop', address: 'Ташкент, Мирзо-Улугбекский район, Буюк Ипак Йули, 45' },
      2: { name: 'Салон «Марварид»', address: 'Ташкент, Мирободский район, улица Тараса Шевченко, 24' },
      3: { name: 'Nur Dental', address: 'Ташкент, Чиланзарский район, Чиланзар 18' },
      4: { name: 'Shifo Massage', address: 'Ташкент, Юнусабадский район, Тахтапуль 10' },
    };
    return { ...business, ...(names[id] ?? {}) };
  }

  // --- Staff ---
  async listStaffByBusiness(businessId: number, activeOnly = true): Promise<StoreStaff[]> {
    if (this.dataSource) {
      const where = activeOnly ? { businessId, isActive: true } : { businessId };
      return this.dataSource.getRepository(StaffEntity).find({
        where,
        order: { id: 'ASC' },
      });
    }
    return this.staff.filter(
      (s) => s.businessId === businessId && (!activeOnly || s.isActive),
    ).map((member) => ({
      ...member,
      ...(DEMO_STAFF_NAMES[member.id] ?? {}),
    }));
  }

  async findStaffById(id: number): Promise<StoreStaff | null> {
    if (this.dataSource) {
      return this.dataSource.getRepository(StaffEntity).findOne({ where: { id } });
    }
    const member = this.staff.find((s) => s.id === id) ?? null;
    return member
      ? { ...member, ...(DEMO_STAFF_NAMES[member.id] ?? {}) }
      : null;
  }

  async createStaff(input: Omit<StoreStaff, 'id'>): Promise<StoreStaff> {
    if (this.dataSource) {
      return this.dataSource.transaction(async (manager) => {
        const staffRepo = manager.getRepository(StaffEntity);
        const whRepo = manager.getRepository(WorkingHourEntity);
        const saved = await staffRepo.save(staffRepo.create(input));
        for (let day = 0; day <= 6; day += 1) {
          await whRepo.save(
            whRepo.create({
              staffId: saved.id,
              dayOfWeek: day,
              startTime: '09:00',
              endTime: '18:00',
              breakStart: '13:00',
              breakEnd: '14:00',
              isDayOff: day === 0,
            }),
          );
        }
        return saved;
      });
    }

    const created: StoreStaff = { id: this.nextIds.staff++, ...input };
    this.staff.push(created);
    for (let day = 0; day <= 6; day += 1) {
      this.workingHours.push({
        id: this.nextIds.workingHour++,
        staffId: created.id,
        dayOfWeek: day,
        startTime: '09:00',
        endTime: '18:00',
        breakStart: '13:00',
        breakEnd: '14:00',
        isDayOff: day === 0,
      });
    }
    return created;
  }

  async updateStaff(
    id: number,
    businessId: number,
    changes: Partial<Omit<StoreStaff, 'id' | 'businessId'>>,
  ): Promise<StoreStaff> {
    if (this.dataSource) {
      const repo = this.dataSource.getRepository(StaffEntity);
      const res = await repo.update({ id, businessId }, changes);
      if (!res.affected) {
        throw new NotFoundException(`Staff #${id} not found`);
      }
      const updated = await repo.findOne({ where: { id, businessId } });
      if (!updated) throw new NotFoundException(`Staff #${id} not found`);
      return updated;
    }

    const idx = this.staff.findIndex((s) => s.id === id && s.businessId === businessId);
    if (idx === -1) throw new NotFoundException(`Staff #${id} not found`);
    this.staff[idx] = { ...this.staff[idx], ...changes };
    return this.staff[idx];
  }

  async deleteStaff(id: number, businessId: number): Promise<void> {
    if (this.dataSource) {
      const res = await this.dataSource.getRepository(StaffEntity).delete({ id, businessId });
      if (!res.affected) throw new NotFoundException(`Staff #${id} not found`);
      return;
    }
    const idx = this.staff.findIndex((s) => s.id === id && s.businessId === businessId);
    if (idx === -1) throw new NotFoundException(`Staff #${id} not found`);
    this.staff.splice(idx, 1);
    this.workingHours = this.workingHours.filter((w) => w.staffId !== id);
  }

  // --- Working Hours ---
  async getWorkingHoursForStaff(staffId: number): Promise<StoreWorkingHour[]> {
    if (this.dataSource) {
      return this.dataSource.getRepository(WorkingHourEntity).find({
        where: { staffId },
        order: { dayOfWeek: 'ASC' },
      });
    }
    return this.workingHours
      .filter((w) => w.staffId === staffId)
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek);
  }

  async getWorkingHourForWeekday(
    staffId: number,
    dayOfWeek: number,
  ): Promise<StoreWorkingHour | null> {
    if (this.dataSource) {
      return this.dataSource
        .getRepository(WorkingHourEntity)
        .findOne({ where: { staffId, dayOfWeek } });
    }
    return (
      this.workingHours.find(
        (w) => w.staffId === staffId && w.dayOfWeek === dayOfWeek,
      ) ?? null
    );
  }

  async upsertWorkingHours(
    staffId: number,
    entries: Array<Omit<StoreWorkingHour, 'id' | 'staffId'>>,
  ): Promise<StoreWorkingHour[]> {
    if (this.dataSource) {
      return this.dataSource.transaction(async (manager) => {
        const repo = manager.getRepository(WorkingHourEntity);
        for (const entry of entries) {
          await repo.upsert(
            { staffId, ...entry },
            { conflictPaths: ['staffId', 'dayOfWeek'] },
          );
        }
        return repo.find({ where: { staffId }, order: { dayOfWeek: 'ASC' } });
      });
    }

    for (const entry of entries) {
      const existing = this.workingHours.find(
        (w) => w.staffId === staffId && w.dayOfWeek === entry.dayOfWeek,
      );
      if (existing) {
        Object.assign(existing, entry);
      } else {
        this.workingHours.push({
          id: this.nextIds.workingHour++,
          staffId,
          ...entry,
        });
      }
    }
    return this.getWorkingHoursForStaff(staffId);
  }

  // --- Services ---
  async listServicesByBusiness(businessId: number, activeOnly = true): Promise<StoreService[]> {
    if (this.dataSource) {
      const where = activeOnly ? { businessId, isActive: true } : { businessId };
      return this.dataSource.getRepository(ServiceEntity).find({
        where,
        order: { id: 'ASC' },
      });
    }
    return this.services
      .filter((s) => s.businessId === businessId && (!activeOnly || s.isActive))
      .map((service) => ({
        ...service,
        title: DEMO_SERVICE_NAMES[service.id] ?? service.title,
      }));
  }

  async findServiceById(id: number): Promise<StoreService | null> {
    if (this.dataSource) {
      return this.dataSource.getRepository(ServiceEntity).findOne({ where: { id } });
    }
    const service = this.services.find((s) => s.id === id) ?? null;
    return service
      ? { ...service, title: DEMO_SERVICE_NAMES[service.id] ?? service.title }
      : null;
  }

  async createService(input: Omit<StoreService, 'id'>): Promise<StoreService> {
    if (this.dataSource) {
      const repo = this.dataSource.getRepository(ServiceEntity);
      return repo.save(repo.create(input));
    }
    const created: StoreService = { id: this.nextIds.service++, ...input };
    this.services.push(created);
    return created;
  }

  async updateService(
    id: number,
    businessId: number,
    changes: Partial<Omit<StoreService, 'id' | 'businessId'>>,
  ): Promise<StoreService> {
    if (this.dataSource) {
      const repo = this.dataSource.getRepository(ServiceEntity);
      const res = await repo.update({ id, businessId }, changes);
      if (!res.affected) throw new NotFoundException(`Service #${id} not found`);
      const updated = await repo.findOne({ where: { id, businessId } });
      if (!updated) throw new NotFoundException(`Service #${id} not found`);
      return updated;
    }

    const idx = this.services.findIndex((s) => s.id === id && s.businessId === businessId);
    if (idx === -1) throw new NotFoundException(`Service #${id} not found`);
    this.services[idx] = { ...this.services[idx], ...changes };
    return this.services[idx];
  }

  async deleteService(id: number, businessId: number): Promise<void> {
    if (this.dataSource) {
      const res = await this.dataSource.getRepository(ServiceEntity).delete({ id, businessId });
      if (!res.affected) throw new NotFoundException(`Service #${id} not found`);
      return;
    }
    const idx = this.services.findIndex((s) => s.id === id && s.businessId === businessId);
    if (idx === -1) throw new NotFoundException(`Service #${id} not found`);
    this.services.splice(idx, 1);
  }

  // --- Bookings ---
  async getBookingsForStaffDate(staffId: number, bookingDate: string): Promise<StoreBooking[]> {
    if (this.dataSource) {
      return this.dataSource.getRepository(BookingEntity).find({
        where: { staffId, bookingDate },
        order: { startTime: 'ASC' },
      });
    }
    return this.bookings
      .filter((b) => b.staffId === staffId && b.bookingDate === bookingDate)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }

  async createBookingTransactional(input: {
    businessId: number;
    staffId: number;
    serviceId: number;
    customerName: string;
    customerPhone: string;
    bookingDate: string;
    startTime: string;
    durationMinutes: number;
  }): Promise<StoreBooking> {
    const startMin = parseTimeToMinutes(input.startTime);
    const endTime = formatMinutesToTime(startMin + input.durationMinutes);
    const bookingCode = `NVB-${Math.floor(1000 + Math.random() * 9000)}`;

    if (this.dataSource) {
      try {
        return await this.dataSource.transaction(async (manager) => {
          // Lock existing rows for that staff & date to prevent concurrent overlap races
          const existing = await manager
            .getRepository(BookingEntity)
            .createQueryBuilder('b')
            .setLock('pessimistic_write')
            .where('b.staff_id = :staffId', { staffId: input.staffId })
            .andWhere('b.booking_date = :bookingDate', { bookingDate: input.bookingDate })
            .andWhere('b.status IN (:...statuses)', {
              statuses: [BookingStatus.PENDING, BookingStatus.CONFIRMED],
            })
            .getMany();

          const reqEndMin = startMin + input.durationMinutes;
          const overlaps = existing.some((b) => {
            const bStart = parseTimeToMinutes(b.startTime);
            const bEnd = parseTimeToMinutes(b.endTime);
            return startMin < bEnd && reqEndMin > bStart;
          });

          if (overlaps) {
            throw new ConflictException(
              `Slot ${input.startTime} on ${input.bookingDate} was just booked`,
            );
          }

          const repo = manager.getRepository(BookingEntity);
          return repo.save(
            repo.create({
              businessId: input.businessId,
              staffId: input.staffId,
              serviceId: input.serviceId,
              customerName: input.customerName,
              customerPhone: input.customerPhone,
              bookingCode,
              bookingDate: input.bookingDate,
              startTime: input.startTime,
              endTime,
              status: BookingStatus.CONFIRMED,
            }),
          );
        });
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code === '23P01' || code === '23505') {
          throw new ConflictException(
            `Slot ${input.startTime} on ${input.bookingDate} was just booked`,
          );
        }
        throw err;
      }
    }

    const reqEndMin = startMin + input.durationMinutes;
    const conflict = this.bookings.some((b) => {
      if (
        b.staffId !== input.staffId ||
        b.bookingDate !== input.bookingDate ||
        (b.status !== BookingStatus.PENDING && b.status !== BookingStatus.CONFIRMED)
      ) {
        return false;
      }
      const bStart = parseTimeToMinutes(b.startTime);
      const bEnd = parseTimeToMinutes(b.endTime);
      return startMin < bEnd && reqEndMin > bStart;
    });

    if (conflict) {
      throw new ConflictException(
        `Slot ${input.startTime} on ${input.bookingDate} was just booked`,
      );
    }

    const created: StoreBooking = {
      id: this.nextIds.booking++,
      businessId: input.businessId,
      staffId: input.staffId,
      serviceId: input.serviceId,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      bookingCode,
      bookingDate: input.bookingDate,
      startTime: input.startTime,
      endTime,
      status: BookingStatus.CONFIRMED,
      createdAt: new Date(),
    };
    this.bookings.push(created);
    return created;
  }

  async listBusinessBookings(
    businessId: number,
    date?: string,
  ): Promise<EnrichedBooking[]> {
    if (this.dataSource) {
      const qb = this.dataSource
        .getRepository(BookingEntity)
        .createQueryBuilder('b')
        .leftJoinAndSelect('b.staff', 's')
        .leftJoinAndSelect('b.service', 'sv')
        .where('b.business_id = :businessId', { businessId });

      if (date) {
        qb.andWhere('b.booking_date = :date', { date });
      }
      qb.orderBy('b.booking_date', 'DESC').addOrderBy('b.start_time', 'ASC');

      const rows = await qb.getMany();
      return rows.map((r) => ({
        id: r.id,
        businessId: r.businessId,
        staffId: r.staffId,
        serviceId: r.serviceId,
        customerName: r.customerName,
        customerPhone: r.customerPhone,
        bookingCode: r.bookingCode,
        bookingDate: r.bookingDate,
        startTime: r.startTime.slice(0, 5),
        endTime: r.endTime.slice(0, 5),
        status: r.status,
        createdAt: r.createdAt,
        staffName: r.staff?.name ?? 'Unknown',
        serviceTitle: r.service?.title ?? 'Unknown',
        priceUzs: r.service?.priceUzs ?? 0,
        durationMinutes: r.service?.durationMinutes ?? 0,
      }));
    }

    return this.bookings
      .filter((b) => b.businessId === businessId && (!date || b.bookingDate === date))
      .sort((a, b) =>
        `${b.bookingDate}${a.startTime}`.localeCompare(`${a.bookingDate}${b.startTime}`),
      )
      .map((b) => {
        const staffMember = this.staff.find((s) => s.id === b.staffId);
        const service = this.services.find((sv) => sv.id === b.serviceId);
        return {
          ...b,
          staffName: staffMember?.name ?? 'Unknown',
          serviceTitle: service?.title ?? 'Unknown',
          priceUzs: service?.priceUzs ?? 0,
          durationMinutes: service?.durationMinutes ?? 0,
        };
      });
  }

  async updateBookingStatus(
    id: number,
    businessId: number,
    status: BookingStatus,
  ): Promise<StoreBooking> {
    if (this.dataSource) {
      const repo = this.dataSource.getRepository(BookingEntity);
      const res = await repo.update({ id, businessId }, { status });
      if (!res.affected) throw new NotFoundException(`Booking #${id} not found`);
      const updated = await repo.findOne({ where: { id, businessId } });
      if (!updated) throw new NotFoundException(`Booking #${id} not found`);
      return updated;
    }

    const idx = this.bookings.findIndex((b) => b.id === id && b.businessId === businessId);
    if (idx === -1) throw new NotFoundException(`Booking #${id} not found`);
    this.bookings[idx] = { ...this.bookings[idx], status };
    return this.bookings[idx];
  }

  // --- Platform Admin ---
  async getAdminOverview() {
    if (this.dataSource) {
      const [businesses, staff, services, bookings, users] = await Promise.all([
        this.dataSource.getRepository(BusinessEntity).find({ order: { id: 'ASC' } }),
        this.dataSource.getRepository(StaffEntity).find(),
        this.dataSource.getRepository(ServiceEntity).find(),
        this.dataSource
          .getRepository(BookingEntity)
          .find({ relations: ['staff', 'service', 'business'], order: { createdAt: 'DESC' } }),
        this.dataSource.getRepository(UserEntity).find({ order: { id: 'ASC' } }),
      ]);

      const businessSummaries = businesses.map((biz) => {
        const bizBookings = bookings.filter((b) => b.businessId === biz.id);
        const revenueUzs = bizBookings
          .filter((b) => b.status !== BookingStatus.CANCELLED)
          .reduce((sum, b) => sum + (b.service?.priceUzs ?? 0), 0);
        return {
          ...biz,
          staffCount: staff.filter((s) => s.businessId === biz.id && s.isActive).length,
          servicesCount: services.filter((sv) => sv.businessId === biz.id && sv.isActive).length,
          bookingsCount: bizBookings.length,
          revenueUzs,
        };
      });

      const totalRevenueUzs = businessSummaries.reduce((sum, b) => sum + b.revenueUzs, 0);

      return {
        stats: {
          totalBusinesses: businesses.length,
          totalStaff: staff.filter((s) => s.isActive).length,
          totalBookings: bookings.length,
          totalRevenueUzs,
          totalUsers: users.length,
        },
        businesses: businessSummaries,
        recentBookings: bookings.slice(0, 30).map((b) => ({
          id: b.id,
          businessId: b.businessId,
          businessName: b.business?.name ?? 'вЂ”',
          staffName: b.staff?.name ?? 'вЂ”',
          serviceTitle: b.service?.title ?? 'вЂ”',
          priceUzs: b.service?.priceUzs ?? 0,
          customerName: b.customerName,
          customerPhone: b.customerPhone,
          bookingCode: b.bookingCode,
          bookingDate: b.bookingDate,
          startTime: b.startTime.slice(0, 5),
          endTime: b.endTime.slice(0, 5),
          status: b.status,
        })),
        users: users.map((u) => ({
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          phone: u.phone,
          role: u.role,
          createdAt: u.createdAt,
        })),
      };
    }

    const businessSummaries = this.businesses.map((biz) => {
      const bizBookings = this.bookings.filter((b) => b.businessId === biz.id);
      const revenueUzs = bizBookings
        .filter((b) => b.status !== BookingStatus.CANCELLED)
        .reduce((sum, b) => {
          const svc = this.services.find((sv) => sv.id === b.serviceId);
          return sum + (svc?.priceUzs ?? 0);
        }, 0);
      return {
        ...biz,
        staffCount: this.staff.filter((s) => s.businessId === biz.id && s.isActive).length,
        servicesCount: this.services.filter((sv) => sv.businessId === biz.id && sv.isActive).length,
        bookingsCount: bizBookings.length,
        revenueUzs,
      };
    });

    const totalRevenueUzs = businessSummaries.reduce((sum, b) => sum + b.revenueUzs, 0);

    return {
      stats: {
        totalBusinesses: this.businesses.length,
        totalStaff: this.staff.filter((s) => s.isActive).length,
        totalBookings: this.bookings.length,
        totalRevenueUzs,
        totalUsers: this.users.length,
      },
      businesses: businessSummaries,
      recentBookings: [...this.bookings]
        .sort((a, b) => b.id - a.id)
        .map((b) => {
          const biz = this.businesses.find((x) => x.id === b.businessId);
          const staffMember = this.staff.find((s) => s.id === b.staffId);
          const svc = this.services.find((sv) => sv.id === b.serviceId);
          return {
            id: b.id,
            businessId: b.businessId,
            businessName: biz?.name ?? 'вЂ”',
            staffName: staffMember?.name ?? 'вЂ”',
            serviceTitle: svc?.title ?? 'вЂ”',
            priceUzs: svc?.priceUzs ?? 0,
            customerName: b.customerName,
            customerPhone: b.customerPhone,
            bookingCode: b.bookingCode,
            bookingDate: b.bookingDate,
            startTime: b.startTime,
            endTime: b.endTime,
            status: b.status,
          };
        }),
      users: this.users.map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        role: u.role,
        createdAt: u.createdAt,
      })),
    };
  }

  async createBusinessAdmin(input: {
    name: string;
    slug: string;
    address: string;
    phone: string;
    ownerId: number;
  }): Promise<StoreBusiness> {
    if (this.dataSource) {
      try {
        const repo = this.dataSource.getRepository(BusinessEntity);
        return await repo.save(
          repo.create({ ...input, timezone: 'Asia/Tashkent' }),
        );
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code === '23505') {
          throw new ConflictException(`Business slug "${input.slug}" is already taken`);
        }
        throw err;
      }
    }

    if (this.businesses.some((b) => b.slug === input.slug)) {
      throw new ConflictException(`Business slug "${input.slug}" is already taken`);
    }
    const created: StoreBusiness = {
      id: this.nextIds.business++,
      ...input,
      timezone: 'Asia/Tashkent',
    };
    this.businesses.push(created);
    return created;
  }

  async updateUserRole(userId: number, role: UserRole) {
    if (this.dataSource) {
      const repo = this.dataSource.getRepository(UserEntity);
      const res = await repo.update({ id: userId }, { role });
      if (!res.affected) throw new NotFoundException(`User #${userId} not found`);
      const updated = await repo.findOne({ where: { id: userId } });
      if (!updated) throw new NotFoundException(`User #${userId} not found`);
      return { id: updated.id, fullName: updated.fullName, email: updated.email, role: updated.role };
    }

    const user = this.users.find((u) => u.id === userId);
    if (!user) throw new NotFoundException(`User #${userId} not found`);
    user.role = role;
    return { id: user.id, fullName: user.fullName, email: user.email, role: user.role };
  }

  async updateAnyBookingStatus(bookingId: number, status: BookingStatus): Promise<StoreBooking> {
    if (this.dataSource) {
      const repo = this.dataSource.getRepository(BookingEntity);
      const res = await repo.update({ id: bookingId }, { status });
      if (!res.affected) throw new NotFoundException(`Booking #${bookingId} not found`);
      const updated = await repo.findOne({ where: { id: bookingId } });
      if (!updated) throw new NotFoundException(`Booking #${bookingId} not found`);
      return updated;
    }

    const idx = this.bookings.findIndex((b) => b.id === bookingId);
    if (idx === -1) throw new NotFoundException(`Booking #${bookingId} not found`);
    this.bookings[idx] = { ...this.bookings[idx], status };
    return this.bookings[idx];
  }
}
