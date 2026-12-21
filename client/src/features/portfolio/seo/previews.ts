import type { Section } from '../entries';

// Dimensions describe the static screenshots in public/. Update both crops together.
export const pagePreviews = {
  home: {
    wide: '/portfolio-homepage.png',
    square: '/portfolio-homepage-square.png',
    width: 2320,
    height: 1218,
    size: 1120
  },
  blog: {
    wide: '/portfolio-blog.png',
    square: '/portfolio-blog-square.png',
    width: 2320,
    height: 1218,
    size: 1600
  },
  projects: {
    wide: '/portfolio-projects.png',
    square: '/portfolio-projects-square.png',
    width: 2240,
    height: 1176,
    size: 1560
  }
};

export function previewSchema(origin: string, section?: Section) {
  const { square, size } = pagePreviews[section ?? 'home'];
  return {
    primaryImageOfPage: { '@type': 'ImageObject', url: origin + square, width: size, height: size },
    thumbnailUrl: origin + square
  };
}
