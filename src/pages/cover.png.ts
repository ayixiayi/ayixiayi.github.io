import type { APIRoute } from 'astro';
import { site } from '../data/site';
import { shareCard } from '../lib/og';

export const GET: APIRoute = async () => {
  const png = await shareCard(site.name, 'Robotics & Developer Tools', 'HOME');
  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png' },
  });
};
