import type {
  EventSettings,
  FamilySide,
  InvitationGroup,
  InviteeRecord,
  InviteStatus,
  PrivateRsvp,
  SuperGroup,
} from '@/lib/types';

export interface AdminInviteesTabProps {
  invitees: InviteeRecord[];
  groups: InvitationGroup[];
  superGroups?: SuperGroup[];
  rsvps: PrivateRsvp[];
  settings: EventSettings;
  origin: string;
  onRefresh: () => Promise<void>;
  onInviteeAdded?: (invitee: InviteeRecord) => void;
  onNotice: (text: string) => void;
  onError: (text: string) => void;
}

export const SIDE_LABELS: Record<FamilySide, string> = {
  dad: 'Papá',
  mom: 'Mamá',
  both: 'Ambos',
  unspecified: 'Sin asignar',
};

export const SIDE_AVATAR_CLASSES: Record<FamilySide, string> = {
  dad: 'bg-sky-100 text-[#2e6b9c] border-sky-200',
  mom: 'bg-rose-100 text-[#a53f6a] border-rose-200',
  both: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  unspecified: 'bg-amber-50 text-[#8a5d22] border-amber-200',
};

export const MATCH_BASIS_BADGE: Record<
  'phone_and_name' | 'phone' | 'name',
  { label: string; badgeClass: string }
> = {
  phone_and_name: {
    label: 'Teléfono + Nombre',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
  },
  phone: {
    label: 'Mismo teléfono',
    badgeClass: 'bg-amber-100 text-amber-950 border-amber-300',
  },
  name: {
    label: 'Nombre completo similar',
    badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-300',
  },
};

export const STATUS_LABELS: Record<InviteStatus, { label: string; badgeClass: string }> = {
  draft: {
    label: 'Pendiente',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  tested: {
    label: 'Probado',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  sent: {
    label: 'Enviado',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
};

export function formatQuickAddPhone(raw: string): { normalized: string; digits: string } {
  const trimmed = raw.trim();
  const hadPlus = trimmed.includes('+');
  let digits = trimmed.replace(/\D/g, '');
  if (!digits) return { normalized: '', digits: '' };
  if (!hadPlus && digits.startsWith('00') && digits.length >= 9) {
    digits = digits.slice(2);
    return { normalized: `+${digits}`, digits };
  }
  if (digits.startsWith('5757') && digits.length === 14) {
    digits = digits.slice(2);
  }
  if (digits.length === 10 && digits.startsWith('3')) {
    return { normalized: `+57${digits}`, digits: `57${digits}` };
  }
  if (hadPlus || (digits.startsWith('57') && digits.length === 12)) {
    return { normalized: `+${digits}`, digits };
  }
  return { normalized: digits, digits };
}
