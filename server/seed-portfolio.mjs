import { isShortener, shortenerProject } from './dist/shared/shortener-project.js';
import { isQrProject, qrProject } from './dist/shared/qr-project.js';
import { fitsPortfolio } from './dist/services/portfolio-workflow.js';
import { client, db } from './dist/config/database.js';
import { initial } from './dist/shared/portfolio-defaults.js';
import { portfolioSchema } from './dist/shared/portfolio-schema.js';

// Explicit admin operation. Never run on server startup.
async function seed() {
  const collection = db.collection('portfolio');
  const saved = await collection.findOne({ _id: 'site' });
  const samples = portfolioSchema.parse(initial);
  if (!saved) {
    await collection.insertOne({
      _id: 'site',
      ...samples,
      qrSeeded: true,
      shortenerSeeded: true,
      revision: 1
    });
    return `Created the portfolio with ${samples.blog.length} posts and ${samples.projects.length} projects.`;
  }

  const site = portfolioSchema.parse(saved);
  const additions = {};
  for (const section of ['blog', 'projects']) {
    const slugs = new Set(site[section].map((entry) => entry.slug));
    const missing = samples[section].filter(
      (entry) =>
        !slugs.has(entry.slug) &&
        !(
          section === 'projects' &&
          entry.slug === shortenerProject.slug &&
          site.projects.some(isShortener)
        ) &&
        !(
          section === 'projects' &&
          entry.slug === qrProject.slug &&
          site.projects.some(isQrProject)
        )
    );
    if (!missing.length) continue;
    if (saved.submissions?.some((request) => request.area === section))
      throw Error('Resolve the earlier submission for ' + section + ' before seeding.');
    additions[section] = { $each: missing };
    site[section].push(...missing);
  }
  if (!Object.keys(additions).length) return 'All sample slugs already exist. No changes made.';
  portfolioSchema.parse(site);
  if (!fitsPortfolio(site, saved.submissions ?? []))
    throw Error('The seeded portfolio would exceed the editor size limit.');
  const result = await collection.updateOne(
    { _id: 'site', revision: saved.revision },
    { $push: additions, $inc: { revision: 1 } }
  );
  if (!result.matchedCount) throw Error('Portfolio changed during seeding. Run the command again.');
  const posts = additions.blog?.$each.length ?? 0;
  const projects = additions.projects?.$each.length ?? 0;
  return `Published ${posts} post${posts === 1 ? '' : 's'} and ${projects} project${projects === 1 ? '' : 's'}.`;
}

try {
  process.stdout.write((await seed()) + '\n');
} finally {
  await client.close();
}
