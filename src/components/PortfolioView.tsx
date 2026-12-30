import { useEffect, useState } from 'react';
import { api } from '../api';
import type { Profile, Project } from '../types';

interface PortfolioViewProps {
  profile: Profile | null;
  projects: Project[];
  onRefresh: () => Promise<void>;
  onNotify: (message: string) => void;
  onOpenProjects: () => void;
}

export function PortfolioView({
  profile,
  projects,
  onRefresh,
  onNotify,
  onOpenProjects,
}: PortfolioViewProps) {
  const [displayName, setDisplayName] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [email, setEmail] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [skillsInput, setSkillsInput] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.display_name);
    setHeadline(profile.headline);
    setBio(profile.bio);
    setLocation(profile.location);
    setEmail(profile.email);
    setGithubUrl(profile.github_url);
    setLinkedinUrl(profile.linkedin_url);
    setSkillsInput(profile.skills.join(', '));
  }, [profile]);

  const featuredProjects = projects.filter((p) => p.featured);
  const parsedSkills = skillsInput
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateProfile({
        display_name: displayName.trim(),
        headline: headline.trim(),
        bio: bio.trim(),
        location: location.trim(),
        email: email.trim(),
        github_url: githubUrl.trim(),
        linkedin_url: linkedinUrl.trim(),
        skills: parsedSkills,
      });
      await onRefresh();
      onNotify('Portfolio profile saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Portfolio Studio</h1>
          <p className="page-subtitle">
            Edit your profile, preview featured projects, and export a standalone HTML page.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn" onClick={onOpenProjects}>
            Select Featured Projects
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => api.downloadPortfolioHtml()}
          >
            Export Standalone HTML
          </button>
        </div>
      </header>

      <div className="portfolio-layout">
        <section className="portfolio-sheet" aria-labelledby="portfolio-preview-heading">
          <div style={{ borderBottom: '1px solid var(--border)', paddingBottom: 20, marginBottom: 24 }}>
            <h2 id="portfolio-preview-heading">{displayName || '[Your Name]'}</h2>
            <p className="page-subtitle" style={{ marginTop: 4 }}>
              {headline || '[Your Role or Engineering Focus]'}
              {location ? ` / ${location}` : ''}
            </p>
            {bio && <p style={{ marginTop: 14, maxWidth: '62ch' }}>{bio}</p>}

            {(email || githubUrl || linkedinUrl) && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 14, fontWeight: 500 }}>
                {email && <a href={`mailto:${email}`}>{email}</a>}
                {githubUrl && (
                  <a href={githubUrl} target="_blank" rel="noreferrer">
                    GitHub
                  </a>
                )}
                {linkedinUrl && (
                  <a href={linkedinUrl} target="_blank" rel="noreferrer">
                    LinkedIn
                  </a>
                )}
              </div>
            )}
          </div>

          {parsedSkills.length > 0 && (
            <div style={{ marginBottom: 28 }}>
              <h3 className="section-heading">Core Skills</h3>
              <div className="tag-row">
                {parsedSkills.map((skill) => (
                  <span key={skill} className="tag-chip">
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <h3 className="section-heading">Selected Projects ({featuredProjects.length})</h3>
            {featuredProjects.length === 0 ? (
              <div className="empty-state">
                <h3>No featured projects selected</h3>
                <p>
                  Open the Projects tab and click Feature on any project you want included in your
                  live preview and HTML export.
                </p>
                <button type="button" className="btn" onClick={onOpenProjects}>
                  Go to Projects
                </button>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 14 }}>
                {featuredProjects.map((project) => (
                  <article key={project.id} className="panel-muted">
                    <div className="project-card-top">
                      <div>
                        <span className="field-hint">{project.category}</span>
                        <h4 style={{ margin: '2px 0 4px', fontSize: '1.05rem' }}>{project.title}</h4>
                      </div>
                      <span className={`status-tag is-${project.status}`}>{project.status}</span>
                    </div>
                    {project.summary && <p className="project-summary">{project.summary}</p>}
                    {project.tech_stack.length > 0 && (
                      <div className="tag-row" style={{ marginTop: 10 }}>
                        {project.tech_stack.map((tech) => (
                          <span key={tech} className="tag-chip">
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}
                    {(project.repo_url || project.live_url) && (
                      <div style={{ display: 'flex', gap: 14, marginTop: 12, fontSize: '0.88rem', fontWeight: 500 }}>
                        {project.repo_url && (
                          <a href={project.repo_url} target="_blank" rel="noreferrer">
                            Source Repository
                          </a>
                        )}
                        {project.live_url && (
                          <a href={project.live_url} target="_blank" rel="noreferrer">
                            Live Demo
                          </a>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        <aside>
          <form className="panel" onSubmit={handleSaveProfile}>
            <h2 className="section-heading">Profile Details</h2>
            <div className="form-grid">
              <div className="field full">
                <label htmlFor="prof-name">Display Name</label>
                <input
                  id="prof-name"
                  className="input"
                  type="text"
                  placeholder="Your Name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>

              <div className="field full">
                <label htmlFor="prof-headline">Headline</label>
                <input
                  id="prof-headline"
                  className="input"
                  type="text"
                  placeholder="e.g. Electrical Engineer & Full-Stack Builder"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                />
              </div>

              <div className="field full">
                <label htmlFor="prof-bio">Short Bio</label>
                <textarea
                  id="prof-bio"
                  className="textarea"
                  placeholder="Summarize what you build and focus on."
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="prof-location">Location</label>
                <input
                  id="prof-location"
                  className="input"
                  type="text"
                  placeholder="City, Country"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="prof-email">Contact Email</label>
                <input
                  id="prof-email"
                  className="input"
                  type="email"
                  placeholder="email@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="field full">
                <label htmlFor="prof-github">GitHub URL</label>
                <input
                  id="prof-github"
                  className="input"
                  type="url"
                  placeholder="https://github.com/your-handle"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                />
              </div>

              <div className="field full">
                <label htmlFor="prof-linkedin">LinkedIn URL</label>
                <input
                  id="prof-linkedin"
                  className="input"
                  type="url"
                  placeholder="https://linkedin.com/in/your-handle"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                />
              </div>

              <div className="field full">
                <label htmlFor="prof-skills">Skills (comma-separated)</label>
                <input
                  id="prof-skills"
                  className="input"
                  type="text"
                  placeholder="Power Systems, Embedded C, TypeScript, PCB Design"
                  value={skillsInput}
                  onChange={(e) => setSkillsInput(e.target.value)}
                />
              </div>
            </div>

            <div style={{ marginTop: 16 }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </aside>
      </div>
    </div>
  );
}
