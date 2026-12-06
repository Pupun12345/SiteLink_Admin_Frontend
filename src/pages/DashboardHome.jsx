import { useEffect, useMemo, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RefreshCw, Bell, ArrowUpRight, ArrowDownRight, ChevronRight,
  UserCheck, Store, Briefcase, CalendarClock, CheckCircle2,
} from 'lucide-react';
import Sidebar from '../components/Sidebar';
import api from '../api/axios';
import { educationText } from '../components/EducationField';
import './DashboardHome.css';

// ═══════════════════════════════════════════════════════════════════
//  HOME DASHBOARD
// ═══════════════════════════════════════════════════════════════════
// Ek hi API call (/stats/dashboard) — sirf asli numbers. Upar "aaj kya
// karna hai" (verification / approval ki line), phir platform ki sehat,
// phir 30 din ka trend, phir skills / shehar / padhai ka analysis.
//
// Purana dashboard /admin/dashboard-classic par abhi bhi khulta hai.

const inr = (n) => `₹${Math.round(n || 0).toLocaleString('en-IN')}`;
const num = (n) => (n || 0).toLocaleString('en-IN');

function since(date) {
  const ms = Date.now() - new Date(date).getTime();
  const m = Math.round(ms / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.round(h / 24);
  if (d < 31) return `${d} day${d > 1 ? 's' : ''} ago`;
  return new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function waitingDays(date) {
  const d = Math.floor((Date.now() - new Date(date).getTime()) / 86400000);
  return d <= 0 ? 'today' : `${d}d`;
}

/// Pichhle 30 din vs usse pehle ke 30 din.
function Delta({ cur, prev }) {
  if (!prev && !cur) return <span className="dh-delta flat">no change</span>;
  if (!prev) return <span className="dh-delta up"><ArrowUpRight size={13} />new</span>;
  const pct = Math.round(((cur - prev) / prev) * 100);
  if (pct === 0) return <span className="dh-delta flat">same as before</span>;
  const up = pct > 0;
  return (
    <span className={`dh-delta ${up ? 'up' : 'down'}`}>
      {up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
      {Math.abs(pct)}%
    </span>
  );
}

function Sparkline({ values = [], color = 'var(--dh-accent)' }) {
  const w = 96;
  const h = 28;
  const max = Math.max(1, ...values);
  const step = values.length > 1 ? w / (values.length - 1) : w;
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(h - 2 - (v / max) * (h - 4)).toFixed(1)}`);
  return (
    <svg className="dh-spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/// 30 din ka bar chart, hover par us din ki value.
function TrendChart({ days, values, format }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...values);
  const total = values.reduce((a, b) => a + b, 0);
  const ticks = [max, Math.round(max / 2), 0];
  const label = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

  return (
    <div className="dh-trend">
      <div className="dh-trend-axis">
        {ticks.map((t, i) => <span key={i}>{format(t)}</span>)}
      </div>
      <div className="dh-trend-plot" onMouseLeave={() => setHover(null)}>
        {[0, 1, 2].map((i) => <div key={i} className="dh-grid" style={{ top: `${i * 50}%` }} />)}
        <div className="dh-bars">
          {values.map((v, i) => (
            <div
              key={days[i]}
              className={`dh-bar-slot ${hover === i ? 'on' : ''}`}
              onMouseEnter={() => setHover(i)}
            >
              <div className="dh-bar" style={{ height: `${(v / max) * 100}%` }} />
            </div>
          ))}
        </div>
        {hover !== null && (
          <div
            className="dh-tip"
            style={{ left: `${((hover + 0.5) / values.length) * 100}%` }}
          >
            <strong>{format(values[hover])}</strong>
            <span>{label(days[hover])}</span>
          </div>
        )}
        <div className="dh-trend-x">
          <span>{label(days[0])}</span>
          <span>{label(days[Math.floor(days.length / 2)])}</span>
          <span>Today</span>
        </div>
      </div>
      {total === 0 && <p className="dh-empty-note">Nothing in the last 30 days yet.</p>}
    </div>
  );
}

/// Naam + patli bar (skills, shehar, padhai).
function BarList({ items, color, empty }) {
  if (!items.length) return <p className="dh-muted">{empty}</p>;
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <ul className="dh-barlist">
      {items.map((it) => (
        <li key={it.name}>
          <div className="dh-barlist-row">
            <span className="dh-barlist-name" title={it.name}>{it.name}</span>
            <span className="dh-barlist-val">{num(it.count)}</span>
          </div>
          <div className="dh-barlist-track">
            <div style={{ width: `${(it.count / max) * 100}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

const METRICS = [
  { key: 'workers', label: 'New workers', format: num },
  { key: 'vendors', label: 'New vendors', format: num },
  { key: 'jobs', label: 'Jobs posted', format: num },
  { key: 'applications', label: 'Applications', format: num },
  { key: 'revenue', label: 'Revenue', format: inr },
];

const ACTIVITY_LABEL = {
  worker: 'Worker', vendor: 'Vendor', job: 'Job', application: 'Application', payment: 'Payment',
};

export default function DashboardHome() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [metric, setMetric] = useState('workers');
  const [adminName, setAdminName] = useState('');

  const logout = useCallback(() => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    navigate('/admin/login');
  }, [navigate]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data: res } = await api.get('/stats/dashboard');
      setData(res.data);
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) return logout();
      setError(err.response?.data?.message || 'Could not load the dashboard.');
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    load();
    api.get('/profile/me')
      .then(({ data: res }) => {
        const name = res?.data?.user?.name || '';
        if (name) setAdminName(name.split(' ')[0]);
      })
      .catch(() => { /* naam na mile to sirf greeting */ });
  }, [load]);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  // ── Loading / error ──────────────────────────────────────────────
  if (!data) {
    return (
      <div className="dh-page">
        <Sidebar onLogout={logout} />
        <main className="dh-main">
          <div className="dh-topbar">
            <div className="dh-mobile-spacer" aria-hidden="true" />
            <div>
              <p className="dh-eyebrow">{today}</p>
              <h1>{greeting}{adminName ? `, ${adminName}` : ''}</h1>
            </div>
          </div>
          {error ? (
            <div className="dh-card dh-error">
              <p>{error}</p>
              <button type="button" className="dh-btn" onClick={load}>Try again</button>
            </div>
          ) : (
            <div className="dh-skeleton">
              <div className="sk sk-row" />
              <div className="sk-grid">{[...Array(6)].map((_, i) => <div key={i} className="sk sk-tile" />)}</div>
              <div className="sk sk-chart" />
            </div>
          )}
        </main>
      </div>
    );
  }

  const { workers, vendors, jobs, applications, revenue, subscriptions, series, skills, cities, education, queue, activity } = data;

  const attention = [
    {
      key: 'workers', icon: UserCheck, count: workers.pending, label: 'workers waiting for verification',
      oldest: queue.workers[0]?.createdAt, to: '/admin/pending-verifications',
    },
    {
      key: 'vendors', icon: Store, count: vendors.pending, label: 'vendors waiting for verification',
      oldest: queue.vendors[0]?.createdAt, to: '/admin/vendors',
    },
    {
      key: 'jobs', icon: Briefcase, count: jobs.pendingApproval, label: 'jobs waiting for approval',
      oldest: queue.jobs[0]?.createdAt, to: '/admin/requirements',
    },
    {
      key: 'plans', icon: CalendarClock, count: subscriptions.expiringIn7Days, label: 'plans expire in the next 7 days',
      to: '/admin/revenue',
    },
  ];
  const pendingTotal = attention.reduce((a, b) => a + b.count, 0);

  const kpis = [
    {
      label: 'Workers', value: num(workers.total), sub: `${num(workers.verified)} verified`,
      cur: workers.new30, prev: workers.prev30, spark: series.workers, to: '/admin/workers',
    },
    {
      label: 'Vendors', value: num(vendors.total), sub: `${num(vendors.verified)} verified`,
      cur: vendors.new30, prev: vendors.prev30, spark: series.vendors, to: '/admin/vendors',
    },
    {
      label: 'Live jobs', value: num(jobs.live), sub: `${num(jobs.total)} posted in total`,
      cur: jobs.new30, prev: jobs.prev30, spark: series.jobs, to: '/admin/requirements',
    },
    {
      label: 'Applications · 30 days', value: num(applications.new30), sub: `${num(applications.total)} all time`,
      cur: applications.new30, prev: applications.prev30, spark: series.applications,
    },
    {
      label: 'Active plans', value: num(subscriptions.total),
      sub: `${num(subscriptions.worker)} workers · ${num(subscriptions.vendor)} vendors`, to: '/admin/revenue',
    },
    {
      label: 'Revenue · 30 days', value: inr(revenue.last30), sub: `${inr(revenue.total)} all time`,
      cur: revenue.last30, prev: revenue.prev30, spark: series.revenue, to: '/admin/revenue',
    },
  ];

  const active = METRICS.find((m) => m.key === metric);
  const metricTotal = series[metric].reduce((a, b) => a + b, 0);

  // Funnel: har application kahan tak pahunchi
  const funnel = [
    { label: 'Waiting for vendor', value: applications.pending, tone: 'muted' },
    { label: 'Shortlisted', value: applications.shortlisted, tone: 'accent' },
    { label: 'Hired', value: applications.hired, tone: 'good' },
    { label: 'Not selected', value: applications.rejected, tone: 'bad' },
  ];
  const funnelMax = Math.max(1, ...funnel.map((f) => f.value));

  const eduItems = education
    .map((e) => ({ name: e.key ? educationText(e.key) : 'Not added yet', count: e.count, missing: !e.key }))
    .sort((a, b) => Number(a.missing) - Number(b.missing) || b.count - a.count);

  // Skills: kahan worker zyada, kahan maang zyada
  const demandNames = new Set(skills.demand.map((s) => s.name.toLowerCase()));
  const gaps = skills.demand.filter((d) => !skills.supply.some((s) => s.name.toLowerCase() === d.name.toLowerCase()));

  const verifyTotal = Math.max(1, workers.total);

  return (
    <div className="dh-page">
      <Sidebar onLogout={logout} />

      <main className="dh-main">
        {/* ── Top bar ─────────────────────────────────────────── */}
        <div className="dh-topbar">
          <div className="dh-mobile-spacer" aria-hidden="true" />
          <div>
            <p className="dh-eyebrow">{today}</p>
            <h1>{greeting}{adminName ? `, ${adminName}` : ''}</h1>
            <p className="dh-lede">
              {pendingTotal > 0
                ? `${pendingTotal} item${pendingTotal > 1 ? 's' : ''} need your attention. ${num(workers.new7)} new worker${workers.new7 === 1 ? '' : 's'} joined this week.`
                : `Nothing is waiting on you. ${num(workers.new7)} new worker${workers.new7 === 1 ? '' : 's'} joined this week.`}
            </p>
          </div>
          <div className="dh-top-actions">
            <span className="dh-updated">
              Updated {new Date(data.generatedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            </span>
            <button type="button" className="dh-icon-btn" onClick={load} disabled={loading} title="Refresh">
              <RefreshCw size={16} className={loading ? 'spin' : ''} />
            </button>
            <button type="button" className="dh-icon-btn" onClick={() => navigate('/admin/notifications')} title="Notifications">
              <Bell size={16} />
            </button>
          </div>
        </div>

        {/* ── Needs attention ─────────────────────────────────── */}
        <section className="dh-attention">
          {attention.map((a) => (
            <button
              type="button"
              key={a.key}
              className={`dh-attn ${a.count ? 'has' : ''}`}
              onClick={() => navigate(a.to)}
            >
              <a.icon size={18} />
              <div>
                <strong>{num(a.count)}</strong>
                <span>{a.label}</span>
                {a.count > 0 && a.oldest && (
                  <em>oldest waiting {waitingDays(a.oldest)}</em>
                )}
              </div>
              <ChevronRight size={16} className="dh-attn-go" />
            </button>
          ))}
        </section>

        {/* ── KPIs ───────────────────────────────────────────── */}
        <section className="dh-kpis">
          {kpis.map((k) => (
            <div
              key={k.label}
              className={`dh-kpi ${k.to ? 'link' : ''}`}
              onClick={() => k.to && navigate(k.to)}
              role={k.to ? 'button' : undefined}
              tabIndex={k.to ? 0 : undefined}
              onKeyDown={(e) => k.to && e.key === 'Enter' && navigate(k.to)}
            >
              <p className="dh-kpi-label">{k.label}</p>
              <p className="dh-kpi-value">{k.value}</p>
              <div className="dh-kpi-foot">
                <span className="dh-muted">{k.sub}</span>
                {k.cur !== undefined && <Delta cur={k.cur} prev={k.prev} />}
              </div>
              {k.spark && <Sparkline values={k.spark} />}
            </div>
          ))}
        </section>
        <p className="dh-footnote">Arrows compare the last 30 days with the 30 days before that.</p>

        {/* ── Trend ──────────────────────────────────────────── */}
        <section className="dh-card">
          <div className="dh-card-head">
            <div>
              <h2>Last 30 days</h2>
              <p className="dh-muted">
                {active.label}: <strong>{active.format(metricTotal)}</strong> in total
              </p>
            </div>
            <div className="dh-tabs" role="tablist">
              {METRICS.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  role="tab"
                  aria-selected={metric === m.key}
                  className={metric === m.key ? 'on' : ''}
                  onClick={() => setMetric(m.key)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <TrendChart days={series.days} values={series[metric]} format={active.format} />
        </section>

        {/* ── Skills + funnel ────────────────────────────────── */}
        <section className="dh-two">
          <div className="dh-card">
            <div className="dh-card-head">
              <div>
                <h2>Skills: workers vs jobs</h2>
                <p className="dh-muted">What workers offer, and what vendors are asking for.</p>
              </div>
            </div>
            <div className="dh-split">
              <div>
                <h3>Workers have</h3>
                <BarList
                  items={skills.supply.map((s) => ({ ...s, name: s.name }))}
                  color="var(--dh-accent)"
                  empty="No worker skills yet."
                />
              </div>
              <div>
                <h3>Jobs need (workers)</h3>
                <BarList items={skills.demand} color="var(--dh-warm)" empty="No approved jobs yet." />
              </div>
            </div>
            {gaps.length > 0 && (
              <p className="dh-insight">
                No registered worker has <strong>{gaps.map((g) => g.name).slice(0, 3).join(', ')}</strong> as
                their main skill — worth reaching out to workers in this trade.
              </p>
            )}
            {gaps.length === 0 && demandNames.size > 0 && (
              <p className="dh-insight ok">Every skill vendors asked for has at least one worker.</p>
            )}
          </div>

          <div className="dh-card">
            <div className="dh-card-head">
              <div>
                <h2>Where applications stand</h2>
                <p className="dh-muted">{num(applications.total)} applications in total.</p>
              </div>
            </div>
            <ul className="dh-funnel">
              {funnel.map((f) => (
                <li key={f.label}>
                  <span>{f.label}</span>
                  <div className="dh-funnel-track">
                    <div className={`t-${f.tone}`} style={{ width: `${(f.value / funnelMax) * 100}%` }} />
                  </div>
                  <strong>{num(f.value)}</strong>
                </li>
              ))}
            </ul>
            <div className="dh-verify">
              <h3>Worker verification</h3>
              <div className="dh-stack" aria-hidden="true">
                <div className="t-good" style={{ width: `${(workers.verified / verifyTotal) * 100}%` }} />
                <div className="t-warn" style={{ width: `${(workers.pending / verifyTotal) * 100}%` }} />
                <div className="t-bad" style={{ width: `${(workers.rejected / verifyTotal) * 100}%` }} />
              </div>
              <div className="dh-legend">
                <span><i className="t-good" />Verified {num(workers.verified)}</span>
                <span><i className="t-warn" />Pending {num(workers.pending)}</span>
                <span><i className="t-bad" />Rejected {num(workers.rejected)}</span>
              </div>
            </div>
          </div>
        </section>

        {/* ── Cities + education ─────────────────────────────── */}
        <section className="dh-two">
          <div className="dh-card">
            <div className="dh-card-head"><h2>Top worker cities</h2></div>
            <BarList items={cities} color="var(--dh-accent)" empty="No cities yet." />
          </div>
          <div className="dh-card">
            <div className="dh-card-head"><h2>Worker education</h2></div>
            <BarList items={eduItems} color="var(--dh-sage)" empty="No workers yet." />
          </div>
        </section>

        {/* ── Queue + activity ───────────────────────────────── */}
        <section className="dh-two">
          <div className="dh-card">
            <div className="dh-card-head">
              <div>
                <h2>Waiting the longest</h2>
                <p className="dh-muted">Oldest first. Click to review.</p>
              </div>
            </div>
            {queue.workers.length + queue.vendors.length + queue.jobs.length === 0 ? (
              <p className="dh-allclear"><CheckCircle2 size={18} /> All caught up.</p>
            ) : (
              <ul className="dh-queue">
                {queue.workers.map((w) => (
                  <li key={w._id} onClick={() => navigate(`/admin/workers/${w._id}`)}>
                    <span className="dh-tag">Worker</span>
                    <div>
                      <strong>{w.name || 'Unnamed worker'}</strong>
                      <span>{[w.primarySkill, w.city].filter(Boolean).join(' · ') || 'Profile incomplete'}</span>
                    </div>
                    <em>{waitingDays(w.createdAt)}</em>
                  </li>
                ))}
                {queue.vendors.map((v) => (
                  <li key={v._id} onClick={() => navigate(`/admin/vendors/${v._id}`)}>
                    <span className="dh-tag warm">Vendor</span>
                    <div>
                      <strong>{v.companyName || v.name || 'Unnamed vendor'}</strong>
                      <span>{[v.name !== v.companyName ? v.name : null, v.city].filter(Boolean).join(' · ')}</span>
                    </div>
                    <em>{waitingDays(v.createdAt)}</em>
                  </li>
                ))}
                {queue.jobs.map((j) => (
                  <li key={j._id} onClick={() => navigate(`/admin/requirements/${j._id}`)}>
                    <span className="dh-tag sage">Job</span>
                    <div>
                      <strong>{j.title || 'Job'}</strong>
                      <span>{[j.company, (j.location || '').split(',')[0]].filter(Boolean).join(' · ')}</span>
                    </div>
                    <em>{waitingDays(j.createdAt)}</em>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="dh-card">
            <div className="dh-card-head"><h2>Latest activity</h2></div>
            {activity.length === 0 ? (
              <p className="dh-muted">Nothing yet.</p>
            ) : (
              <ol className="dh-feed">
                {activity.map((a) => (
                  <li key={`${a.kind}-${a.id}`}>
                    <span className={`dh-dot k-${a.kind}`} title={ACTIVITY_LABEL[a.kind]} />
                    <p><strong>{a.title}</strong> {a.text}</p>
                    <time>{since(a.at)}</time>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>

        <p className="dh-classic-link">
          Prefer the old view? <button type="button" onClick={() => navigate('/admin/dashboard-classic')}>Open classic dashboard</button>
        </p>
      </main>
    </div>
  );
}
