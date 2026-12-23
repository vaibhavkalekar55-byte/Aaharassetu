import {
  ChatActionSuggestion,
  DirectoryEntry,
  Donation,
  LanguageCode,
  UserProfile,
} from '../types';
import { CO2_KG_PER_FOOD_KG } from '../utils/constants';
import { formatKg } from '../utils/format';

export interface CopilotContext {
  user: UserProfile;
  donations: Donation[];
  directory: DirectoryEntry[];
  language: LanguageCode;
  unreadNotifications: number;
}

const GREET_BY_LANG: Record<LanguageCode, string> = {
  en: 'Namaste',
  kn: 'ನಮಸ್ಕಾರ',
  hi: 'नमस्ते',
  te: 'నమస్కారం',
  ta: 'வணக்கம்',
  ml: 'നമസ്കാരം',
  mr: 'नमस्कार',
};

const SUMMARY_PREFIX: Record<LanguageCode, string> = {
  en: 'Live snapshot',
  kn: 'ಲೈವ್ ಸ್ಥಿತಿ',
  hi: 'लाइव स्थिति',
  te: 'లైవ్ స్థితి',
  ta: 'நேரடி நிலை',
  ml: 'ലൈവ് നില',
  mr: 'लाइव्ह स्थिती',
};

export function getRoleSuggestions(role: UserProfile['role']): string[] {
  switch (role) {
    case 'DONOR':
      return [
        'How many meals have I saved?',
        'Food safety packing tips',
        'Create a new donation',
        'Check QR pickup status',
      ];
    case 'NGO':
      return [
        'Which batches are urgent?',
        'How does Smart Match work?',
        'Show live rescue map',
        'Distribution proof checklist',
      ];
    case 'VOLUNTEER':
      return [
        'Show my active pickups',
        'How do I verify Pickup QR?',
        'Toggle online availability',
        'Open live Geo-Radar map',
      ];
    case 'ADMIN':
      return [
        'Summarize pending approvals',
        'Platform impact overview',
        'Export safe CSV ledger',
        'Check expiring batches',
      ];
  }
}

export function generateCopilotReply(
  query: string,
  ctx: CopilotContext
): { text: string; actions: ChatActionSuggestion[] } {
  const q = query.toLowerCase();
  const greet = GREET_BY_LANG[ctx.language];
  const prefix = SUMMARY_PREFIX[ctx.language];

  const active = ctx.donations.filter(
    (d) => !['DISTRIBUTED', 'CANCELLED', 'EXPIRED'].includes(d.status)
  );
  const available = ctx.donations.filter((d) => d.status === 'AVAILABLE');
  const urgent = available.filter((d) => d.isUrgent || d.isEmergency);
  const delivered = ctx.donations.filter((d) =>
    ['DELIVERED', 'DISTRIBUTED'].includes(d.status)
  );
  const totalKg = delivered.reduce((sum, d) => sum + d.quantityKg, 0);
  const totalMeals = delivered.reduce((sum, d) => sum + d.estimatedMeals, 0);
  const pendingUsers = ctx.directory.filter((d) => d.verificationStatus === 'PENDING').length;

  const actions: ChatActionSuggestion[] = [];

  if (q.includes('create') || q.includes('donate') || q.includes('new batch')) {
    return {
      text: `${greet} ${ctx.user.displayName}! To post a surplus batch, confirm below to open the 3-step Create Donation form. Keep cooked meals sealed above 60°C or chilled below 5°C and set a realistic safe window.`,
      actions: [
        { label: 'Confirm: Open Create Donation', actionType: 'OPEN_CREATE', target: 'dashboard' },
      ],
    };
  }

  if (q.includes('map') || q.includes('radar') || q.includes('near')) {
    return {
      text: `${greet}! ${prefix}: ${available.length} available batches (${urgent.length} urgent) and ${ctx.directory.filter((u) => u.role === 'VOLUNTEER' && u.isOnline).length} online riders are visible on the Live Geo-Radar.`,
      actions: [{ label: 'Confirm: Open Live Map', actionType: 'NAVIGATE', target: 'map' }],
    };
  }

  if (q.includes('csv') || q.includes('export') || q.includes('report')) {
    if (ctx.user.role === 'ADMIN') {
      return {
        text: `I can trigger a formula-injection-protected CSV export of all ${ctx.donations.length} donation records immediately after your confirmation.`,
        actions: [{ label: 'Confirm: Export Safe CSV', actionType: 'EXPORT_CSV' }],
      };
    }
    return {
      text: `CSV ledger export is restricted to authorized Platform Admins. You can still view and print Digital Rescue Certificates for your delivered batches from your dashboard.`,
      actions: [{ label: 'Go to Dashboard', actionType: 'NAVIGATE', target: 'dashboard' }],
    };
  }

  if (q.includes('online') || q.includes('offline') || q.includes('availability')) {
    if (ctx.user.role === 'VOLUNTEER') {
      return {
        text: `Your status is currently ${ctx.user.isOnline ? 'Online' : 'Offline'}. Confirm below to switch your availability immediately.`,
        actions: [{ label: `Confirm: Go ${ctx.user.isOnline ? 'Offline' : 'Online'}`, actionType: 'TOGGLE_ONLINE' }],
      };
    }
  }

  if (q.includes('safety') || q.includes('pack') || q.includes('temperature') || q.includes('checklist')) {
    return {
      text: `Food Safety Quick Checklist:\n1. Seal hot dishes in clean food-grade containers within 2 hours of preparation.\n2. Label dietary type (Veg / Vegan / Jain / Non-Veg) and allergen warnings clearly.\n3. Verify single-use Pickup QR only at physical handover.\n4. Log Delivery QR + beneficiary count after community distribution.`,
      actions: [{ label: 'Open Dashboard', actionType: 'NAVIGATE', target: 'dashboard' }],
    };
  }

  if (q.includes('qr') || q.includes('verify') || q.includes('token')) {
    return {
      text: `Every donation gets two opaque single-use tokens: Pickup QR (PKP) scanned by the assigned volunteer on collection, and Delivery QR (DLV) scanned by the NGO upon arrival. Each scan writes an immutable SHA-256 record to the verification ledger.`,
      actions: [{ label: 'Review Active Batches', actionType: 'NAVIGATE', target: 'dashboard' }],
    };
  }

  if (q.includes('pending') || q.includes('approval') || q.includes('verify')) {
    return {
      text: `${prefix}: ${pendingUsers} account(s) are currently awaiting admin verification. Open the Admin Console to review and approve or suspend applicants safely.`,
      actions: [{ label: 'Confirm: Open Dashboard', actionType: 'NAVIGATE', target: 'dashboard' }],
    };
  }

  if (q.includes('theme') || q.includes('dark') || q.includes('light')) {
    return {
      text: `I can toggle between the crisp Light Canvas and Obsidian-Emerald Dark Mode for you.`,
      actions: [{ label: 'Confirm: Toggle Theme', actionType: 'TOGGLE_THEME' }],
    };
  }

  // Default role-aware summary
  if (ctx.unreadNotifications > 0) {
    actions.push({ label: `View ${ctx.unreadNotifications} Unread Alerts`, actionType: 'NAVIGATE', target: 'notifications' });
  }
  actions.push({ label: 'Open Live Geo-Radar', actionType: 'NAVIGATE', target: 'map' });

  const co2 = formatKg(totalKg * CO2_KG_PER_FOOD_KG);
  return {
    text: `${greet} ${ctx.user.displayName} (${ctx.user.role}). ${prefix}: ${active.length} active batches, ${available.length} ready for pickup (${urgent.length} urgent), ${totalMeals} meals rescued (${formatKg(totalKg)} kg · ${co2} kg CO₂e offset). Ask me about food safety, QR steps, urgent batches, or navigation.`,
    actions,
  };
}
