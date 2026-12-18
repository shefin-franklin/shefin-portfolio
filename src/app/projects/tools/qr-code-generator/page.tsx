import { Detail } from '@/features/portfolio/detail';
import { qrGuide, qrProject } from '@/features/qr/project';
import { QrPage, qrMetadata } from '@/features/qr/public-page';

export const generateMetadata = () => qrMetadata('project');

export default function GeneratorProject() {
  return (
    <QrPage
      view='project'
      render={(_, author) => (
        <main>
          <Detail
            section='projects'
            author={author}
            generator={qrProject.app}
            item={{
              slug: 'qr-code-generator',
              title: qrProject.title,
              summary: qrProject.summary,
              tags: qrProject.topics.join(', '),
              published: true,
              url: '',
              content: qrGuide.join('\n\n')
            }}
          />
        </main>
      )}
    />
  );
}
