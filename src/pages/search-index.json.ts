import { getPublishedPosts, postUrl, stripMarkdown } from '../lib/posts';
import { getPlates, getProjects, projectUrl } from '../lib/projects';

export async function GET() {
  const [posts, projects] = await Promise.all([
    getPublishedPosts(),
    getProjects(),
  ]);
  const plates = getPlates();

  return Response.json([
    ...posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      url: postUrl(post.id),
      kind: '文章',
      tags: post.data.tags,
      text: [
        post.data.title,
        post.data.description,
        ...post.data.tags,
        stripMarkdown(post.body),
      ].join(' '),
    })),
    ...projects.map((project) => ({
      title: project.data.title,
      description: project.data.summary,
      url: projectUrl(project),
      kind: '项目',
      tags: project.data.tags,
      text: [
        project.data.title,
        project.data.subtitle ?? '',
        project.data.summary,
        ...project.data.tags,
        ...project.data.stack,
        ...project.data.highlights,
        stripMarkdown(project.body),
      ]
        .filter(Boolean)
        .join(' '),
    })),
    ...plates.map((plate) => ({
      title: plate.title,
      description: plate.caption,
      url: `/plates/?seed=${plate.seed}`,
      kind: '画作',
      tags: ['生成艺术', '画册', '风景图录', 'Canvas', 'Soria Moria'],
      text: `种子 seed ${plate.seed} ${plate.numeral}`,
    })),
  ]);
}
