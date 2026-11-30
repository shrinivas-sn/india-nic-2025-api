import { Link, useParams } from 'react-router-dom';
import CodeSnippet from '../components/CodeSnippet';
import { GUIDES } from '../content/guidesData';
import NotFoundPage from './NotFoundPage';

export default function GuidesPage() {
  const { id } = useParams();
  const activeGuide = id ? GUIDES.find((g) => g.id === id) : GUIDES[0];

  if (id && !activeGuide) {
    return <NotFoundPage />;
  }

  return (
    <div className="container page-shell">
      <div className="page-header">
        <p className="small muted" style={{ marginBottom: 4 }}>Technical Guides</p>
        <div className="guides-layout">
          <aside className="guides-nav" aria-label="Guide topics">
            {GUIDES.map((g) => (
              <Link
                key={g.id}
                to={`/guides/${g.id}`}
                className={activeGuide.id === g.id ? 'guide-nav-card active' : 'guide-nav-card'}
              >
                <div className="small muted">{g.category} · {g.readTime}</div>
                <strong style={{ display: 'block', marginTop: 4 }}>{g.title}</strong>
              </Link>
            ))}
          </aside>

          <article className="guide-article">
            <div className="small muted" style={{ marginBottom: 8 }}>
              {activeGuide.category} · {activeGuide.date} · {activeGuide.readTime}
            </div>
            <h1>{activeGuide.title}</h1>
            <p className="lead">{activeGuide.summary}</p>

            {activeGuide.sections.map((sec) => (
              <section key={sec.heading} className="guide-section">
                <h2>{sec.heading}</h2>
                <p>{sec.content}</p>
                {sec.code && <CodeSnippet label="Verified API Request" code={sec.code} />}
              </section>
            ))}
          </article>
        </div>
      </div>
    </div>
  );
}
