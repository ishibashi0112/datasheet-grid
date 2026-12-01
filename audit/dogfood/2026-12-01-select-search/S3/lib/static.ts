// 画面でもサーバーでも使う静的なマスタ(データだけ)
import type { Office } from './types';

export const OFFICES: Office[] = [
  { id: 'TKY', name: 'Tokyo HQ', code: 'JP-13-01', timezone: 'Asia/Tokyo' },
  { id: 'OSA', name: 'Osaka', code: 'JP-27-01', timezone: 'Asia/Tokyo' },
  { id: 'NGO', name: 'Nagoya', code: 'JP-23-01', timezone: 'Asia/Tokyo' },
  { id: 'FUK', name: 'Fukuoka', code: 'JP-40-01', timezone: 'Asia/Tokyo' },
  { id: 'SPK', name: 'Sapporo', code: 'JP-01-01', timezone: 'Asia/Tokyo' },
  { id: 'SIN', name: 'Singapore', code: 'SG-01-01', timezone: 'Asia/Singapore' },
  { id: 'NYC', name: 'New York', code: 'US-NY-01', timezone: 'America/New_York' },
  { id: 'LON', name: 'London', code: 'GB-LND-01', timezone: 'Europe/London' },
];

export const TITLES = [
  'Associate',
  'Engineer',
  'Senior Engineer',
  'Staff Engineer',
  'Principal Engineer',
  'Engineering Manager',
  'Product Manager',
  'Senior Product Manager',
  'Designer',
  'Senior Designer',
  'Account Executive',
  'Sales Representative',
  'Sales Manager',
  'Accountant',
  'Senior Accountant',
  'HR Specialist',
  'HR Manager',
  'Legal Counsel',
  'Analyst',
  'Senior Analyst',
  'Team Lead',
  'Section Chief',
  'Department Head',
  'Director',
  'Vice President',
];
