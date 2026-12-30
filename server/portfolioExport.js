function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHref(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || /^mailto:/i.test(trimmed)) {
    return escapeHtml(trimmed);
  }
  return '';
}

export function renderPortfolioHtml({ profile, featuredProjects }) {
  const name = profile.display_name || '[Your Name]';
  const headline = profile.headline || '[Your Role or Engineering Focus]';
  const bio = profile.bio || '';
  const skills = Array.isArray(profile.skills) ? profile.skills : [];

  const links = [];
  if (profile.email) {
    links.push(`<a href="mailto:${escapeHtml(profile.email)}">${escapeHtml(profile.email)}</a>`);
  }
  if (safeHref(profile.github_url)) {
    links.push(`<a href="${safeHref(profile.github_url)}" target="_blank" rel="noreferrer">GitHub</a>`);
  }
  if (safeHref(profile.linkedin_url)) {
    links.push(`<a href="${safeHref(profile.linkedin_url)}" target="_blank" rel="noreferrer">LinkedIn</a>`);
  }

  const projectItems = featuredProjects.length
    ? featuredProjects
        .map((project) => {
          const stack = Array.isArray(project.tech_stack) ? project.tech_stack : [];
          const repo = safeHref(project.repo_url);
          const live = safeHref(project.live_url);
          return `
            <article class="project-card">
              <div class="project-meta">
                <span>${escapeHtml(project.category)}</span>
                <span>${escapeHtml(project.status)}</span>
              </div>
              <h3>${escapeHtml(project.title)}</h3>
              ${project.summary ? `<p>${escapeHtml(project.summary)}</p>` : ''}
              ${
                stack.length
                  ? `<ul class="tag-list">${stack.map((tag) => `<li>${escapeHtml(tag)}</li>`).join('')}</ul>`
                  : ''
              }
              ${
                repo || live
                  ? `<div class="project-links">
                      ${repo ? `<a href="${repo}" target="_blank" rel="noreferrer">Source Repository</a>` : ''}
                      ${live ? `<a href="${live}" target="_blank" rel="noreferrer">Live Demo</a>` : ''}
                    </div>`
                  : ''
              }
            </article>
          `;
        })
        .join('')
    : '<p class="empty">No featured projects selected yet.</p>';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(name)} | Portfolio</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: #f6f4ef;
      --surface: #ffffff;
      --border: #d9d3c7;
      --ink: #181a1c;
      --muted: #52565e;
      --accent: #b84a24;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #121416;
        --surface: #1a1d21;
        --border: #31363e;
        --ink: #f1eee8;
        --muted: #a8adb6;
        --accent: #e0734a;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--ink);
      line-height: 1.6;
    }
    main {
      max-width: 880px;
      margin: 0 auto;
      padding: 48px 24px 72px;
    }
    header {
      border-bottom: 1px solid var(--border);
      padding-bottom: 32px;
      margin-bottom: 40px;
    }
    h1 { font-size: clamp(2rem, 4vw, 2.75rem); margin: 0 0 8px; line-height: 1.15; }
    .headline { font-size: 1.125rem; color: var(--muted); margin: 0 0 16px; }
    .bio { max-width: 65ch; margin: 0 0 20px; }
    .links { display: flex; flex-wrap: wrap; gap: 16px; font-weight: 500; }
    a { color: var(--accent); text-decoration: none; }
    a:hover { text-decoration: underline; }
    h2 { font-size: 1.35rem; margin: 36px 0 16px; }
    .tag-list { list-style: none; padding: 0; margin: 12px 0 0; display: flex; flex-wrap: wrap; gap: 8px; }
    .tag-list li {
      border: 1px solid var(--border);
      background: var(--surface);
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 0.875rem;
    }
    .projects { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
    .project-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .project-meta { display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }
    .project-card h3 { margin: 0; font-size: 1.125rem; }
    .project-card p { margin: 0; color: var(--muted); }
    .project-links { margin-top: auto; padding-top: 12px; display: flex; gap: 14px; font-size: 0.9rem; font-weight: 500; }
    .empty { color: var(--muted); }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>${escapeHtml(name)}</h1>
      <p class="headline">${escapeHtml(headline)}${profile.location ? ` &middot; ${escapeHtml(profile.location)}` : ''}</p>
      ${bio ? `<p class="bio">${escapeHtml(bio)}</p>` : ''}
      ${links.length ? `<nav class="links" aria-label="Contact links">${links.join('')}</nav>` : ''}
    </header>
    ${
      skills.length
        ? `<section aria-labelledby="skills-heading">
            <h2 id="skills-heading">Core Skills</h2>
            <ul class="tag-list">${skills.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>
          </section>`
        : ''
    }
    <section aria-labelledby="projects-heading">
      <h2 id="projects-heading">Selected Projects</h2>
      <div class="projects">${projectItems}</div>
    </section>
  </main>
</body>
</html>
`;
}
