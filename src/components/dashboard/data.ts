/**
 * Treści i konfiguracja cockpitu „363 Car & Social Club".
 * Obrazy są zewnętrznymi URL-ami (Unsplash) z gradientowym fallbackiem w tle kafelka,
 * dzięki czemu układ wygląda dobrze nawet bez wczytanego zdjęcia.
 */

export const brand = {
  short: '363',
  name: '363 Car & Social Club',
};

export const location = {
  city: 'Greater Sudbury, ON',
  condition: 'Light rain',
  temp: 16,
};

export const hero = {
  headline: 'Where passion takes the wheel',
  subtext:
    'Secure storage, on-demand car care and exclusive member amenities — 363 puts your automotive lifestyle in the driver’s seat.',
};

export const carOfMonth = {
  label: 'Car of the Month',
  title: '296 GTB',
  subtitle: 'Mustang Shelby',
  image:
    'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1200&q=80',
};

export const featureTiles = {
  about: {
    title: 'What is 363?',
    body:
      '363 is the ultimate destination where passion, precision, and community converge. More than storage, it’s a sanctuary for extraordinary cars and the enthusiasts who drive them.',
    image:
      'https://images.unsplash.com/photo-1605559424843-9e4c228bf1c2?auto=format&fit=crop&w=1600&q=80',
  },
  social: {
    title: 'Social Amenities',
    image:
      'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&w=1000&q=80',
  },
  vehicle: {
    title: 'Vehicle Amenities',
    image:
      'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=1000&q=80',
  },
};

export const actionTiles = [
  { id: 'member', title: 'Become a\nMember', icon: 'id' as const },
  { id: 'events', title: 'Upcoming\nEvents', icon: 'calendar' as const },
  { id: 'rent', title: 'Rent the\nSpace', icon: 'navigation' as const },
];

export const social = {
  instagram: 'https://instagram.com',
  facebook: 'https://facebook.com',
};
