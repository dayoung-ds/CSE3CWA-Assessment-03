import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './App.css'

const EMPTY_FORM = {
  project_name: '',
  prompt_title: '',
  prompt_version: '',
  prompt_text: '',
  response_summary: '',
  category: '',
  usefulness: '',
  reviewed: false,
  improved: false,
  screenshot_url: '',
  notes: '',
}

function LandingPage() {
  return (
    <div className="landing-page">
      <div className="landing-card">
        <p className="eyebrow">CSE3CWA Assessment 3</p>
        <h1>AI Capsule</h1>

        <p className="landing-description">
          A private library for saving, reviewing and improving useful AI
          prompts.
        </p>

        <a className="login-button" href="http://localhost:3000/login">
          Login with GitHub
        </a>
      </div>
    </div>
  )
}

function Dashboard() {
  const [user, setUser] = useState(null)
  const [capsules, setCapsules] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [unauthorized, setUnauthorized] = useState(false)
  const [message, setMessage] = useState('')

  async function loadUser() {
    const response = await fetch('/api/me')

    if (response.status === 401) {
      setUnauthorized(true)
      return false
    }

    if (!response.ok) {
      throw new Error('Failed to load user.')
    }

    const data = await response.json()
    setUser(data)
    return true
  }

  async function loadCapsules() {
    const response = await fetch('/api/capsules')

    if (response.status === 401) {
      setUnauthorized(true)
      return
    }

    if (!response.ok) {
      throw new Error('Failed to load capsules.')
    }

    const data = await response.json()
    setCapsules(data)
  }

  useEffect(() => {
    async function initialiseDashboard() {
      try {
        const authenticated = await loadUser()

        if (authenticated) {
          await loadCapsules()
        }
      } catch (error) {
        setMessage(error.message)
      } finally {
        setLoading(false)
      }
    }

    initialiseDashboard()
  }, [])

  function handleChange(event) {
    const { name, value, type, checked } = event.target

    setForm((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  function resetForm() {
    setForm(EMPTY_FORM)
    setEditingId(null)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage('')

    const payload = {
      ...form,
      usefulness:
        form.usefulness === '' ? null : Number(form.usefulness),
    }

    const url = editingId
      ? `/api/capsules/${editingId}`
      : '/api/capsules'

    const method = editingId ? 'PUT' : 'POST'

    try {
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      if (response.status === 401) {
        setUnauthorized(true)
        return
      }

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Request failed.')
      }

      setMessage(
        editingId
          ? 'Capsule updated successfully.'
          : 'Capsule created successfully.'
      )

      resetForm()
      await loadCapsules()
    } catch (error) {
      setMessage(error.message)
    }
  }

  function startEdit(capsule) {
    setEditingId(capsule.id)

    setForm({
      project_name: capsule.project_name || '',
      prompt_title: capsule.prompt_title || '',
      prompt_version: capsule.prompt_version || '',
      prompt_text: capsule.prompt_text || '',
      response_summary: capsule.response_summary || '',
      category: capsule.category || '',
      usefulness: capsule.usefulness ?? '',
      reviewed: Boolean(capsule.reviewed),
      improved: Boolean(capsule.improved),
      screenshot_url: capsule.screenshot_url || '',
      notes: capsule.notes || '',
    })

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function deleteCapsule(id) {
    const confirmed = window.confirm(
      'Are you sure you want to delete this capsule?'
    )

    if (!confirmed) {
      return
    }

    try {
      const response = await fetch(`/api/capsules/${id}`, {
        method: 'DELETE',
      })

      if (response.status === 401) {
        setUnauthorized(true)
        return
      }

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to delete capsule.')
      }

      if (editingId === id) {
        resetForm()
      }

      setMessage('Capsule deleted successfully.')
      await loadCapsules()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function handleLogout() {
    try {
      await fetch('/api/logout', {
        method: 'POST',
      })
    } finally {
      window.location.href = '/'
    }
  }

  if (loading) {
    return <div className="status-page">Loading dashboard...</div>
  }

  if (unauthorized) {
    return (
      <div className="status-page">
        <div className="landing-card">
          <h1>Authentication required</h1>
          <p>Please sign in with GitHub to access your AI Capsules.</p>

          <a className="login-button" href="http://localhost:3000/login">
            Login with GitHub
          </a>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <header className="hero">
        <div className="hero-content">
          <div>
            <p className="eyebrow">CSE3CWA Assessment 3</p>
            <h1>AI Capsule</h1>
            <p className="subtitle">
              Save, review and improve useful AI prompts in one place.
            </p>
          </div>

          <div className="user-area">
            <span>
              Signed in as{' '}
              <strong>{user?.username || user?.displayName}</strong>
            </span>

            <button
              type="button"
              className="logout-button"
              onClick={handleLogout}
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="page">
        <section className="panel">
          <div className="section-heading">
            <div>
              <h2>{editingId ? 'Edit Capsule' : 'Create Capsule'}</h2>
              <p>
                Store a prompt together with its project, evaluation and notes.
              </p>
            </div>

            {editingId && (
              <button
                type="button"
                className="secondary-button"
                onClick={resetForm}
              >
                Cancel Edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="capsule-form">
            <div className="form-grid">
              <label>
                Project name *
                <input
                  name="project_name"
                  value={form.project_name}
                  onChange={handleChange}
                  required
                />
              </label>

              <label>
                Prompt title *
                <input
                  name="prompt_title"
                  value={form.prompt_title}
                  onChange={handleChange}
                  required
                />
              </label>

              <label>
                Prompt version
                <input
                  name="prompt_version"
                  value={form.prompt_version}
                  onChange={handleChange}
                  placeholder="e.g. v1"
                />
              </label>

              <label>
                Category
                <select
                  name="category"
                  value={form.category}
                  onChange={handleChange}
                >
                  <option value="">Select category</option>
                  <option value="Coding">Coding</option>
                  <option value="Writing">Writing</option>
                  <option value="Research">Research</option>
                  <option value="Study">Study</option>
                  <option value="Other">Other</option>
                </select>
              </label>

              <label>
                Usefulness
                <select
                  name="usefulness"
                  value={form.usefulness}
                  onChange={handleChange}
                >
                  <option value="">Not rated</option>
                  <option value="1">1 - Poor</option>
                  <option value="2">2</option>
                  <option value="3">3 - Useful</option>
                  <option value="4">4</option>
                  <option value="5">5 - Excellent</option>
                </select>
              </label>

              <label>
                Screenshot evidence URL
                <input
                  type="url"
                  name="screenshot_url"
                  value={form.screenshot_url}
                  onChange={handleChange}
                  placeholder="https://..."
                />
              </label>
            </div>

            <label>
              Prompt text *
              <textarea
                name="prompt_text"
                value={form.prompt_text}
                onChange={handleChange}
                rows="5"
                required
              />
            </label>

            <label>
              Response summary
              <textarea
                name="response_summary"
                value={form.response_summary}
                onChange={handleChange}
                rows="3"
              />
            </label>

            <label>
              Notes
              <textarea
                name="notes"
                value={form.notes}
                onChange={handleChange}
                rows="3"
              />
            </label>

            <div className="checkbox-row">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  name="reviewed"
                  checked={form.reviewed}
                  onChange={handleChange}
                />
                Response reviewed
              </label>

              <label className="checkbox-label">
                <input
                  type="checkbox"
                  name="improved"
                  checked={form.improved}
                  onChange={handleChange}
                />
                Output improved
              </label>
            </div>

            <button type="submit" className="primary-button">
              {editingId ? 'Update Capsule' : 'Create Capsule'}
            </button>
          </form>

          {message && <p className="message">{message}</p>}
        </section>

        <section className="panel">
          <div className="section-heading">
            <div>
              <h2>Saved Capsules</h2>
              <p>Your private prompt records.</p>
            </div>

            <span className="count">{capsules.length} saved</span>
          </div>

          {capsules.length === 0 ? (
            <div className="empty-state">
              <h3>No capsules yet</h3>
              <p>Create your first prompt record above.</p>
            </div>
          ) : (
            <div className="capsule-list">
              {capsules.map((capsule) => (
                <article className="capsule-card" key={capsule.id}>
                  <div className="card-heading">
                    <div>
                      <span className="project">
                        {capsule.project_name}
                      </span>
                      <h3>{capsule.prompt_title}</h3>
                    </div>

                    <span className="version">
                      {capsule.prompt_version || 'No version'}
                    </span>
                  </div>

                  <p className="prompt-text">{capsule.prompt_text}</p>

                  {capsule.response_summary && (
                    <div className="card-section">
                      <strong>Response summary</strong>
                      <p>{capsule.response_summary}</p>
                    </div>
                  )}

                  <div className="metadata">
                    <span>{capsule.category || 'No category'}</span>
                    <span>
                      Usefulness: {capsule.usefulness ?? 'Not rated'}
                    </span>
                    <span>
                      Reviewed: {capsule.reviewed ? 'Yes' : 'No'}
                    </span>
                    <span>
                      Improved: {capsule.improved ? 'Yes' : 'No'}
                    </span>
                  </div>

                  {capsule.screenshot_url && (
                    <p>
                      <a
                        href={capsule.screenshot_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Screenshot evidence
                      </a>
                    </p>
                  )}

                  {capsule.notes && (
                    <div className="card-section">
                      <strong>Notes</strong>
                      <p>{capsule.notes}</p>
                    </div>
                  )}

                  <div className="card-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => startEdit(capsule)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      className="delete-button"
                      onClick={() => deleteCapsule(capsule.id)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App

