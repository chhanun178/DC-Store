// Placeholder boutiques for the Favorites page. Saved products come from the Favorites API;
// boutiques stay mock until vendor storefront profiles exist in the backend.
import type { Boutique } from '~/types/storefront'
const photo = (id: string, size: number) =>
  `https://images.unsplash.com/photo-${id}?w=${size}&h=${size}&fit=crop&q=75&auto=format`

export const BOUTIQUES: Boutique[] = [
  {
    id: 'velvet-paws',
    name: 'Velvet Paws Atelier & Apothecary',
    image: photo('1611930022073-b7a4ba5fcccd', 400),
    badge: 'Verified Artisan',
    description: 'Small-batch botanical balms, calming tinctures and lick-safe skincare made in a family studio.',
    rating: 4.9,
    stat: '1.2k reviews',
    location: 'Portland, OR',
    cta: 'Visit Storefront',
    mode: 'alerts',
  },
  {
    id: 'paw-global',
    name: 'PAW Global Spa & Academy',
    image: photo('1535930749574-1399327ce78f', 400),
    badge: 'Spa Stall #12',
    description: 'Certified holistic groomers offering acupressure, quiet-zone feline spas and puppy etiquette classes.',
    rating: 5.0,
    stat: '840+ bookings',
    location: 'Seattle, WA',
    cta: 'Explore Services',
    mode: 'bookmarked',
  },
  {
    id: 'wild-harvest',
    name: 'Wild Harvest Pet Kitchen',
    image: photo('1582798358481-d199fb7347bb', 400),
    badge: 'Verified Kitchen',
    description: 'Single-protein treats and freeze-dried chews, baked weekly from locally sourced ingredients.',
    rating: 4.8,
    stat: '2.3k reviews',
    location: 'Boise, ID',
    cta: 'Visit Storefront',
    mode: 'alerts',
  },
]
