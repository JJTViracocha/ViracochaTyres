import type { Inquiry } from '../types';
import { get, patch, post } from './api';
export const inquiriesService = {
  list: () => get<Inquiry[]>('/inquiries'),
  create: (dto: { name: string; phone: string; productName: string; message: string; productId?: string }) => post<Inquiry>('/public/inquiries', dto),
  markAttended: (id: string) => patch(`/inquiries/${id}/attend`),
};
