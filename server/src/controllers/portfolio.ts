import type { RequestHandler } from 'express';
import { MongoServerError } from 'mongodb';
import { db } from '../config/database.ts';
import { portfolioSchema, type Portfolio } from '../portfolio-schema.ts';

const collection = db.collection<Portfolio & { _id: string }>('portfolio');
const initial: Portfolio = {
  revision: 0,
  name: 'Shefin Franklin',
  bio: 'I’m a first-year B.Tech student at the College of Engineering Trivandrum. I’m learning web development by building apps from the interface to the database.',
  github: 'https://github.com/shefin-franklin',
  college: 'College of Engineering Trivandrum',
  degree: 'B.Tech · First year',
  contact: 'Find me on GitHub',
  contactUrl: 'https://github.com/shefin-franklin',
  projects: [
    {
      title: 'Personal portfolio',
      slug: 'personal-portfolio',
      summary: 'My home on the web for projects, writing and what I’m learning at college.',
      content:
        'I built this site with Next.js and TypeScript. It uses Express and MongoDB to store my projects and posts.\n\nTry the palette button to change the colours and type across the site.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio',
      published: true
    }
  ],
  blog: []
};
async function read(): Promise<Portfolio> {
  return (await collection.findOne({ _id: 'site' }, { projection: { _id: 0 } })) ?? initial;
}
export const readPortfolio: RequestHandler = async (_req, res) => {
  res.json(await read());
};
export const publishedPortfolio: RequestHandler = async (_req, res) => {
  const site = await read();
  res.json({
    ...site,
    projects: site.projects.filter((item) => item.published),
    blog: site.blog.filter((item) => item.published)
  });
};
export const savePortfolio: RequestHandler = async (req, res) => {
  const result = portfolioSchema.safeParse(req.body);
  if (!result.success) {
    const issue = result.error.issues[0];
    return res.status(400).json({ error: issue.path.join('.') + ' — ' + issue.message });
  }
  const { revision, ...content } = result.data;
  const saved = { ...content, revision: revision + 1 };
  // Match the loaded revision so a stale editor cannot overwrite another save.
  try {
    const write = await collection.replaceOne({ _id: 'site', revision }, saved, {
      upsert: revision === 0
    });
    if (write.matchedCount || write.upsertedCount) return res.json(saved);
  } catch (error) {
    if (!(error instanceof MongoServerError && error.code === 11000)) throw error;
  }
  res.status(409).json({
    error: 'The portfolio changed in another session. Copy your changes and reload before editing.'
  });
};
