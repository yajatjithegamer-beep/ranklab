'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  AudioLines,
  CheckCircle2,
  Clapperboard,
  CloudUpload,
  Download,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Layers3,
  LoaderCircle,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  WandSparkles,
  Video,
  X,
} from 'lucide-react';
import { renderRankingMp4 } from '../lib/browser-export';
import { deleteLocalMedia, getLocalMedia, saveLocalMedia } from '../lib/media-store';

type Entry = { id: number; name: string; detail: string; mediaId?: string; mediaType?: 'image' | 'video'; mediaName?: string };
type Project = { id: number; title: string; titleColor: string; entries: Entry[] };
type Aspect = '9:16' | '16:9' | '1:1';

const STORAGE_KEY = 'ranklab.projects.v2';
const starterProject: Project = {
  id: 1,
  title: 'My first ranking',
  titleColor: '#ffffff',
  entries: [],
};

function dimensions(aspect: Aspect, resolution: '720p' | '1080p') {
  const long = resolution === '1080p' ? 1920 : 1280;
  const short = resolution === '1080p' ? 1080 : 720;
  if (aspect === '9:16') return { width: short, height: long };
  if (aspect === '16:9') return { width: long, height: short };
  return { width: short, height: short };
}

function safeFilename(value: string) {
  const name = value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${name || 'ranklab-video'}.mp4`;
}

export default function Home() {
  const [projects, setProjects] = useState<Project[]>([starterProject]);
  const [active, setActive] = useState(1);
  const [tab, setTab] = useState('Overview');
  const [selected, setSelected] = useState(0);
  const [newTitle, setNewTitle] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState('');
  const [aspect, setAspect] = useState<Aspect>('9:16');
  const [resolution, setResolution] = useState<'720p' | '1080p'>('720p');
  const [fps, setFps] = useState<24 | 30 | 60>(30);
  const [showExport, setShowExport] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [exportError, setExportError] = useState('');
  const [exportDone, setExportDone] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [notice, setNotice] = useState('Loading local projects…');
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const mediaUrlsRef = useRef<Record<string, string>>({});
  const [uploadError, setUploadError] = useState('');

  function registerMediaUrl(id: string, url: string) {
    mediaUrlsRef.current = { ...mediaUrlsRef.current, [id]: url };
    setMediaUrls(mediaUrlsRef.current);
  }

  function forgetMediaUrl(id: string) {
    const oldUrl = mediaUrlsRef.current[id];
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    const next = { ...mediaUrlsRef.current };
    delete next[id];
    mediaUrlsRef.current = next;
    setMediaUrls(next);
  }

  useEffect(() => () => {
    Object.values(mediaUrlsRef.current as Record<string, string>).forEach((url) => URL.revokeObjectURL(url));
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Array<Partial<Project> & { id: number; title: string; entries?: Entry[] }>;
        if (Array.isArray(parsed) && parsed.length > 0) {
          const restored: Project[] = parsed.map((item) => ({
            id: item.id,
            title: item.title,
            titleColor: item.titleColor || '#ffffff',
            entries: Array.isArray(item.entries) ? item.entries : [],
          }));
          setProjects(restored);
          setActive(restored[0].id);
          void Promise.all(restored.flatMap((item) => item.entries.map(async (entry) => {
            if (!entry.mediaId) return;
            try {
              const record = await getLocalMedia(entry.mediaId);
              if (record) registerMediaUrl(entry.mediaId, URL.createObjectURL(record.blob));
            } catch { setNotice('Some saved media could not be loaded'); }
          })));
        }
      }
      setNotice('Saved in this browser');
    } catch {
      setNotice('Browser storage is unavailable');
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
      setNotice('Saved in this browser');
    } catch {
      setNotice('Could not save — browser storage may be full');
    }
  }, [projects, hydrated]);

  const project = projects.find((item) => item.id === active) ?? projects[0] ?? starterProject;
  const filteredProjects = useMemo(
    () => projects.filter((item) => item.title.toLowerCase().includes(search.toLowerCase())),
    [projects, search],
  );

  function updateProject(next: Project) {
    setProjects((previous) => previous.map((item) => item.id === next.id ? next : item));
  }

  function createProject() {
    const cleanTitle = newTitle.trim();
    if (!cleanTitle) return;
    const id = Date.now();
    const created: Project = {
      id,
      title: cleanTitle,
      titleColor: '#ffffff',
      entries: [],
    };
    setProjects((previous) => [created, ...previous]);
    setActive(id);
    setSelected(0);
    setNewTitle('');
    setShowCreate(false);
    setTab('Editor');
  }

  function changeEntry(key: 'name' | 'detail', value: string) {
    if (!project.entries[selected]) return;
    updateProject({
      ...project,
      entries: project.entries.map((entry, index) => index === selected ? { ...entry, [key]: value } : entry),
    });
  }

  function moveEntry(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= project.entries.length) return;
    const entries = [...project.entries];
    [entries[index], entries[target]] = [entries[target], entries[index]];
    updateProject({ ...project, entries });
    setSelected(target);
  }

  function addEntry() {
    updateProject({
      ...project,
      entries: [...project.entries, { id: Date.now(), name: 'New ranking entry', detail: '' }],
    });
    setSelected(project.entries.length);
  }

  function removeEntry(index: number) {
    const removed = project.entries[index];
    const entries = project.entries.filter((_, itemIndex) => itemIndex !== index);
    updateProject({ ...project, entries });
    if (removed?.mediaId) {
      forgetMediaUrl(removed.mediaId);
      void deleteLocalMedia(removed.mediaId).catch(() => setNotice('Could not remove the saved clip from browser storage'));
    }
    setSelected(Math.max(0, Math.min(index, entries.length - 1)));
  }

  function cleanMediaTitle(filename: string) {
    return filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Untitled clip';
  }

  async function uploadRankingFiles(fileList: FileList | null) {
    if (!fileList?.length) return;
    setUploadError('');
    const added: Entry[] = [];
    for (const file of Array.from(fileList)) {
      try {
        const record = await saveLocalMedia(file);
        registerMediaUrl(record.id, URL.createObjectURL(record.blob));
        added.push({
          id: Date.now() + Math.floor(Math.random() * 100000),
          name: cleanMediaTitle(file.name),
          detail: '',
          mediaId: record.id,
          mediaType: record.type,
          mediaName: file.name,
        });
      } catch (error) {
        setUploadError(error instanceof Error ? error.message : `Could not upload ${file.name}.`);
      }
    }
    if (added.length) {
      updateProject({ ...project, entries: [...project.entries, ...added] });
      setSelected(project.entries.length);
      setNotice(`${added.length} clip${added.length === 1 ? '' : 's'} added to this ranking`);
    }
  }

  async function uploadSelectedFile(fileList: FileList | null) {
    const file = fileList?.[0];
    const selectedEntry = project.entries[selected];
    if (!file || !selectedEntry) return;
    setUploadError('');
    try {
      const record = await saveLocalMedia(file);
      registerMediaUrl(record.id, URL.createObjectURL(record.blob));
      const entries = project.entries.map((entry, index) => index === selected ? {
        ...entry, mediaId: record.id, mediaType: record.type, mediaName: file.name,
        name: entry.name.trim() ? entry.name : cleanMediaTitle(file.name),
      } : entry);
      updateProject({ ...project, entries });
      if (selectedEntry.mediaId) {
        forgetMediaUrl(selectedEntry.mediaId);
        void deleteLocalMedia(selectedEntry.mediaId).catch(() => undefined);
      }
      setNotice('Clip attached to selected rank');
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Could not attach this file.');
    }
  }

  function removeSelectedMedia() {
    const selectedEntry = project.entries[selected];
    if (!selectedEntry?.mediaId) return;
    const oldId = selectedEntry.mediaId;
    const entries = project.entries.map((entry, index) => index === selected ? { ...entry, mediaId: undefined, mediaType: undefined, mediaName: undefined } : entry);
    updateProject({ ...project, entries });
    forgetMediaUrl(oldId);
    void deleteLocalMedia(oldId).catch(() => setNotice('Could not remove this clip from browser storage'));
  }

  async function exportProject() {
    setExportError('');
    setExportDone(false);
    setProgress(0);
    const missingMedia = project.entries.find((entry) => entry.mediaId && !mediaUrls[entry.mediaId]);
    if (missingMedia) {
      setExportError(`The uploaded file for “${missingMedia.name}” is still loading or missing. Refresh the editor and check that clip before exporting.`);
      return;
    }
    setExporting(true);
    try {
      const size = dimensions(aspect, resolution);
      const blob = await renderRankingMp4({
        title: project.title,
        titleColor: project.titleColor || '#ffffff',
        entries: project.entries.map(({ name, detail, mediaId, mediaType }) => ({
          name, detail, mediaType, mediaUrl: mediaId ? mediaUrls[mediaId] : undefined,
        })),
        width: size.width,
        height: size.height,
        fps,
        onProgress: setProgress,
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = safeFilename(project.title);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setExportDone(true);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'The MP4 could not be exported.');
    } finally {
      setExporting(false);
    }
  }

  const nav = [
    ['Overview', Activity],
    ['Editor', Layers3],
    ['Media Library', FolderOpen],
    ['Templates', Film],
    ['AI Studio', WandSparkles],
    ['Export Center', Download],
  ] as const;

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><span className="logo"><Clapperboard size={18} /></span>RANK<span>LAB</span></div>
        <small className="label">WORKSPACE</small>
        {nav.map(([name, Icon]) => (
          <button key={name} className={`nav ${tab === name ? 'active' : ''}`} onClick={() => setTab(name)}>
            <Icon size={17} />{name}
          </button>
        ))}
        <div className="sidebottom">
          <div className="storage"><b>Storage</b><small>Saved in this browser</small><div /></div>
          <button className={`nav ${tab === 'Settings' ? 'active' : ''}`} onClick={() => setTab('Settings')}><Settings2 size={17} />Settings</button>
          <small className="local">FREE STATIC HOSTING · LOCAL PROJECTS</small>
        </div>
      </aside>

      <section className="main">
        <header>
          <span>Workspace　/　{tab}</span>
          <small><span className="online-dot" /> {notice}</small>
        </header>

        {tab === 'Overview' && (
          <div className="content">
            <div className="welcome">
              <div><small className="eyebrow">CREATOR WORKSPACE</small><h1>Make every rank <em>count.</em></h1><p>Build cinematic countdowns, comparisons and ranking videos.</p></div>
              <button className="primary" onClick={() => setShowCreate(true)}><Plus size={17} /> New project</button>
            </div>
            <section className="hero">
              <div><small className="pill"><Sparkles size={13} /> YOUR CREATIVE WORKFLOW</small><h2>From idea to<br /><em>final frame.</em></h2><p>Shape your ranking, preview every scene and render a real MP4 directly in your browser.</p><button className="light" onClick={() => setShowCreate(true)}>Create a ranking　↗</button></div>
              <div className="art"><div className="poster back">TOP 10<strong>THE<br />ULTIMATE<br />RANKING</strong><small>YOUR STORY · YOUR ORDER</small></div><div className="poster front">01 / 10<div className="bars"><i /><i /><i /><i /><i /></div><strong>MAKE IT<br />ICONIC.</strong><small>RANKLAB STUDIO</small></div></div>
            </section>
            <div className="sectionhead"><div><h2>Your projects</h2><p>Projects are saved locally in this browser.</p></div><div className="search"><Search size={15} /><input placeholder="Search projects" value={search} onChange={(event) => setSearch(event.target.value)} /></div></div>
            <div className="projects">
              {filteredProjects.map((item) => (
                <article key={item.id}>
                  <button className="thumb" onClick={() => { setActive(item.id); setSelected(0); setTab('Editor'); }}><small>RANKLAB ORIGINALS</small><b>{item.title}</b><span>{item.entries.length} RANKING ENTRIES　↗</span></button>
                  <div className="meta"><b>{item.title}</b><button onClick={() => { setActive(item.id); setSelected(0); setTab('Editor'); }}>OPEN →</button></div>
                </article>
              ))}
              {filteredProjects.length === 0 && <div className="empty-projects">No projects match your search.</div>}
            </div>
            <div className="lower">
              <section className="panel"><h3>Quick start</h3><p>Choose how you want to begin.</p><div className="quick">
                <button onClick={() => setTab('AI Studio')}><Sparkles /><span><b>AI ranking</b><small>AI connection will be configured later</small></span></button>
                <button onClick={() => setShowCreate(true)}><Layers3 /><span><b>Manual ranking</b><small>Build your list from scratch</small></span></button>
                <button onClick={() => setTab('Editor')}><CloudUpload /><span><b>Upload ranking edits</b><small>Import clips and rank them</small></span></button>
              </div></section>
              <section className="panel"><h3>Studio status</h3><p>Current implementation</p>
                {[['Project editing', 'Available'], ['Browser project saving', 'Available'], ['Multi-clip uploads', 'Available'], ['Rank + title overlays', 'Available'], ['MP4 export', 'Browser-based'], ['Cloud accounts / sync', 'Not connected'], ['AI generation', 'Not connected']].map(([label, value]) => <div className="status" key={label}><span>{label}</span><b>{value}</b></div>)}
              </section>
            </div>
          </div>
        )}

        {tab === 'Editor' && (
          <div className="content">
            <div className="editorhead"><div><small className="eyebrow">RANKING STUDIO</small><h1>{project.title}</h1><p>Arrange entries and edit your ranking draft.</p></div><div className="editor-actions"><button className="secondary" onClick={() => setTab('Overview')}>Dashboard</button><button className="primary" onClick={() => { setShowExport(true); setExportError(''); setExportDone(false); }}> <Download size={15} /> Export MP4</button></div></div>
            <div className="editor">
              <section className="panel">
                <div className="paneltitle"><div><h3>Your edits / ranking order</h3><small>{project.entries.length} clips or entries · top item is #01</small></div><button className="secondary compact" onClick={addEntry}><Plus size={15} /> Add text</button></div>
                <label className="upload-trigger"><CloudUpload size={15} /> Upload multiple edits / clips<input type="file" accept="image/*,video/mp4,video/webm,video/quicktime" multiple onChange={(event) => { void uploadRankingFiles(event.target.files); event.currentTarget.value = ''; }} /></label>
                <p className="upload-help">Choose several files at once. Each file becomes a ranked item using its filename. Reorder them with the arrows.</p>
                {project.entries.map((entry, index) => (
                  <div key={entry.id} className={`entry ${selected === index ? 'chosen' : ''}`} onClick={() => setSelected(index)} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter') setSelected(index); }}>
                    <b>{String(index + 1).padStart(2, '0')}</b><span><strong>{entry.name}</strong><small>{entry.mediaName || (entry.mediaId ? 'Uploaded media' : 'No clip attached')}</small></span>
                    <span className="media-kind" title={entry.mediaType || 'No media'}>{entry.mediaType === 'video' ? <Video size={14} /> : entry.mediaType === 'image' ? <ImageIcon size={14} /> : <Plus size={14} />}</span>
                    <div><button aria-label="Move entry up" onClick={(event) => { event.stopPropagation(); moveEntry(index, -1); }}><ArrowUp size={13} /></button><button aria-label="Move entry down" onClick={(event) => { event.stopPropagation(); moveEntry(index, 1); }}><ArrowDown size={13} /></button><button aria-label="Remove entry" onClick={(event) => { event.stopPropagation(); removeEntry(index); }}><Trash2 size={13} /></button></div>
                  </div>
                ))}
                {project.entries.length === 0 && <div className="empty-rank-list"><Film size={20} /><b>Your ranking starts with your edits</b><span>Upload multiple video edits or images. Each one becomes a ranked item.</span></div>}
                <button className="add-scene" onClick={addEntry}><Plus size={14} /> Add ranking entry without a clip</button>
                {uploadError && <div className="upload-error">{uploadError}</div>}
              </section>
              <section className="panel preview">
                <div className="paneltitle"><h3>Scene preview</h3><select value={aspect} onChange={(event) => setAspect(event.target.value as Aspect)}><option>9:16</option><option>16:9</option><option>1:1</option></select></div>
                <div className={`stage ${aspect === '16:9' ? 'wide' : aspect === '1:1' ? 'square' : ''}`}>
                  {project.entries[selected]?.mediaId && mediaUrls[project.entries[selected].mediaId!] && project.entries[selected].mediaType === 'video' && <video className="stage-media" src={mediaUrls[project.entries[selected].mediaId!]} muted autoPlay loop playsInline />}
                  {project.entries[selected]?.mediaId && mediaUrls[project.entries[selected].mediaId!] && project.entries[selected].mediaType === 'image' && <img className="stage-media" src={mediaUrls[project.entries[selected].mediaId!]} alt={project.entries[selected].name} />}
                  <div className="stage-shade" />
                  {project.entries[selected] ? <div className="stage-overlay-text" style={{ color: project.titleColor || '#ffffff' }}><small>RANK #{String(selected + 1).padStart(2, '0')}</small><strong>{project.entries[selected].name || 'Name your rank'}</strong></div> : <div className="stage-empty"><Film size={24} /><b>Upload your first edit</b><span>Your clip will fill this black preview. Rank and name appear over the top.</span></div>}
                  {project.entries[selected]?.detail && <p className="stage-description">{project.entries[selected].detail}</p>}
                  <footer>{project.title.toUpperCase()}　·　RANKLAB</footer>
                </div>
                <small className="hint">Your uploaded clip fills the frame. The rank number and name sit over the top; the space behind the clip stays black.</small>
              </section>
              <section className="panel properties"><h3>Overlay design</h3>
                <label className="color-setting"><span>Title, rank number and name colour</span><input type="color" value={project.titleColor || '#ffffff'} onChange={(event) => updateProject({ ...project, titleColor: event.target.value })} /></label>
                <div className="black-note"><span /> Video background is black · Montserrat font</div>
                <hr />
                <h3>Selected rank · #{String(selected + 1).padStart(2, '0')}</h3>
                {project.entries[selected] ? <>
                  <label>Rank name<input value={project.entries[selected].name} onChange={(event) => changeEntry('name', event.target.value)} placeholder="e.g. My best edit" /></label>
                  <label>Small description (optional)<textarea rows={3} value={project.entries[selected].detail} onChange={(event) => changeEntry('detail', event.target.value)} placeholder="Optional text" /></label>
                  <label className="upload-trigger selected-upload"><CloudUpload size={15} /> {project.entries[selected].mediaId ? 'Replace this clip / image' : 'Attach a clip / image'}<input type="file" accept="image/*,video/mp4,video/webm,video/quicktime" onChange={(event) => { void uploadSelectedFile(event.target.files); event.currentTarget.value = ''; }} /></label>
                  {project.entries[selected].mediaName && <div className="attached-file">{project.entries[selected].mediaType === 'video' ? <Video size={14} /> : <ImageIcon size={14} />}<span>{project.entries[selected].mediaName}</span><button onClick={removeSelectedMedia}>Remove</button></div>}
                  <div className="property-tip"><Sparkles size={15} /> Reorder your edits on the left. Rank numbers update automatically.</div>
                </> : <p>Upload your edits to create ranked scenes. You can rename each one and change the order.</p>}
                {uploadError && <div className="upload-error">{uploadError}</div>}
                <small className="hint">Media is saved in this browser using IndexedDB, separate from small project settings. Keep a copy of your original clips too.</small>
              </section>
            </div>
          </div>
        )}

        {tab === 'Export Center' && (
          <div className="content">
            <small className="eyebrow">BROWSER RENDER ENGINE</small><h1>Export Center</h1><p className="page-subtitle">Render the video on your own device. No rendering server or paid compute service is required.</p>
            <section className="panel export-panel"><div className="export-icon"><AudioLines size={24} /></div><h2>Ready to create an MP4?</h2><p>Choose a project in the editor and export its intro, ranking scenes and outro. Your browser performs the encoding locally.</p><button className="primary" onClick={() => { setTab('Editor'); setShowExport(true); }}><Download size={16} /> Open export settings</button></section>
            <section className="panel export-notes"><h3>What to expect</h3><div className="status"><span>Format</span><b>MP4 · H.264 / AVC where supported</b></div><div className="status"><span>Rendering location</span><b>Your browser and device</b></div><div className="status"><span>Server rendering</span><b>Not used</b></div><div className="status"><span>Project sync across devices</span><b>Not available yet</b></div></section>
          </div>
        )}

        {tab !== 'Overview' && tab !== 'Editor' && tab !== 'Export Center' && (
          <div className="content"><small className="eyebrow">RANKLAB WORKSPACE</small><h1>{tab}</h1><section className="panel placeholder"><Sparkles /><h2>{tab} is in the build queue</h2><p>Clip uploads are available inside Ranking Studio. This separate library view is still planned; AI and cloud accounts are not connected yet.</p><button className="secondary" onClick={() => setTab('Overview')}>Return to overview</button></section></div>
        )}
      </section>

      {showCreate && <div className="overlay" onClick={() => setShowCreate(false)}><section className="modal" onClick={(event) => event.stopPropagation()}><button className="close" aria-label="Close" onClick={() => setShowCreate(false)}><X /></button><small className="eyebrow">NEW PROJECT</small><h2>Start a ranking video</h2><p>Name your project. You can edit the ranking entries next.</p><label>Project title<input autoFocus placeholder="e.g. Top 10 anime villains" value={newTitle} onChange={(event) => setNewTitle(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && createProject()} /></label><div className="modalactions"><button className="secondary" onClick={() => setShowCreate(false)}>Cancel</button><button className="primary" disabled={!newTitle.trim()} onClick={createProject}>Create project <Plus size={15} /></button></div></section></div>}

      {showExport && <div className="overlay" onClick={() => !exporting && setShowExport(false)}><section className="modal export-modal" onClick={(event) => event.stopPropagation()}>
        <button className="close" aria-label="Close" disabled={exporting} onClick={() => setShowExport(false)}><X /></button>
        <small className="eyebrow">LOCAL VIDEO RENDER</small><h2>Export your ranking</h2><p>The MP4 is encoded in this browser. Keep this tab open until the download starts.</p>
        <div className="export-form-grid">
          <label>Aspect ratio<select value={aspect} disabled={exporting} onChange={(event) => setAspect(event.target.value as Aspect)}><option>9:16</option><option>16:9</option><option>1:1</option></select></label>
          <label>Resolution<select value={resolution} disabled={exporting} onChange={(event) => setResolution(event.target.value as '720p' | '1080p')}><option>720p</option><option>1080p</option></select></label>
          <label>Frame rate<select value={fps} disabled={exporting} onChange={(event) => setFps(Number(event.target.value) as 24 | 30 | 60)}><option value={24}>24 FPS</option><option value={30}>30 FPS</option><option value={60}>60 FPS</option></select></label>
          <label>Format<input value="MP4 (H.264 / AVC)" readOnly /></label>
        </div>
        <div className="export-summary"><span>{dimensions(aspect, resolution).width} × {dimensions(aspect, resolution).height}</span><span>{project.entries.length + 2} scenes</span><span>{fps} FPS</span></div>
        {exporting && <div className="progress-wrap"><div className="progress-label"><span><LoaderCircle size={14} className="spin" /> Rendering on this device…</span><b>{Math.round(progress * 100)}%</b></div><div className="progress-track"><i style={{ width: `${Math.round(progress * 100)}%` }} /></div></div>}
        {exportError && <div className="export-error">{exportError}</div>}
        {exportDone && <div className="export-success"><CheckCircle2 size={17} /> MP4 created and download requested.</div>}
        <div className="modalactions"><button className="secondary" disabled={exporting} onClick={() => setShowExport(false)}>Close</button><button className="primary" disabled={exporting || project.entries.length === 0} onClick={exportProject}>{exporting ? <><LoaderCircle size={15} className="spin" /> Rendering…</> : <><Download size={15} /> Export MP4</>}</button></div>
        <small className="hint">MP4 encoding depends on your browser's WebCodecs support and device memory. Uploaded clips are included visually; original clip audio is not mixed into this first export version.</small>
      </section></div>}
    </main>
  );
}
