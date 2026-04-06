// ═══════════════════════════════════════
//  LugaBox — Shared Constants
// ═══════════════════════════════════════

export const CATEGORY_MAP = {
  '1': 'VJ Junior', '2': 'VJ Jingo', '3': 'VJ Mark', '4': 'VJ Emmy',
  '5': 'VJ Kevo', '6': 'Action', '7': 'VJ Ice P', '8': 'Comedy',
  '9': 'Horror', '10': 'Kung Fu', '12': 'Animation', '13': 'Drama',
  '14': 'Series', '15': 'Others'
};

export const GENRE_TO_ID = {
  'Action': '6', 'Comedy': '8', 'Horror': '9',
  'Kung Fu': '10', 'Animation': '12', 'Drama': '13',
};

export const QUALITY_OPTIONS = [
  { label: 'Auto (Recommended)', value: 'auto' },
  { label: '4K Ultra HD', value: '4k' },
  { label: '1080p Full HD', value: '1080p' },
  { label: '720p HD', value: '720p' },
  { label: '480p', value: '480p' },
];

export const MATURITY_LEVELS = [
  { label: 'Kids', value: 'kids', icon: 'ri-bear-smile-fill' },
  { label: 'Teen', value: 'teen', icon: 'ri-user-smile-fill' },
  { label: 'Adult', value: 'adult', icon: 'ri-shield-check-fill' },
];

export const SUBTITLE_OPTIONS = [
  { label: 'Off', value: 'off' },
  { label: 'English', value: 'en' },
  { label: 'Luganda', value: 'lg' },
  { label: 'Swahili', value: 'sw' },
];

export const NOTIFICATION_TYPES = {
  NEW_RELEASE: 'new_release',
  RECOMMENDATION: 'recommendation',
  SYSTEM: 'system',
  ACHIEVEMENT: 'achievement',
  SUBSCRIPTION: 'subscription',
};

export const ADMIN_NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: 'ri-dashboard-3-line' },
  { id: 'content', label: 'Content', icon: 'ri-film-line' },
  { id: 'users', label: 'Users', icon: 'ri-group-line' },
  { id: 'apis', label: 'API Sources', icon: 'ri-plug-line' },
  { id: 'reports', label: 'Reports', icon: 'ri-alert-line' },
  { id: 'settings', label: 'Settings', icon: 'ri-settings-3-line' },
];
