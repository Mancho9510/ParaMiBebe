import { z } from 'zod';

const cleanText = (value: string) => value.trim().replace(/\s+/g, ' ');

export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const hadPlus = trimmed.includes('+');
  let digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (!hadPlus && digits.startsWith('00') && digits.length >= 9) {
    return `+${digits.slice(2)}`;
  }
  if (digits.startsWith('5757') && digits.length === 14) {
    digits = digits.slice(2);
  }
  return hadPlus ? `+${digits}` : digits;
}

export const MAX_GIFT_ITEMS_PER_RSVP = 15;

export const giftSelectionItemSchema = z.object({
  giftId: z.string().uuid(),
  category: z.enum(['communal', 'individual']),
  amount: z.number().int().min(0).max(50000000).optional().default(0),
  quantity: z.number().int().min(1).max(MAX_GIFT_ITEMS_PER_RSVP).optional().default(1),
  deliveryMethod: z
    .enum(['nequi_llave', 'in_person', 'envelope', 'buy_directly'])
    .optional()
    .nullable(),
});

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
    giftSelections: z.array(giftSelectionItemSchema).max(MAX_GIFT_ITEMS_PER_RSVP).optional().default([]),
    includeEnvelope: z.boolean().optional().default(false),
    autoExpandExhaustedIndividual: z.boolean().optional().default(false),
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
    if (data.giftSelections.length > 0) {
      const seenSelectionIds = new Set<string>();
      let totalItemsCount = 0;

      for (const item of data.giftSelections) {
        if (seenSelectionIds.has(item.giftId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['giftSelections'],
            message: 'No repitas el mismo regalo dentro de tu canastilla.',
          });
          break;
        }
        seenSelectionIds.add(item.giftId);
        if (item.category === 'communal') {
          totalItemsCount += 1;
          if ((item.amount ?? 0) < 1000) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['giftSelections'],
              message: 'Cada aporte comunitario debe ser de al menos $1.000 COP.',
            });
          }
        } else {
          totalItemsCount += Math.max(1, item.quantity ?? 1);
        }
      }

      if (data.includeEnvelope) totalItemsCount += 1;
      if (data.customGiftNote?.trim()) totalItemsCount += 1;

      if (totalItemsCount > MAX_GIFT_ITEMS_PER_RSVP) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['giftSelections'],
          message: `Puedes elegir máximo ${MAX_GIFT_ITEMS_PER_RSVP} regalos o cupos por confirmación.`,
        });
      }

      for (const alloc of data.overflowAllocations ?? []) {
        if (seenSelectionIds.has(alloc.giftId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['overflowAllocations'],
            message: 'No repitas el mismo regalo al distribuir el sobrante.',
          });
          break;
        }
        seenSelectionIds.add(alloc.giftId);
      }
      return;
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

export const rsvpDuplicateCheckSchema = z.object({
  guestPhone: z
    .string()
    .transform(normalizePhone)
    .refine((v) => /^\+?\d{7,15}$/.test(v), {
      message: 'Ingresa un número de WhatsApp o teléfono válido (7 a 15 dígitos).',
    }),
  groupSlug: z
    .string()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => (v ? v.trim().toLowerCase() : null)),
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
  themeVariant: z.enum(['boy', 'girl']).optional(),
  balloonStyle: z.enum(['watercolor_bubble', 'foil_3d']).optional(),
  fontPreset: z.enum(['fredoka', 'baloo2']).optional(),
  giftGratitudeNote: z.string().max(420).transform(cleanText).optional(),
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
  phone: z
    .string()
    .nullable()
    .optional()
    .transform((v) => {
      if (!v) return null;
      const norm = normalizePhone(v);
      return norm.length > 0 ? norm : null;
    })
    .refine((v) => v === null || /^\+?\d{7,15}$/.test(v), {
      message: 'El teléfono del integrante debe tener entre 7 y 15 dígitos.',
    }),
  familySide: z.enum(['dad', 'mom', 'both', 'unspecified']).optional(),
  inviteeId: z.string().uuid().nullable().optional(),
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
  isOpenGroup: z.boolean().optional().default(false),
  maxSeatsPerRsvp: z.number().int().min(1).max(20).optional().default(2),
  showGroupAttendees: z.boolean().optional().default(false),
  showGroupGiftActivity: z.boolean().optional().default(false),
  superGroupId: z.string().uuid().nullable().optional().default(null),
  members: z.array(groupMemberSchema).max(20).optional().default([]),
  inviteeIds: z.array(z.string().uuid()).max(50).optional(),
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
  isOpenGroup: z.boolean().optional(),
  maxSeatsPerRsvp: z.number().int().min(1).max(20).optional(),
  showGroupAttendees: z.boolean().optional(),
  showGroupGiftActivity: z.boolean().optional(),
  superGroupId: z.string().uuid().nullable().optional(),
  members: z.array(groupMemberSchema).max(20).optional(),
  inviteeIds: z.array(z.string().uuid()).max(50).optional(),
  deleteRemovedInviteeIds: z.array(z.string().uuid()).max(50).optional(),
});

export const superGroupInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, 'El identificador solo puede tener letras minúsculas, números y guiones.')
    .min(2)
    .max(60),
  name: z
    .string()
    .transform(cleanText)
    .refine((v) => v.length >= 2 && v.length <= 100, {
      message: 'El nombre del súper grupo debe tener entre 2 y 100 caracteres.',
    }),
  customMessage: z
    .string()
    .max(300)
    .optional()
    .default('')
    .transform(cleanText),
  shareAttendees: z.boolean().optional().default(true),
  shareGiftActivity: z.boolean().optional().default(true),
  groupIds: z.array(z.string().uuid()).max(100).optional(),
});

export const superGroupPatchSchema = z.object({
  name: z
    .string()
    .transform(cleanText)
    .refine((v) => v.length >= 2 && v.length <= 100)
    .optional(),
  customMessage: z.string().max(300).transform(cleanText).optional(),
  shareAttendees: z.boolean().optional(),
  shareGiftActivity: z.boolean().optional(),
  groupIds: z.array(z.string().uuid()).max(100).optional(),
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

export const inviteeInputSchema = z.object({
  fullName: z
    .string()
    .transform(cleanText)
    .refine((v) => v.length >= 2 && v.length <= 100, {
      message: 'El nombre debe tener entre 2 y 100 caracteres.',
    }),
  phone: z
    .string()
    .transform(normalizePhone)
    .refine((v) => /^\+?\d{7,15}$/.test(v), {
      message: 'Ingresa un teléfono válido con indicativo (7 a 15 dígitos).',
    }),
  familySide: z.enum(['dad', 'mom', 'both', 'unspecified']).optional().default('unspecified'),
  groupId: z.string().uuid().nullable().optional().default(null),
  assignedSeats: z.number().int().min(1).max(20).nullable().optional().default(null),
  notes: z
    .string()
    .max(240)
    .nullable()
    .optional()
    .transform((v) => (v ? cleanText(v) : null)),
});

export const inviteePatchSchema = z.object({
  fullName: z
    .string()
    .transform(cleanText)
    .refine((v) => v.length >= 2 && v.length <= 100)
    .optional(),
  phone: z
    .string()
    .transform(normalizePhone)
    .refine((v) => /^\+?\d{7,15}$/.test(v))
    .optional(),
  familySide: z.enum(['dad', 'mom', 'both', 'unspecified']).optional(),
  groupId: z.string().uuid().nullable().optional(),
  assignedSeats: z.number().int().min(1).max(20).nullable().optional(),
  inviteStatus: z.enum(['draft', 'tested', 'sent']).optional(),
  lastSentAt: z.string().datetime({ offset: true }).nullable().optional(),
  dismissedDuplicateOf: z.string().uuid().nullable().optional(),
  notes: z
    .string()
    .max(240)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v ? cleanText(v) : null)),
});

export const inviteeBulkImportSchema = z.object({
  rawText: z.string().min(2).max(20000),
  defaultFamilySide: z.enum(['dad', 'mom', 'both', 'unspecified']).optional().default('unspecified'),
  defaultGroupId: z.string().uuid().nullable().optional().default(null),
  defaultCountryCode: z
    .string()
    .trim()
    .regex(/^\+?\d{1,4}$/)
    .optional()
    .default('57'),
});

export const groupPoolCreateSchema = z.object({
  action: z.literal('create'),
  groupSlug: z.string().trim().toLowerCase().min(2).max(80),
  giftId: z.string().uuid().nullable().optional().default(null),
  title: z
    .string()
    .transform(cleanText)
    .refine((v) => v.length >= 3 && v.length <= 120, {
      message: 'Escribe un título para la vaquita (mínimo 3 caracteres).',
    }),
  targetAmount: z.number().int().min(0).max(100000000).nullable().optional().default(null),
  note: z
    .string()
    .max(300)
    .nullable()
    .optional()
    .transform((v) => (v ? cleanText(v) : null)),
  createdByName: z
    .string()
    .transform(cleanText)
    .refine((v) => v.length >= 2 && v.length <= 100, {
      message: 'Escribe tu nombre para crear la vaquita.',
    }),
  initialPhone: z
    .string()
    .transform(normalizePhone)
    .refine((v) => v === '' || /^\+?\d{7,15}$/.test(v), {
      message: 'Ingresa un teléfono válido.',
    })
    .optional()
    .default(''),
  initialAmount: z.number().int().min(0).max(50000000).optional().default(0),
  deliveryMethod: z
    .enum(['nequi_llave', 'in_person', 'envelope', 'buy_directly'])
    .optional()
    .default('nequi_llave'),
  shareWithSuperGroup: z.boolean().optional().default(true),
});

export const groupPoolPledgeSchema = z.object({
  action: z.literal('pledge'),
  groupSlug: z.string().trim().toLowerCase().min(2).max(80),
  poolId: z.string().uuid(),
  memberName: z
    .string()
    .transform(cleanText)
    .refine((v) => v.length >= 2 && v.length <= 100, {
      message: 'Escribe tu nombre completo.',
    }),
  memberPhone: z
    .string()
    .transform(normalizePhone)
    .refine((v) => /^\+?\d{7,15}$/.test(v), {
      message: 'Ingresa un teléfono válido.',
    }),
  amount: z.number().int().min(1000, 'El aporte mínimo en la vaquita es $1.000 COP.').max(50000000),
  deliveryMethod: z
    .enum(['nequi_llave', 'in_person', 'envelope', 'buy_directly'])
    .optional()
    .default('nequi_llave'),
});

export const groupPoolActionSchema = z.discriminatedUnion('action', [
  groupPoolCreateSchema,
  groupPoolPledgeSchema,
]);

export const adminGroupPoolPatchSchema = z.object({
  isActive: z.boolean().optional(),
  pledgeId: z.string().uuid().optional(),
  pledgeStatus: z.enum(['pending', 'confirmed']).optional(),
  deletePledgeId: z.string().uuid().optional(),
});

export const rsvpLookupSchema = z
  .object({
    guestToken: z.string().trim().min(10).max(260).optional().nullable(),
    guestPhone: z
      .string()
      .optional()
      .nullable()
      .transform((v) => (v ? normalizePhone(v) : null)),
    guestName: z
      .string()
      .max(100)
      .optional()
      .nullable()
      .transform((v) => (v ? cleanText(v) : null)),
    groupSlug: z
      .string()
      .max(80)
      .optional()
      .nullable()
      .transform((v) => (v ? v.trim().toLowerCase() : null)),
  })
  .superRefine((data, ctx) => {
    if (!data.guestToken && (!data.guestPhone || !/^\+?\d{7,15}$/.test(data.guestPhone))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['guestPhone'],
        message: 'Ingresa un número de WhatsApp válido (7 a 15 dígitos).',
      });
    }
  });

export const rsvpSelfUpdateSchema = z
  .object({
    guestToken: z.string().trim().min(10, 'Sesión inválida. Verifica tu WhatsApp nuevamente.').max(260),
    giftSelections: z.array(giftSelectionItemSchema).max(MAX_GIFT_ITEMS_PER_RSVP).optional().default([]),
    includeEnvelope: z.boolean().optional().default(false),
    autoExpandExhaustedIndividual: z.boolean().optional().default(true),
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
    publicDisplayAlias: z
      .string()
      .max(40)
      .optional()
      .nullable()
      .transform((v) => (v ? cleanText(v) : null)),
  })
  .superRefine((data, ctx) => {
    const seenIds = new Set<string>();
    let totalItemsCount = 0;

    for (const item of data.giftSelections) {
      if (seenIds.has(item.giftId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['giftSelections'],
          message: 'No repitas el mismo regalo dentro de tu canastilla.',
        });
        break;
      }
      seenIds.add(item.giftId);
      if (item.category === 'communal') {
        totalItemsCount += 1;
        if ((item.amount ?? 0) < 1000) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['giftSelections'],
            message: 'Cada aporte comunitario debe ser de al menos $1.000 COP.',
          });
        }
      } else {
        totalItemsCount += Math.max(1, item.quantity ?? 1);
      }
    }

    for (const alloc of data.overflowAllocations ?? []) {
      if (seenIds.has(alloc.giftId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['overflowAllocations'],
          message: 'No repitas el mismo regalo al distribuir el sobrante.',
        });
        break;
      }
      seenIds.add(alloc.giftId);
    }

    if (data.includeEnvelope) totalItemsCount += 1;
    if (data.customGiftNote?.trim()) totalItemsCount += 1;

    if (totalItemsCount > MAX_GIFT_ITEMS_PER_RSVP) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['giftSelections'],
        message: `Puedes elegir máximo ${MAX_GIFT_ITEMS_PER_RSVP} regalos o cupos por confirmación.`,
      });
    }
  });

export const adminLoginSchema = z.object({
  password: z.string().min(1, 'Ingresa la contraseña del Panel de Papás.').max(128),
});

export type RsvpSubmissionInput = z.infer<typeof rsvpSubmissionSchema>;
export type RsvpDuplicateCheckInput = z.infer<typeof rsvpDuplicateCheckSchema>;
export type RsvpLookupInput = z.infer<typeof rsvpLookupSchema>;
export type RsvpSelfUpdateInput = z.infer<typeof rsvpSelfUpdateSchema>;
export type GiftInput = z.infer<typeof giftInputSchema>;
export type GiftPatchInput = z.infer<typeof giftPatchSchema>;
export type SettingsPatchInput = z.infer<typeof settingsPatchSchema>;
export type GroupMemberInput = z.infer<typeof groupMemberSchema>;
export type GroupInput = z.infer<typeof groupInputSchema>;
export type GroupPatchInput = z.infer<typeof groupPatchSchema>;
export type SuperGroupInput = z.infer<typeof superGroupInputSchema>;
export type SuperGroupPatchInput = z.infer<typeof superGroupPatchSchema>;
export type AdminRsvpPatchInput = z.infer<typeof adminRsvpPatchSchema>;
export type InviteeInput = z.infer<typeof inviteeInputSchema>;
export type InviteePatchInput = z.infer<typeof inviteePatchSchema>;
export type InviteeBulkImportInput = z.infer<typeof inviteeBulkImportSchema>;
export type GroupPoolActionInput = z.infer<typeof groupPoolActionSchema>;
export type AdminGroupPoolPatchInput = z.infer<typeof adminGroupPoolPatchSchema>;
