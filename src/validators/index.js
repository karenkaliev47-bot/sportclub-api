import { z } from 'zod';

const id = z.coerce.number().int().positive();
const nonEmpty = (schema) =>
  schema.refine((o) => Object.keys(o).length > 0, { message: 'Передайте хотя бы одно поле для изменения' });

export const idParam = z.object({ id });

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
};

// ---------- Auth ----------
export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email('Некорректный email').max(254),
  name: z.string().trim().min(2, 'Имя минимум 2 символа').max(100),
  // bcrypt обрабатывает не более 72 байт
  password: z.string().min(8, 'Пароль минимум 8 символов').max(72, 'Пароль максимум 72 символа'),
}); // поле role (и любые другие лишние) отбрасываются

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Некорректный email'),
  password: z.string().min(1, 'Укажите пароль'),
});

// ---------- Users ----------
export const userListQuery = z.object({ ...pagination });
export const userRoleSchema = z.object({ role: z.enum(['user', 'admin']) });

// ---------- Trainers ----------
const trainerFields = {
  fullName: z.string().trim().min(2).max(150),
  specialization: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(5).max(30).nullable().optional(),
};
export const trainerCreate = z.object(trainerFields);
export const trainerUpdate = nonEmpty(z.object(trainerFields).partial());
export const trainerListQuery = z.object({ search: z.string().trim().min(1).optional(), ...pagination });

// ---------- Classes ----------
const classFields = {
  title: z.string().trim().min(2).max(150),
  description: z.string().trim().max(1000).nullable().optional(),
  startsAt: z.coerce.date(),
  durationMin: z.coerce.number().int().min(5).max(480),
  capacity: z.coerce.number().int().min(1).max(500),
  trainerId: id,
};
export const classCreate = z.object(classFields);
export const classUpdate = nonEmpty(z.object(classFields).partial());
export const classListQuery = z.object({
  trainerId: id.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  search: z.string().trim().min(1).optional(),
  ...pagination,
});

// ---------- Memberships ----------
export const membershipCreate = z
  .object({
    userId: id,
    type: z.enum(['monthly', 'pack']),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    visitsLeft: z.coerce.number().int().positive().optional(),
  })
  .refine((d) => d.endDate > d.startDate, { message: 'endDate должен быть позже startDate', path: ['endDate'] })
  .refine((d) => (d.type === 'pack' ? d.visitsLeft !== undefined : d.visitsLeft === undefined), {
    message: 'visitsLeft обязателен для типа pack и не допускается для monthly',
    path: ['visitsLeft'],
  });

export const membershipUpdate = nonEmpty(
  z
    .object({
      endDate: z.coerce.date(),
      visitsLeft: z.coerce.number().int().min(0),
      status: z.enum(['active', 'expired', 'frozen']),
    })
    .partial(),
);
export const membershipListQuery = z.object({
  userId: id.optional(),
  status: z.enum(['active', 'expired', 'frozen']).optional(),
  ...pagination,
});

// ---------- Visits ----------
// userId намеренно НЕ принимается: владелец берётся из JWT
export const visitCreate = z.object({ classId: id });
export const visitListQuery = z.object({ userId: id.optional(), classId: id.optional(), ...pagination });
