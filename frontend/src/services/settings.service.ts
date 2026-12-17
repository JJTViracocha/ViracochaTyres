import type { CompanySettings } from '../types';
import { api, get } from './api';
import { COMPANY } from '../utils/company';
export const settingsService = {
  get: () => get<CompanySettings & { quotationConditions: string }>('/settings'),
  update: async (dto: Partial<CompanySettings> & { quotationConditions?: string }) => { const r = await api.put('/settings', dto); applyCompany(r.data); return r.data as CompanySettings & { quotationConditions: string }; },
};
export function applyCompany(s: Partial<CompanySettings>) {
  if (s.name) COMPANY.name = s.name; if (s.slogan) COMPANY.slogan = s.slogan; if (s.phone) COMPANY.phone = s.phone; if (s.email) COMPANY.email = s.email;
  if (s.address) COMPANY.address = s.address; if (s.whatsapp) COMPANY.whatsapp = s.whatsapp; if (s.whatsappLabel) COMPANY.whatsappLabel = s.whatsappLabel; if (s.hours !== undefined) COMPANY.hours = s.hours;
}
/** Carga los datos de la empresa (editables en Configuración); si la API no responde se usan los valores por defecto. */
export async function loadCompany() { try { applyCompany(await get<CompanySettings>('/public/company')); } catch { /* valores por defecto */ } }
