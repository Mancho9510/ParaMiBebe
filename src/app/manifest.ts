import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Baby Shower — Gabriel Eduardo Reyes Ramírez',
    short_name: 'Gabriel Eduardo',
    description:
      'Invitación especial y mesa de regalos del Baby Shower de Gabriel Eduardo Reyes Ramírez.',
    start_url: '/',
    display: 'standalone',
    background_color: '#fbf9f4',
    theme_color: '#5a9fd4',
    icons: [
      {
        src: '/icon.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: '/apple-icon.png',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  };
}
