import type { APIRoute } from 'astro';
import { site } from '../data/site';
import { shareCard } from '../lib/og';

export const GET: APIRoute = async () => {
  const png = await shareCard(site.name, '机器人学习与开发工具', 'HOME');
  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png' },
  });
};
