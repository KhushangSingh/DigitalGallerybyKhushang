import React, { useEffect, useRef, useState } from 'react';
import PageImageEditor from './PageImageEditor.jsx';
import SpineColorPicker from './SpineColorPicker.jsx';
import { coverTextColors } from '../utils/bookDimensions.js';
import { DEFAULT_PAGE_FRAME } from '../utils/pageImageFrame.js';
import { studioImage } from '../utils/studioImages.js';
import { encodeBrowserWebp } from '../utils/webpClient.js';
import { TABLETOPS } from '../utils/tabletops.js';

async function studioRequest(path, body, asJson = true) {
  const response = await fetch(path, {
    method: 'POST',
    headers: asJson ? { 'Content-Type': 'application/json' } : undefined,
    body: asJson ? JSON.stringify(body) : body,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(result.error || 'The studio could not complete that request.'), { status: response.status });
  return result;
}

async function uploadArtwork(file, uploadLimit) {
  if (file.size > uploadLimit) {
    let image;
    try { ({ image } = await encodeBrowserWebp(file, uploadLimit)); }
    catch { throw new Error('This image exceeds the upload limit and could not be compressed. Try a smaller JPEG, PNG or WebP.'); }
    return studioRequest('/api/studio/upload', image, false);
  }
  try {
    return await studioRequest('/api/studio/upload', file, false);
  } catch (error) {
    if (error.status !== 415 && error.status !== 422) throw error;
    let image;
    try { ({ image } = await encodeBrowserWebp(file, uploadLimit)); } catch { throw error; }
    return studioRequest('/api/studio/upload', image, false);
  }
}

function move(items, index, offset) {
  const result = [...items];
  [result[index], result[index + offset]] = [result[index + offset], result[index]];
  return result;
}

function TextField({ label, value, onChange, maxLength, multiline = false, required }) {
  const props = { value: value ?? '', onChange: (event) => onChange(event.target.value), maxLength, required };
  return <label>{label}{multiline ? <textarea {...props} rows={3} /> : <input {...props} />}</label>;
}

function ImageInput({ onChoose, children, multiple = false }) {
  return (
    <label className="studio-button studio-image-input">
      {children}
      <input className="sr-only" type="file" accept="image/*" multiple={multiple} onChange={(event) => {
        const files = Array.from(event.currentTarget.files);
        event.currentTarget.value = '';
        if (files.length) onChoose(files);
      }} />
    </label>
  );
}

function Appearance({ profile, onChange }) {
  return (
    <div className="studio-section">
      <header className="studio-section-heading">
        <h2>Bookshelf settings</h2>
        <p>Set the name, introduction, and appearance visitors see.</p>
      </header>
      <div className="studio-form">
        <TextField label="Display name" value={profile.name} maxLength={75} required
          onChange={(value) => onChange({ name: value })} />
        <TextField label="Gallery introduction" value={profile.description} maxLength={300} multiline
          onChange={(value) => onChange({ description: value })} />
        <label>Default lighting
          <select value={profile.theme} onChange={(event) => onChange({ theme: event.target.value })}>
            <option value="light">Light</option><option value="dark">Dark</option>
          </select>
        </label>
        <fieldset className="studio-tabletop-options">
          <legend>Bookshelf tabletop</legend>
          <div>
            {TABLETOPS.map(({ id, name }) => (
              <label key={id} className="studio-tabletop-choice">
                <span className="tabletop-sample" data-finish={id} aria-hidden="true"></span>
                <span><input type="radio" name="tabletop" checked={profile.tabletop === id} onChange={() => onChange({ tabletop: id })} />{name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  );
}

export default function PortfolioStudio({ initialGallery, coverFiles, uploadLimit }) {
  const [content, setContent] = useState(initialGallery.content);
  const [selected, setSelected] = useState(initialGallery.content.books[0]?.id || null);
  const [query, setQuery] = useState('');
  const [revision, setRevision] = useState(initialGallery.revision);
  const [liveRevision, setLiveRevision] = useState(initialGallery.liveRevision);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [framing, setFraming] = useState(null);
  const [removed, setRemoved] = useState(null);
  const running = useRef(false);

  const index = content.books.findIndex(({ id }) => id === selected);
  const book = content.books[index];
  const filtered = content.books.filter(({ title }) => title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));

  useEffect(() => {
    if (!dirty) return;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function change(update) {
    setContent(update);
    setDirty(true);
    setFeedback('');
    setError('');
  }

  function editBook(update) {
    change((current) => ({
      ...current,
      books: current.books.map((entry) => entry.id === book.id ? update(entry) : entry),
    }));
  }

  function editPage(id, fields) {
    editBook((entry) => ({ ...entry, pages: entry.pages.map((page) => page.id === id ? { ...page, ...fields } : page) }));
  }

  function bookFields(fields) {
    editBook((entry) => ({ ...entry, ...fields }));
  }

  function coverFields(fields) {
    editBook((entry) => ({ ...entry, cover: { ...entry.cover, ...fields } }));
  }

  function createBook(copy = false) {
    const id = crypto.randomUUID();
    const title = copy ? (book.title.slice(0, 113) + ' (copy)') : 'Untitled sketchbook';
    const created = copy ? { ...book, id, title, visible: false } : {
      id, title, visible: true, year: '', description: '',
      cover: { image: coverFiles[0]?.url ?? null, spineColor: '#134630' },
      pages: [],
    };
    change((current) => ({ ...current, books: [...current.books, created] }));
    setQuery('');
    setSelected(id);
  }

  async function save(publish) {
    if (running.current) return;
    running.current = true;
    setBusy(publish ? 'Publishing gallery…' : 'Saving draft…');
    setError('');
    setFeedback('');
    try {
      const result = await studioRequest('/api/studio/gallery', { content, revision, publish });
      setContent(result.content);
      setRevision(result.revision);
      if (publish) setLiveRevision(result.revision);
      setDirty(false);
      setFeedback(publish ? 'Published. Your public gallery is up to date.' : 'Draft saved. You can preview it before publishing.');
    } catch (failure) {
      setError(failure.message);
    } finally {
      running.current = false;
      setBusy('');
    }
  }

  async function receiveImages(files, target = 'pages', replaceId) {
    if (running.current) return;
    const room = target === 'pages' ? 150 - book.pages.length : 1;
    const chosen = files.slice(0, room);
    if (!chosen.length) {
      setError('A sketchbook can hold up to 150 pages.');
      return;
    }
    running.current = true;
    setFeedback('');
    setError('');
    const uploaded = [];
    const failures = [];
    try {
      for (const [index, file] of chosen.entries()) {
        setBusy('Uploading image ' + (index + 1) + ' of ' + chosen.length + '…');
        try {
          const { image } = await uploadArtwork(file, uploadLimit);
          uploaded.push({
            id: crypto.randomUUID(),
            title: (file.name.replace(/\.[^.]+$/, '').trim() || 'Untitled artwork').slice(0, 256),
            image, frame: { ...DEFAULT_PAGE_FRAME },
          });
        } catch (failure) {
          failures.push(file.name + ' — ' + failure.message);
        }
      }
      if (uploaded.length) {
        if (target === 'cover') coverFields({ image: uploaded[0].image });
        else if (target === 'replace') editPage(replaceId, { image: uploaded[0].image, frame: { ...DEFAULT_PAGE_FRAME } });
        else editBook((entry) => ({ ...entry, pages: [...entry.pages, ...uploaded] }));
        setFeedback(uploaded.length === 1 ? 'Image added as WebP. Save the draft to keep this change.' :
          uploaded.length + ' images added as WebP. Save the draft to keep these changes.');
      }
      if (failures.length || files.length > room) {
        setError([...failures, ...(files.length > room ? ['Only the images that fit were added.'] : [])].join(' '));
      }
    } finally {
      running.current = false;
      setBusy('');
    }
  }

  function removePage(page, position) {
    setRemoved({ book: book.id, page, position });
    editBook((entry) => ({ ...entry, pages: entry.pages.filter(({ id }) => id !== page.id) }));
  }

  function undoRemove() {
    if (!removed || removed.book !== book.id) return;
    editBook((entry) => {
      const pages = [...entry.pages];
      pages.splice(removed.position, 0, removed.page);
      return { ...entry, pages };
    });
    setRemoved(null);
  }

  const previewBook = framing && book ? {
    ...book, spineColor: book.cover.spineColor,
    pages: book.pages.map((page) => ({ ...page, image: studioImage(page.image) })),
  } : null;
  const previewPage = previewBook?.pages.find(({ id }) => id === framing);
  const status = dirty ? 'Unsaved changes' : revision > liveRevision ? 'Draft ready to publish' : liveRevision ? 'Live gallery up to date' : 'Browsing the existing gallery';

  return (
    <div className="portfolio-studio">
      <div className="studio-width">
        <header className="studio-header">
          <div><h1>Portfolio Studio</h1><p className="studio-muted">{status}</p></div>
          <div className="studio-actions">
            <a href="/" className="studio-link" data-astro-reload>Public gallery</a>
            <a href="/studio/preview/" target="_blank" rel="noopener" className="studio-button" title="Opens the saved draft in a new tab">Preview saved draft</a>
            <form method="post" action="/studio/sign-out/" data-astro-reload>
              <button type="submit" disabled={Boolean(busy)} className="studio-button">Sign out</button>
            </form>
          </div>
        </header>
        <div className="studio-save-bar">
          <div>
            <p role="status" className="studio-muted">{busy || feedback || 'Draft edits appear on the public shelf after you publish.'}</p>
            {error && <p role="alert" className="studio-error">{error}</p>}
          </div>
          <div className="studio-actions">
            <button type="button" className="studio-button" disabled={Boolean(busy) || !dirty} onClick={() => save(false)}>Save draft</button>
            <button type="button" className="studio-button studio-primary" disabled={Boolean(busy) || (!dirty && revision > 0 && revision === liveRevision)}
              onClick={() => save(true)}>Publish to gallery</button>
          </div>
        </div>
        <div className="studio-workspace">
          <aside className="studio-rail" aria-labelledby="studio-books">
            <h2 id="studio-books">Books</h2>
            <div className="studio-actions">
              <button type="button" className="studio-button studio-primary" disabled={Boolean(busy) || content.books.length >= 60} onClick={() => createBook()}>New book</button>
              <button type="button" className="studio-button" disabled={Boolean(busy)} aria-pressed={selected === null} onClick={() => setSelected(null)}>Bookshelf settings</button>
            </div>
            <label className="studio-search">
              <span className="sr-only">Search books</span>
              <input type="search" placeholder="Search books" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            <ul className="studio-book-list">
              {filtered.map((entry) => (
                <li key={entry.id}>
                  <button type="button" aria-pressed={selected === entry.id} disabled={Boolean(busy)} onClick={() => setSelected(entry.id)}>
                    {entry.cover.image && <img src={studioImage(entry.cover.image)} alt="" width="36" height="50" loading="lazy" />}
                    <span><strong>{entry.title}</strong><small>{entry.pages.length} {entry.pages.length === 1 ? 'page' : 'pages'}{!entry.visible ? ' · Hidden' : ''}</small></span>
                  </button>
                </li>
              ))}
            </ul>
            {!filtered.length && <p className="studio-muted">No books match this view.</p>}
          </aside>
          <fieldset className="studio-editor" disabled={Boolean(busy)}>
            {book ? (
              <>
                <section className="studio-section">
                  <header className="studio-section-heading studio-book-heading">
                    <div><h2>Edit book</h2><p>Position {index + 1} on the shelf</p></div>
                    <div className="studio-actions">
                      <button type="button" className="studio-button" disabled={index === 0} onClick={() => change((entry) => ({ ...entry, books: move(entry.books, index, -1) }))}>Move earlier</button>
                      <button type="button" className="studio-button" disabled={index === content.books.length - 1} onClick={() => change((entry) => ({ ...entry, books: move(entry.books, index, 1) }))}>Move later</button>
                      <button type="button" className="studio-button" disabled={content.books.length >= 60} onClick={() => createBook(true)}>Duplicate</button>
                    </div>
                  </header>
                  <div className="studio-form">
                    <TextField label="Book title" value={book.title} maxLength={120} required onChange={(title) => bookFields({ title })} />
                    <div className="studio-two-fields">
                      <TextField label="Year" value={book.year} maxLength={20} onChange={(year) => bookFields({ year })} />
                      <TextField label="Category" value={book.category} maxLength={150} onChange={(category) => bookFields({ category })} />
                    </div>
                    <TextField label="Book description" value={book.description} maxLength={1200} multiline onChange={(description) => bookFields({ description })} />
                    <label className="studio-checkbox"><input type="checkbox" checked={book.visible !== false}
                      onChange={(event) => bookFields({ visible: event.target.checked })} /> Show on the public shelf after publishing</label>
                  </div>
                </section>

                <section className="studio-section" aria-labelledby="studio-cover">
                  <header className="studio-section-heading"><h2 id="studio-cover">Cover and spine</h2></header>
                  <div className="studio-cover-layout">
                    <div className="studio-cover-preview" style={{ backgroundColor: book.cover.spineColor }}>
                      {book.cover.image && <img src={studioImage(book.cover.image)} alt={'Cover for ' + (book.title || 'this book')} />}
                    </div>
                    <div className="studio-cover-controls">
                      <ImageInput onChoose={(files) => receiveImages(files, 'cover')}>Upload a cover</ImageInput>
                      <SpineColorPicker color={book.cover.spineColor} onChange={(spineColor) => coverFields({
                        spineColor, spineTextColor: coverTextColors(spineColor).primary,
                      })} />
                    </div>
                  </div>
                  <details className="studio-cover-library">
                    <summary>Choose from the cover library</summary>
                    <div className="studio-cover-options">
                      {coverFiles.map(({ url: image, name }) => {
                        return <button key={image} type="button" aria-pressed={book.cover.image === image} aria-label={name}
                          onClick={() => coverFields({ image })}><img src={image} alt="" width="52" height="72" loading="lazy" /></button>;
                      })}
                    </div>
                  </details>
                </section>

                <section className="studio-section" aria-labelledby="studio-pages">
                  <header className="studio-section-heading studio-book-heading">
                    <div><h2 id="studio-pages">Pages</h2><p>{book.pages.length} {book.pages.length === 1 ? 'page' : 'pages'}</p></div>
                    <ImageInput multiple onChoose={(files) => receiveImages(files)}>Add artwork</ImageInput>
                  </header>
                  {removed?.book === book.id && <div className="studio-undo">
                    <span role="status">Removed {removed.page.title}.</span>
                    <button type="button" className="studio-button" disabled={book.pages.length >= 150} onClick={undoRemove}>Undo removal</button>
                  </div>}
                  {!book.pages.length && <p className="studio-muted">Add images to fill the book.</p>}
                  <ol className="studio-pages">
                    {book.pages.map((page, position) => (
                      <li key={page.id}>
                        <img src={studioImage(page.image)} alt="" width="58" height="76" loading="lazy" />
                        <div className="studio-page-details studio-form">
                          <TextField label={'Page ' + (position + 1) + ' title'} value={page.title} maxLength={256} required
                            onChange={(title) => editPage(page.id, { title })} />
                          <div className="studio-actions">
                            <button type="button" className="studio-button" onClick={() => setFraming(page.id)}>Frame page</button>
                            <ImageInput onChoose={(files) => receiveImages(files, 'replace', page.id)}>Replace</ImageInput>
                            <button type="button" className="studio-button" aria-label={'Move page ' + (position + 1) + ' earlier'} disabled={position === 0}
                              onClick={() => editBook((entry) => ({ ...entry, pages: move(entry.pages, position, -1) }))}>Up</button>
                            <button type="button" className="studio-button" aria-label={'Move page ' + (position + 1) + ' later'} disabled={position === book.pages.length - 1}
                              onClick={() => editBook((entry) => ({ ...entry, pages: move(entry.pages, position, 1) }))}>Down</button>
                            <button type="button" className="studio-button studio-danger" aria-label={'Remove page ' + (position + 1)}
                              onClick={() => removePage(page, position)}>Remove</button>
                          </div>
                          <details><summary>Artwork notes</summary>
                            <TextField label="Notes" value={page.notes} maxLength={1200} multiline onChange={(notes) => editPage(page.id, { notes })} />
                          </details>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              </>
            ) : <Appearance profile={content.profile} onChange={(fields) => change((current) => ({ ...current, profile: { ...current.profile, ...fields } }))} />}
          </fieldset>
        </div>
      </div>
      {previewPage && <PageImageEditor key={previewPage.id} book={previewBook} page={previewPage}
        onApply={(frame, description) => editPage(previewPage.id, { frame, description })} onDismiss={() => setFraming(null)} />}
    </div>
  );
}
