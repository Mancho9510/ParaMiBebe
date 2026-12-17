import type { MetadataRoute } from 'next';

const PREVIEW_CRAWLERS = [
  'WhatsApp',
  'facebookexternalhit',
  'Facebot',
  'Twitterbot',
  'TelegramBot',
  'Applebot',
  'LinkedInBot',
  'Slackbot',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: PREVIEW_CRAWLERS,
        allow: ['/', '/invitacion/', '/api/og/', '/api/invitacion/'],
        disallow: ['/admin', '/api/admin/', '/api/public/'],
      },
      {
        userAgent: '*',
        disallow: ['/'],
      },
    ],
  };
}
