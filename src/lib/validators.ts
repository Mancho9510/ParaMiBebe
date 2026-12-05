import { z } from 'zod';

const cleanText = (value: string) => value.trim().replace(/\s+/g, ' ');

export function normalizePhone(raw: string): string {
  return raw.replace(/[^\d+]/g, '').trim();
}

export const rsvpSubmissionSchema = z
  .object({
    guestName: z
      .string()
      .transform(cleanText)
      .refine((v) => v.length >= 2 && v.length <= 100, {
        message: 'Por favor escribe tu nombre completo (mínimo 2 caracteres).',
      }),
    guestPhone: z
      .string()
      .transform(normalizePhone)
      .refine((v) => /^\+?\d{7,15}$/.test(v), {
        message: 'Ingresa un número de WhatsApp o teléfono válido (7 a 15 dígitos).',
      }),
    attending: z.boolean(),
    alreadyRegisteredByFamily: z.boolean().optional().default(false),
    adultsCount: z.number().int().min(0).max(15),
    childrenCount: z.number().int().min(0).max(15),
    companionsNotes: z
      .string()
      .max(240)
      .optional()
      .nullable()
      .transform((v) => (v ? cleanText(v) : null)),
    groupSlug: z
      .string()
      .max(80)
      .optional()
      .nullable()
      .transform((v) => (v ? v.trim().toLowerCase() : null)),
    selectedMemberIds: z
      .array(z.string().trim().min(1).max(60))
      .max(20)
      .optional()
      .default([]),
    confirmDistinctGuests: z.boolean().optional().default(false),
    giftMode: z.enum(['communal', 'individual', 'envelope', 'other', 'none']),
    selectedGiftId: z.string().uuid().optional().nullable(),
    contributionAmount: z.number().int().min(0).max(50000000).optional().default(0),
    overflowAllocations: z
      .array(
        z.object({
          giftId: z.string().uuid(),
          amount: z.number().int().min(1000).max(50000000),
        }),
      )
      .max(10)
      .optional()
      .default([]),
    overflowToEnvelope: z.number().int().min(0).max(50000000).optional().default(0),
    deliveryMethod: z
      .enum(['nequi_llave', 'in_person', 'envelope', 'buy_directly'])
      .optional()
      .nullable(),
    customGiftNote: z
      .string()
      .max(300)
      .optional()
      .nullable()
      .transform((v) => (v ? cleanText(v) : null)),
    dedicationMessage: z
      .string()
      .max(500)
      .optional()
      .nullable()
      .transform((v) => (v ? cleanText(v) : null)),
    showDedicationPublicly: z.boolean().optional().default(true),
    publicDisplayAlias: z
      .string()
      .max(40)
      .optional()
      .nullable()
      .transform((v) => (v ? cleanText(v) : null)),
    website: z.string().max(200).optional().default(''),
    idempotencyKey: z.string().trim().max(80).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.attending && !data.alreadyRegisteredByFamily) {
      if (data.selectedMemberIds.length > 0) {
        if (data.adultsCount + data.childrenCount < 1) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['adultsCount'],
            message: 'Selecciona al menos un integrante de tu familia.',
          });
        }
      } else if (data.adultsCount < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['adultsCount'],
          message: 'Si vas a asistir, indica al menos 1 adulto.',
        });
      }
    }
    if ((data.giftMode === 'communal' || data.giftMode === 'individual') && !data.selectedGiftId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['selectedGiftId'],
        message: 'Selecciona un regalo de la lista o elige otra opción.',
      });
    }
    if (data.giftMode === 'communal') {
      const overflowSum = (data.overflowAllocations ?? []).reduce(
        (sum, item) => sum + item.amount,
        0,
      );
      const totalCommunal =
        (data.contributionAmount ?? 0) + overflowSum + (data.overflowToEnvelope ?? 0);

      if ((data.contributionAmount ?? 0) < 1000) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['contributionAmount'],
          message: 'El aporte al regalo principal debe ser de al menos $1.000 COP.',
        });
      }
      if (totalCommunal < 10000) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['contributionAmount'],
          message: 'Para un aporte comunitario indica un valor total desde $10.000 COP.',
        });
      }
      const seenGiftIds = new Set<string>();
      if (data.selectedGiftId) {
        seenGiftIds.add(data.selectedGiftId);
      }
      for (const alloc of data.overflowAllocations ?? []) {
        if (seenGiftIds.has(alloc.giftId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['overflowAllocations'],
            message: 'No repitas el mismo regalo al distribuir el sobrante.',
          });
          break;
        }
        seenGiftIds.add(alloc.giftId);
      }
    }
    if (data.giftMode === 'communal' && !data.deliveryMethod) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['deliveryMethod'],
        message: 'Elige cómo prefieres entregar tu granito de arena.',
      });
    }
  });

export const giftInputSchema = z.object({
  title: z.string().transform(cleanText).refine((v) => v.length >= 2 && v.length <= 120),
  description: z.string().transform(cleanText).refine((v) => v.length >= 4 && v.length <= 400),
  category: z.enum(['communal', 'individual']),
  targetAmount: z.number().int().min(0).max(100000000),
  maxUnits: z.number().int().min(1).max(50).optional().default(1),
  imageUrl: z
    .string()
    .trim()
    .refine(
      (v) => v.startsWith('/illustrations/') || /^https?:\/\//i.test(v),
      { message: 'La imagen debe ser una ruta local válida o URL https://.' },
    ),
  referenceUrl: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => !v || /^https?:\/\//i.test(v), {
      message: 'El enlace de referencia debe iniciar con http:// o https://.',
    }),
  sortOrder: z.number().int().min(0).max(999).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export const giftPatchSchema = giftInputSchema.partial();

export const settingsPatchSchema = z.object({
  babyName: z.string().transform(cleanText).refine((v) => v.length >= 2 && v.length <= 120).optional(),
  parentsNames: z.string().transform(cleanText).refine((v) => v.length >= 2 && v.length <= 160).optional(),
  invitationPhrase: z.string().transform(cleanText).refine((v) => v.length >= 4 && v.length <= 260).optional(),
  eventDate: z.string().datetime({ offset: true }).nullable().optional(),
  eventTimeLabel: z.string().max(80).transform(cleanText).optional(),
  locationName: z.string().max(140).transform(cleanText).optional(),
  locationAddress: z.string().max(240).transform(cleanText).optional(),
  mapsUrl: z
    .string()
    .max(400)
    .trim()
    .refine((v) => v === '' || /^https?:\/\//i.test(v), {
      message: 'La URL de mapas debe iniciar con http:// o https://.',
    })
    .optional(),
  nequiNumber: z.string().transform(normalizePhone).refine((v) => /^\d{7,15}$/.test(v)).optional(),
  nequiQrUrl: z
    .string()
    .max(500)
    .trim()
    .refine(
      (v) => v === '' || v.startsWith('/illustrations/') || /^https?:\/\//i.test(v),
      { message: 'La imagen del QR debe iniciar con https:// o /illustrations/.' },
    )
    .optional(),
  llaveBreB: z.string().max(60).transform(cleanText).optional(),
  whatsappContact: z.string().transform(normalizePhone).refine((v) => /^\d{7,15}$/.test(v)).optional(),
  communalShortfallNote: z.string().max(300).transform(cleanText).optional(),
});

export const groupMemberSchema = z.object({
  id: z.string().trim().min(1).max(60).optional(),
  name: z
    .string()
    .transform(cleanText)
    .refine((v) => v.length >= 2 && v.length <= 60, {
      message: 'El nombre de cada integrante debe tener entre 2 y 60 caracteres.',
    }),
  role: z.enum(['adult', 'child']).default('adult'),
});

export const groupInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, 'El identificador solo puede tener letras minúsculas, números y guiones.')
    .min(2)
    .max(60),
  groupName: z.string().transform(cleanText).refine((v) => v.length >= 2 && v.length <= 100),
  customMessage: z.string().transform(cleanText).refine((v) => v.length >= 5 && v.length <= 300),
  reservedSeats: z.number().int().min(1).max(20).optional().default(2),
  members: z.array(groupMemberSchema).max(20).optional().default([]),
});

export const groupPatchSchema = z.object({
  groupName: z
    .string()
    .transform(cleanText)
    .refine((v) => v.length >= 2 && v.length <= 100)
    .optional(),
  customMessage: z
    .string()
    .transform(cleanText)
    .refine((v) => v.length >= 5 && v.length <= 300)
    .optional(),
  reservedSeats: z.number().int().min(1).max(20).optional(),
  members: z.array(groupMemberSchema).max(20).optional(),
});

export const adminRsvpPatchSchema = z.object({
  showDedicationPublicly: z.boolean().optional(),
  dedicationMessage: z
    .string()
    .max(500)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v ? cleanText(v) : null)),
  attending: z.boolean().optional(),
  alreadyRegisteredByFamily: z.boolean().optional(),
  adultsCount: z.number().int().min(0).max(15).optional(),
  childrenCount: z.number().int().min(0).max(15).optional(),
  companionsNotes: z
    .string()
    .max(240)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v ? cleanText(v) : null)),
  groupSlug: z
    .string()
    .max(80)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v ? v.trim().toLowerCase() : null)),
  confirmedMemberIds: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
});

export const adminLoginSchema = z.object({
  password: z.string().min(1, 'Ingresa la contraseña del Panel de Papás.').max(128),
});

export type RsvpSubmissionInput = z.infer<typeof rsvpSubmissionSchema>;
export type GiftInput = z.infer<typeof giftInputSchema>;
export type GiftPatchInput = z.infer<typeof giftPatchSchema>;
export type SettingsPatchInput = z.infer<typeof settingsPatchSchema>;
export type GroupMemberInput = z.infer<typeof groupMemberSchema>;
export type GroupInput = z.infer<typeof groupInputSchema>;
export type GroupPatchInput = z.infer<typeof groupPatchSchema>;
export type AdminRsvpPatchInput = z.infer<typeof adminRsvpPatchSchema>;
