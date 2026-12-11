import type { APIRoute, InferGetStaticPropsType } from 'astro';
import { getProjects } from '../../lib/projects';
import { shareCard } from '../../lib/og';

export async function getStaticPaths() {
  return (await getProjects()).map(({ id, data }) => ({
    params: { slug: id },
    props: {
      title: data.title,
      subtitle: data.subtitle ?? data.tags.join(' · '),
    },
  }));
}

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export const GET: APIRoute<Props> = async ({ props }) => {
  const png = await shareCard(props.title, props.subtitle, 'PROJECT');
  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png' },
  });
};
