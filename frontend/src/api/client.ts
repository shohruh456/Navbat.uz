import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
});

api.interceptors.request.use((config) => {
  const token =
    sessionStorage.getItem('navbat_token') ??
    sessionStorage.getItem('vaqtly_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      sessionStorage.removeItem('navbat_token');
      sessionStorage.removeItem('vaqtly_token');
    }
    return Promise.reject(error);
  },
);

export interface Business {
  id: number;
  name: string;
  slug: string;
  address: string;
  phone: string;
  timezone: string;
}

export interface StaffMember {
  id: number;
  businessId: number;
  name: string;
  specialty: string;
  avatarUrl: string | null;
  isActive: boolean;
  slotStepMinutes: number;
  workingHours?: WorkingHour[];
}

export interface WorkingHour {
  id?: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  breakStart: string | null;
  breakEnd: string | null;
  isDayOff: boolean;
}

export interface ServiceItem {
  id: number;
  businessId: number;
  title: string;
  durationMinutes: number;
  priceUzs: number;
  isActive: boolean;
}

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';

export interface BookingItem {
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
  staffName?: string;
  serviceTitle?: string;
  priceUzs?: number;
  durationMinutes?: number;
}

export interface DashboardStats {
  date: string;
  businessName: string;
  businessSlug: string;
  totalBookingsToday: number;
  expectedRevenueUzs: number;
  activeStaffCount: number;
  topService: string;
}

export interface AdminBusinessSummary extends Business {
  ownerId: number;
  staffCount: number;
  servicesCount: number;
  bookingsCount: number;
  revenueUzs: number;
}

export interface AdminBookingItem {
  id: number;
  businessId: number;
  businessName: string;
  staffName: string;
  serviceTitle: string;
  priceUzs: number;
  customerName: string;
  customerPhone: string;
  bookingCode: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  status: BookingStatus;
}

export interface AdminUserItem {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  role: 'ADMIN' | 'OWNER' | 'STAFF' | 'CLIENT';
  createdAt: string;
}

export interface AdminOverview {
  stats: {
    totalBusinesses: number;
    totalStaff: number;
    totalBookings: number;
    totalRevenueUzs: number;
    totalUsers: number;
  };
  businesses: AdminBusinessSummary[];
  recentBookings: AdminBookingItem[];
  users: AdminUserItem[];
}
