import React, { useMemo, useState } from 'react';

const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/+$/, '');

const initialCustom = {
  email: '',
  provider: 'gmail',
  host: '',
  port: '993',
  password: '',
  senders: '',
  cleanupPromotions: false,
  cleanupSocial: false,
  remember: false,
};

const fetchJson = async (path, options = {}) => {
  if (!API_BASE) {
    throw new Error('VITE_API_BASE is not set. Add it to the root .env file and restart the dev server.');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data?.details || data?.error || 'Request failed';
    throw new Error(message);
  }
  return data;
};

const formatTime = () => new Date().toLocaleTimeString();

const parseSenders = (value) =>
  value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);

export default function App() {
  const [results, setResults] = useState([]);
  const [customBusy, setCustomBusy] = useState(false);
  const [customForm, setCustomForm] = useState(initialCustom);
  const [showPassword, setShowPassword] = useState(false);

  const storageKeyForEmail = (email) => `mailcleaner.saved.${email.toLowerCase()}`;

  const loadSavedForEmail = (email) => {
    if (!email) return;
    try {
      const stored = localStorage.getItem(storageKeyForEmail(email));
      if (!stored) return;
      const parsed = JSON.parse(stored);
      setCustomForm((prev) => ({
        ...prev,
        provider: parsed.provider || 'gmail',
        host: parsed.host || '',
        port: parsed.port || '993',
        password: parsed.password || '',
        senders: parsed.senders || '',
        cleanupPromotions: Boolean(parsed.cleanupPromotions),
        cleanupSocial: Boolean(parsed.cleanupSocial),
        remember: true,
      }));
    } catch (err) {
      // ignore invalid local storage
    }
  };

  const onCustomSubmit = async (event) => {
    event.preventDefault();
    setCustomBusy(true);

    try {
      const senders = parseSenders(customForm.senders);
      if (!customForm.email || !customForm.password || !senders.length) {
        throw new Error('Email, password, and sender list are required.');
      }

      const payload = {
        provider: customForm.provider,
        host: customForm.provider === 'custom' ? customForm.host : undefined,
        port: customForm.provider === 'custom' ? Number(customForm.port || 993) : undefined,
        senders,
        email: customForm.email,
        password: customForm.password,
        cleanupPromotions: customForm.cleanupPromotions,
        cleanupSocial: customForm.cleanupSocial,
      };

      const data = await fetchJson('/api/emails/custom-delete', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (customForm.remember) {
        localStorage.setItem(
          storageKeyForEmail(customForm.email),
          JSON.stringify({
            provider: customForm.provider,
            host: customForm.host,
            port: customForm.port,
            password: customForm.password,
            senders: customForm.senders,
            cleanupPromotions: customForm.cleanupPromotions,
            cleanupSocial: customForm.cleanupSocial,
          })
        );
      } else if (customForm.email) {
        localStorage.removeItem(storageKeyForEmail(customForm.email));
      }

      setResults((prev) => [
        {
          id: `custom-${Date.now()}`,
          label: 'Custom Delete',
          status: 'success',
          message: data?.message || 'Custom delete completed.',
          time: formatTime(),
        },
        ...prev,
      ]);
      setCustomForm(initialCustom);
    } catch (err) {
      setResults((prev) => [
        {
          id: `custom-${Date.now()}`,
          label: 'Custom Delete',
          status: 'error',
          message: err.message,
          time: formatTime(),
        },
        ...prev,
      ]);
    } finally {
      setCustomBusy(false);
    }
  };

  const resultsSummary = useMemo(() => {
    const success = results.filter((item) => item.status === 'success').length;
    const error = results.filter((item) => item.status === 'error').length;
    return { success, error };
  }, [results]);

  const imapHelp = (
    <span className="help">
      IMAP requires: email, password, host, and port (example: mail.orangetoolz.com : 993).
    </span>
  );

  return (
    <div className="app">
      <header className="hero">
        <div>
          <p className="eyebrow">MailCleaner</p>
          <h1>Delete sender emails fast.</h1>
          <p className="subhead">
            Provide email, password, and sender list. Optional checkbox removes Promotions + Social in the same run.
          </p>
          <div className="hero-actions">
            <div className="badge">{resultsSummary.success} success · {resultsSummary.error} failed</div>
          </div>
        </div>
      </header>

      <main className="grid">
        <section className="card">
          <div className="card-header">
            <div>
              <h2>Custom Delete</h2>
              <p>Runs sender delete; optionally also clears Promotions + Social in one API call.</p>
            </div>
          </div>
          <form className="form" onSubmit={onCustomSubmit}>
            <div className="form-row">
              <label>
                Email
                <input
                  type="email"
                  value={customForm.email}
                  onChange={(event) =>
                    setCustomForm((prev) => ({ ...prev, email: event.target.value }))
                  }
                  onBlur={(event) => loadSavedForEmail(event.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </label>
            </div>
            <div className="form-row">
              <label>
                Provider
                <select
                  value={customForm.provider}
                  onChange={(event) =>
                    setCustomForm((prev) => ({
                      ...prev,
                      provider: event.target.value,
                    }))
                  }
                  disabled={!customForm.email}
                >
                  <option value="gmail">Gmail (app password)</option>
                  <option value="custom">IMAP (custom)</option>
                </select>
              </label>
              {customForm.provider === 'custom' ? (
                <label>
                  IMAP Host
                  <input
                    type="text"
                    value={customForm.host}
                    onChange={(event) =>
                      setCustomForm((prev) => ({ ...prev, host: event.target.value }))
                    }
                    placeholder="mail.orangetoolz.com"
                    disabled={!customForm.email}
                    required
                  />
                </label>
              ) : null}
            </div>
            {customForm.provider === 'custom' ? (
              <div className="form-row">
                <label>
                  IMAP Port
                  <input
                    type="number"
                    value={customForm.port}
                    onChange={(event) =>
                      setCustomForm((prev) => ({ ...prev, port: event.target.value }))
                    }
                    placeholder="993"
                    disabled={!customForm.email}
                    required
                  />
                  <span className="help">Default is 993 for SSL IMAP.</span>
                </label>
              </div>
            ) : null}
            <div className="form-row">
              <label>
               App Password
                <div className="password-field">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={customForm.password}
                    onChange={(event) =>
                      setCustomForm((prev) => ({ ...prev, password: event.target.value }))
                    }
                    placeholder="••••••••"
                    required
                    disabled={!customForm.email}
                  />
                  <button
                    type="button"
                    className="toggle-icon"
                    onClick={() => setShowPassword((prev) => !prev)}
                    disabled={!customForm.email}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? '🙈' : '👁️'}
                  </button>
                </div>
                {customForm.provider === 'gmail' ? (
                  <span className="help">
                    Gmail: use a 16-character app password from Google Account → Security → App passwords.
                  </span>
                ) : (
                  imapHelp
                )}
              </label>
            </div>
            <label>
              Sender list (comma or newline separated)
              <textarea
                rows="4"
                value={customForm.senders}
                onChange={(event) =>
                  setCustomForm((prev) => ({ ...prev, senders: event.target.value }))
                }
                placeholder="alerts@service.com, noreply@service.com"
                required
                disabled={!customForm.email}
              />
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={customForm.cleanupPromotions}
                onChange={(event) =>
                  setCustomForm((prev) => ({
                    ...prev,
                    cleanupPromotions: event.target.checked,
                  }))
                }
                disabled={!customForm.email || customForm.provider !== 'gmail'}
              />
              Delete Promotions (Gmail only)
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={customForm.cleanupSocial}
                onChange={(event) =>
                  setCustomForm((prev) => ({
                    ...prev,
                    cleanupSocial: event.target.checked,
                  }))
                }
                disabled={!customForm.email || customForm.provider !== 'gmail'}
              />
              Delete Social (Gmail only)
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={customForm.remember}
                onChange={(event) =>
                  setCustomForm((prev) => ({
                    ...prev,
                    remember: event.target.checked,
                  }))
                }
                disabled={!customForm.email}
              />
              Remember this email settings on this device
            </label>
            <button className="primary" type="submit" disabled={customBusy}>
              {customBusy ? 'Deleting...' : 'Run Custom Delete'}
            </button>
          </form>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2>Run Log</h2>
              <p>Latest results appear first.</p>
            </div>
          </div>
          <div className="log">
            {results.length === 0 ? (
              <p className="muted">No actions yet. Run a delete to see results.</p>
            ) : (
              results.map((item) => (
                <div key={item.id} className={`log-item ${item.status}`}>
                  <div>
                    <strong>{item.label}</strong>
                    <p>{item.message}</p>
                  </div>
                  <span>{item.time}</span>
                </div>
              ))
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
