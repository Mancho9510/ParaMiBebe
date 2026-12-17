import type { ThemeVariant } from './types';

export function getThemeAsset(relativeFilename: string, theme: ThemeVariant): string {
  const clean = relativeFilename.replace(/^\/+/, '');
  if (theme === 'girl') {
    return `/illustrations/girl/${clean}`;
  }
  return `/illustrations/${clean}`;
}

export function resolveThemedImageUrl(imageUrl: string, theme: ThemeVariant): string {
  if (!imageUrl) return getThemeAsset('gift-nursery-kit.png', theme);
  if (theme !== 'girl') return imageUrl;

  if (imageUrl.startsWith('/illustrations/girl/')) {
    return imageUrl;
  }
  if (imageUrl.startsWith('/illustrations/')) {
    const rest = imageUrl.slice('/illustrations/'.length);
    return `/illustrations/girl/${rest}`;
  }
  return imageUrl;
}

export function getShortBabyName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return parts.join(' ') || 'Baby Shower';
  return `${parts[0]} ${parts[1]}`;
}
