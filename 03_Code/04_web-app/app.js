/* ==========================================================================
   Health Hub — app.js
   Clinical Telemetry Dashboard + Voice Agent (AWS live & Demo modes)
   ========================================================================== */

// ========== DOM References ==========
const navBtns = document.querySelectorAll('.nav-btn');
const panels = document.querySelectorAll('.panel');
const chatPanel = document.getElementById('chat-panel');
const toggleChatBtn = document.getElementById('toggle-chat');
const closeChatBtn = document.getElementById('chat-close');
const chatArea = document.getElementById('chat');
const orb = document.getElementById('orb');
const statusText = document.getElementById('statusText');
const headerDate = document.getElementById('header-date');
const panelHeading = document.getElementById('panel-heading');
const menuToggle = document.getElementById('menu-toggle');
const sidebar = document.getElementById('sidebar');
const sidebarBackdrop = document.getElementById('sidebar-backdrop');
const themeToggle = document.getElementById('theme-toggle');
const refreshBtn = document.getElementById('refresh-btn');

// ========== State ==========
let profileData = null;
let vitalsData = null;
let sessionData = null;
let sessionsList = [];
let selectedSession = null;
let recentMeasurements = [];
let alertsData = null;
let latestData = null;
let activePanel = 'overview';
const charts = {};

const PANEL_TITLES = {
  overview: 'Overview',
  sleep: 'EEG & Sleep',
  vitals: 'Vitals',
  alerts: 'Alerts',
};

const DEVICE_LABELS = {
  magene_h303: 'Magene H303',
  muse2: 'Muse 2',
  muse2_ppg: 'Muse 2 PPG',
  yuwell_yx110: 'Yuwell YX110',
  simulator: 'Simulator',
};

const BAND_COLORS = {
  delta: '#4f46e5',
  theta: '#0284c7',
  alpha: '#0d9488',
  beta: '#d97706',
};

const STR = {
  'status.idle': 'Tap to start',
  'status.listening': 'Listening... go ahead',
  'status.thinking': 'Processing your question...',
  'status.speaking': 'Assistant is replying...',
  'status.connectFail': 'Cannot connect to Voice Agent',
  'status.connError': 'Voice Agent connection error',
  'status.micError': 'Microphone access error: ',
  'status.audioFail': "Couldn't play audio: ",
  'transcript.hint': 'Listening... say something',
  'transcript.you': 'You:',
  'chat.cleared': 'Conversation cleared. Tap the orb to talk again.',
};

function t(key) { return STR[key] ?? key; }

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDevice(id) {
  if (!id) return 'Unknown sensor';
  return DEVICE_LABELS[id] || id.replace(/_/g, ' ');
}

function formatVNTime(ts, withDate = true) {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '—';
  const opts = withDate
    ? { timeZone: 'Asia/Ho_Chi_Minh', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }
    : { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false };
  return d.toLocaleString('en-GB', opts);
}

function formatDuration(sec) {
  const s = Number(sec);
  if (!Number.isFinite(s) || s <= 0) return '—';
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.round((s % 3600) / 60);
    return `${h}h ${m}m`;
  }
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return m > 0 ? `${m}m ${String(r).padStart(2, '0')}s` : `${r}s`;
}

function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '—';
}

function setPill(el, cls, label) {
  if (!el) return;
  el.className = `status-pill ${cls}`;
  el.textContent = label;
}

function hrStatus(bpm) {
  if (!Number.isFinite(bpm) || bpm <= 0) return { cls: 'neutral', label: 'No data' };
  if (bpm < 50) return { cls: 'warning', label: 'Low' };
  if (bpm > 100) return { cls: 'warning', label: 'Elevated' };
  return { cls: 'normal', label: 'Normal' };
}

function spo2Status(pct) {
  if (!Number.isFinite(pct) || pct <= 0) return { cls: 'neutral', label: 'No data' };
  if (pct < 90) return { cls: 'critical', label: 'Critical' };
  if (pct < 95) return { cls: 'warning', label: 'Mild Low' };
  return { cls: 'normal', label: 'Normal' };
}

function hasEegData(session) {
  const eeg = session?.summary_insights?.average_eeg;
  if (!eeg) return false;
  return (eeg.alpha || 0) + (eeg.beta || 0) + (eeg.theta || 0) + (eeg.delta || 0) > 0;
}

function aggregateSpo2PerMinute(items) {
  const map = new Map();
  [...items]
    .filter(m => m && m.timestamp && Number.isFinite(Number(m.spo2_pct)))
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    .forEach(m => map.set(m.timestamp.slice(0, 16), m));
  return [...map.values()];
}

// ========== Theme Management ==========
function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  const moon = document.getElementById('theme-icon-moon');
  const sun = document.getElementById('theme-icon-sun');
  if (moon && sun) {
    moon.hidden = next === 'dark';
    sun.hidden = next === 'light';
  }
  themeToggle?.setAttribute('aria-label', next === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  try { localStorage.setItem('health_dashboard_theme', next); } catch (_) { /* ignore */ }
}

function getChartTheme() {
  const s = getComputedStyle(document.documentElement);
  return {
    text: s.getPropertyValue('--text-muted').trim() || '#64748b',
    textStrong: s.getPropertyValue('--text-primary').trim() || '#0f172a',
    grid: s.getPropertyValue('--border').trim() || '#e2e8f0',
    tooltipBg: s.getPropertyValue('--bg-elevated').trim() || '#ffffff',
    tooltipBorder: s.getPropertyValue('--border-strong').trim() || '#cbd5e1',
    rose: s.getPropertyValue('--rose').trim() || '#e11d48',
    sky: s.getPropertyValue('--sky').trim() || '#0284c7',
    teal: s.getPropertyValue('--teal').trim() || '#0d9488',
    amber: s.getPropertyValue('--amber').trim() || '#d97706',
    indigo: s.getPropertyValue('--indigo').trim() || '#4f46e5',
    dark: document.documentElement.dataset.theme === 'dark',
  };
}

function destroyChart(key) {
  if (charts[key]) {
    charts[key].destroy();
    delete charts[key];
  }
}

function baseTooltip() {
  const ct = getChartTheme();
  return {
    backgroundColor: ct.tooltipBg,
    titleColor: ct.textStrong,
    bodyColor: ct.text,
    borderColor: ct.tooltipBorder,
    borderWidth: 1,
    padding: 10,
    cornerRadius: 8,
    titleFont: { family: "'Plus Jakarta Sans', sans-serif", weight: '600', size: 12 },
    bodyFont: { family: "'JetBrains Mono', monospace", size: 11.5 },
  };
}

// ========== Init ==========
applyTheme((() => {
  try { return localStorage.getItem('health_dashboard_theme') || 'light'; }
  catch (_) { return 'light'; }
})());

document.addEventListener('DOMContentLoaded', async () => {
  setHeaderDate();
  setupNavigation();
  setupChat();
  setupSidebar();
  themeToggle?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    rerenderCurrentView();
  });
  refreshBtn?.addEventListener('click', () => location.reload());

  await loadAllData();
  renderProfile();
  updateConnectedSensors();
  renderOverview();
  updateAlertBadge();
});

function setHeaderDate() {
  const now = new Date();
  headerDate.textContent = now.toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
}

// ========== Data Loading ==========
const api = path => fetch(`${API_URL}${path}`)
  .then(r => { if (!r.ok) throw new Error(`GET ${path} ${r.status}`); return r.json(); });
const DEMO = typeof API_URL === 'undefined';

function emptySession() {
  return {
    metadata: { session_id: '—', session_type: '—', duration_seconds: 0, devices: [] },
    summary_insights: { overall_score: 0, average_vitals: {}, average_eeg: {}, alerts: [], ai_summary_bullets: [] },
    cognitive_states: { state_blocks: [], state_distribution: {} },
    eeg_series: [],
    vitals_series: [],
  };
}

async function loadAllData() {
  const statusPill = document.getElementById('data-status-pill');
  const statusLabel = document.getElementById('agent-status-text');
  const syncDot = document.getElementById('sync-dot');
  const syncText = document.getElementById('sync-text');

  try {
    const [profile, vitals, sessionsResp, measurementsResp, alerts, latest] = await Promise.all([
      fetch('data/user_profile.json').then(r => r.json()),
      DEMO ? fetch('data/daily_vitals.json').then(r => r.json()) : api('/vitals/daily').catch(() => null),
      DEMO ? fetch('data/active_session.json').then(r => r.json()).then(s => [s]) : api('/sessions?limit=10').catch(() => []),
      DEMO ? Promise.resolve([]) : api('/measurements?limit=60').catch(() => []),
      fetch('data/assistant_alerts.json').then(r => r.json()),
      DEMO ? Promise.resolve(null) : api('/vitals/latest').catch(() => null),
    ]);

    profileData = profile;
    const rawVitals = vitals || {};
    vitalsData = {
      heart_rate_log: [],
      blood_oxygen_log: [],
      workout_sessions: [],
      activities: { active_minutes: 0, calories_burned_kcal: 0 },
      metadata: { date: '' },
      ...rawVitals,
      daily_summary: { average_blood_pressure: {}, sleep_summary: {}, ...rawVitals.daily_summary },
    };

    sessionsList = (Array.isArray(sessionsResp) ? sessionsResp : []).map(s => ({
      eeg_series: [],
      vitals_series: [],
      ...s,
      metadata: { devices: [], ...s?.metadata },
      summary_insights: { alerts: [], ai_summary_bullets: [], average_vitals: {}, average_eeg: {}, ...s?.summary_insights },
      cognitive_states: { state_blocks: [], state_distribution: {}, ...s?.cognitive_states },
    }));

    sessionData = sessionsList[0] || emptySession();
    selectedSession = sessionsList.find(hasEegData) || sessionData;
    recentMeasurements = Array.isArray(measurementsResp) ? measurementsResp : [];
    alertsData = alerts;
    latestData = latest;

    if (DEMO) {
      statusPill.className = 'status-pill warning';
      statusLabel.textContent = 'DEMO DATA';
      syncDot.className = 'sync-dot demo';
      syncText.textContent = 'Sample dataset';
    } else {
      statusPill.className = 'status-pill normal';
      statusLabel.textContent = 'ONLINE';
      syncDot.className = 'sync-dot online';
      syncText.textContent = `AWS synced · ${sessionsList.length} sessions`;
    }

    // Check Voice Agent availability (EC2 may be stopped to save credit)
    if (AGENT_BASE) {
      fetch(`${AGENT_BASE}/api/config`, { signal: AbortSignal.timeout(3000) })
        .then(r => { if (!r.ok) throw new Error(r.status); })
        .catch(() => {
          toggleChatBtn.style.display = 'none';
          if (syncText) syncText.textContent += ' · Voice off';
        });
    }
  } catch (e) {
    console.error('Error loading data:', e);
    statusPill.className = 'status-pill critical';
    statusLabel.textContent = 'DATA ERROR';
    syncDot.className = 'sync-dot error';
    syncText.textContent = 'Connection error';
  }
}

// ========== Navigation ==========
function switchPanel(target) {
  activePanel = target;
  navBtns.forEach(b => b.classList.toggle('active', b.dataset.panel === target));
  panels.forEach(p => p.classList.toggle('active', p.id === `panel-${target}`));
  panelHeading.textContent = PANEL_TITLES[target] || 'Dashboard';

  if (target === 'overview') renderOverview();
  if (target === 'sleep') renderSleep();
  if (target === 'vitals') renderVitals();
  if (target === 'alerts') renderAlerts();

  if (window.innerWidth <= 900) {
    sidebar.classList.remove('open');
    sidebarBackdrop.classList.remove('open');
  }
}

function rerenderCurrentView() {
  switchPanel(activePanel);
}

function setupNavigation() {
  navBtns.forEach(btn => {
    btn.addEventListener('click', () => switchPanel(btn.dataset.panel));
  });
}

function setupSidebar() {
  const close = () => {
    sidebar.classList.remove('open');
    sidebarBackdrop.classList.remove('open');
  };
  menuToggle?.addEventListener('click', () => {
    const open = sidebar.classList.toggle('open');
    sidebarBackdrop.classList.toggle('open', open);
  });
  sidebarBackdrop?.addEventListener('click', close);
}

// ========== Connected Sensors (Sidebar) ==========
function updateConnectedSensors() {
  const seen = new Set();
  sessionsList.forEach(s => (s.metadata?.devices || []).forEach(d => seen.add(d)));
  if (latestData?.heart_rate?.source_device) seen.add(latestData.heart_rate.source_device);
  if (latestData?.spo2?.source_device) seen.add(latestData.spo2.source_device);
  if (recentMeasurements.length > 0) seen.add('yuwell_yx110');
  if (DEMO) ['muse2', 'magene_h303', 'yuwell_yx110'].forEach(d => seen.add(d));

  const map = [
    ['muse2', seen.has('muse2') || seen.has('muse2_ppg')],
    ['h303', seen.has('magene_h303')],
    ['yx110', seen.has('yuwell_yx110')],
  ];
  map.forEach(([id, active]) => {
    document.getElementById(`sensor-${id}`)?.classList.toggle('active', active);
    const st = document.getElementById(`sensor-${id}-state`);
    if (st) st.textContent = active ? (DEMO ? 'Sample' : 'Recorded') : 'Idle';
  });
}

// ========== Profile ==========
function renderProfile() {
  if (!profileData) return;
  const d = profileData.demographics;
  const genderText = d.gender === 'male' ? 'Male' : d.gender === 'female' ? 'Female' : 'Other';
  document.getElementById('profile-name').textContent = `Subject ${profileData.metadata.user_id.split('-').pop()}`;
  document.getElementById('profile-meta').textContent = `${d.age} yrs · ${genderText} · ${d.height_cm} cm / ${d.weight_kg} kg`;
  document.getElementById('stat-bmi').textContent = d.calculated_metrics.bmi.toFixed(1);
  document.getElementById('stat-bmr').textContent = `${d.calculated_metrics.bmr_kcal} kcal`;
  document.getElementById('stat-maxhr').textContent = `${profileData.physiological_baselines.max_heart_rate} bpm`;
  const bp = profileData.physiological_baselines.blood_pressure_baseline;
  document.getElementById('stat-bp').textContent = `${bp.systolic}/${bp.diastolic}`;
}

// ========== Overview Panel ==========
function renderOverview() {
  if (!vitalsData || !sessionData) return;

  // 1. Heart Rate KPI
  const hrLog = vitalsData.heart_rate_log || [];
  const hrVal = !DEMO && latestData?.heart_rate?.bpm
    ? Number(latestData.heart_rate.bpm)
    : (hrLog.length ? Number(hrLog[hrLog.length - 1].bpm) : null);
  const hrMeta = !DEMO && latestData?.heart_rate
    ? `${formatDevice(latestData.heart_rate.source_device)} · ${formatVNTime(latestData.heart_rate.timestamp)}`
    : (hrLog.length ? `${formatDevice(hrLog[hrLog.length - 1].source_device)} · ${formatVNTime(hrLog[hrLog.length - 1].timestamp)}` : 'No readings recorded');
  const hSt = hrStatus(hrVal);
  document.getElementById('ov-hr').textContent = hrVal ?? '—';
  document.getElementById('ov-hr-meta').textContent = hrMeta;
  setPill(document.getElementById('ov-hr-status'), hSt.cls, hSt.label);
  document.getElementById('stat-card-hr').classList.toggle('is-warning', hSt.cls === 'warning');

  // 2. SpO2 KPI
  const spo2Val = !DEMO && latestData?.spo2?.spo2_pct
    ? Number(latestData.spo2.spo2_pct)
    : (vitalsData.daily_summary?.average_blood_oxygen_pct ?? null);
  const spo2Meta = !DEMO && latestData?.spo2
    ? `${formatDevice(latestData.spo2.source_device)} · ${formatVNTime(latestData.spo2.timestamp)}`
    : (spo2Val != null ? `Daily average · ${vitalsData.metadata?.date || 'Sample'}` : 'No SpO₂ readings');
  const sSt = spo2Status(spo2Val);
  document.getElementById('ov-spo2').textContent = spo2Val ?? '—';
  document.getElementById('ov-spo2-meta').textContent = spo2Meta;
  setPill(document.getElementById('ov-spo2-status'), sSt.cls, sSt.label);
  document.getElementById('stat-card-spo2').classList.toggle('is-critical', sSt.cls === 'critical');

  // 3. Sleep Score (Demo) OR Latest EEG Alpha (Live)
  const sleepSummary = vitalsData.daily_summary?.sleep_summary || {};
  const eegSession = sessionsList.find(hasEegData);
  if (sleepSummary.sleep_score) {
    const hrs = sleepSummary.total_sleep_seconds ? (sleepSummary.total_sleep_seconds / 3600).toFixed(1) : null;
    document.getElementById('ov-third-label').textContent = 'Sleep Score';
    document.getElementById('ov-sleep').textContent = sleepSummary.sleep_score;
    document.getElementById('ov-third-unit').textContent = 'pts';
    document.getElementById('ov-third-meta').textContent = hrs ? `${hrs}h total sleep` : 'Overnight summary';
    setPill(document.getElementById('ov-third-status'), sleepSummary.sleep_score >= 75 ? 'normal' : 'warning', sleepSummary.sleep_score >= 75 ? 'Good' : 'Fair');
  } else if (eegSession) {
    const alphaPct = (eegSession.summary_insights.average_eeg.alpha * 100).toFixed(1);
    document.getElementById('ov-third-label').textContent = 'EEG Alpha';
    document.getElementById('ov-sleep').textContent = alphaPct;
    document.getElementById('ov-third-unit').textContent = '% rel';
    document.getElementById('ov-third-meta').textContent = `Muse 2 · ${formatVNTime(eegSession.metadata.timestamp_start)}`;
    setPill(document.getElementById('ov-third-status'), 'info', '8–12 Hz');
  } else {
    document.getElementById('ov-third-label').textContent = 'EEG Alpha';
    document.getElementById('ov-sleep').textContent = '—';
    document.getElementById('ov-third-unit').textContent = '% rel';
    document.getElementById('ov-third-meta').textContent = 'No Muse 2 session';
    setPill(document.getElementById('ov-third-status'), 'neutral', 'No data');
  }

  // 4. Blood Pressure KPI
  const bp = vitalsData.daily_summary?.average_blood_pressure || {};
  if (bp.systolic && bp.diastolic) {
    document.getElementById('ov-bp').textContent = `${bp.systolic}/${bp.diastolic}`;
    document.getElementById('ov-bp-meta').textContent = `Baseline ${profileData?.physiological_baselines?.blood_pressure_baseline?.systolic}/${profileData?.physiological_baselines?.blood_pressure_baseline?.diastolic}`;
    setPill(document.getElementById('ov-bp-status'), 'normal', 'Normal');
  } else {
    document.getElementById('ov-bp').textContent = '—';
    document.getElementById('ov-bp-meta').textContent = 'No BP sensor connected';
    setPill(document.getElementById('ov-bp-status'), 'neutral', 'No sensor');
  }

  renderHRDailyChart();
  renderSessionSnapshot(eegSession || sessionData);
  renderRecentSessionsTable();
  renderInsights();
}

function renderHRDailyChart() {
  destroyChart('hrDaily');
  const canvas = document.getElementById('chart-hr-daily');
  if (!canvas) return;
  const ct = getChartTheme();
  const hrLog = vitalsData.heart_rate_log || [];

  let labels = [];
  let values = [];
  let metas = [];

  if (hrLog.length >= 2) {
    document.getElementById('hr-chart-title').textContent = 'Heart Rate Today';
    document.getElementById('hr-chart-sub').textContent = `Daily log (${vitalsData.metadata?.date || 'sample'}) · normal resting guide 60–100 bpm`;
    document.getElementById('hr-chart-badge').textContent = DEMO ? 'Sample 24h' : 'Daily Log';
    labels = hrLog.map(d => formatVNTime(d.timestamp, false));
    values = hrLog.map(d => Number(d.bpm));
    metas = hrLog.map(d => formatDevice(d.source_device));
  } else if (sessionsList.length > 0) {
    document.getElementById('hr-chart-title').textContent = 'Session Heart Rate Trend';
    document.getElementById('hr-chart-sub').textContent = 'Mean BPM across recorded AWS sessions · dashed upper resting bound 100 bpm';
    document.getElementById('hr-chart-badge').textContent = `${sessionsList.length} Sessions`;
    const chronological = [...sessionsList].reverse();
    labels = chronological.map(s => formatVNTime(s.metadata?.timestamp_start, true));
    values = chronological.map(s => Number(s.summary_insights?.average_vitals?.heart_rate_bpm || 0));
    metas = chronological.map(s => `${capitalize(s.metadata?.session_type)} · ${formatDuration(s.metadata?.duration_seconds)} · ${formatDevice(s.summary_insights?.average_vitals?.heart_rate_source)}`);
  }

  const ref100 = labels.map(() => 100);
  const ctx = canvas.getContext('2d');
  charts.hrDaily = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Heart Rate (bpm)',
          data: values,
          borderColor: ct.rose,
          backgroundColor: (c) => {
            const g = c.chart.ctx.createLinearGradient(0, 0, 0, c.chart.height);
            g.addColorStop(0, ct.dark ? 'rgba(251,113,133,0.22)' : 'rgba(225,29,72,0.12)');
            g.addColorStop(1, 'rgba(225,29,72,0)');
            return g;
          },
          fill: true,
          tension: 0.35,
          borderWidth: 2.2,
          pointRadius: hrLog.length >= 2 ? 2.5 : 5,
          pointHoverRadius: 7,
          pointBackgroundColor: ct.rose,
          pointBorderColor: ct.dark ? '#111827' : '#ffffff',
          pointBorderWidth: 2,
        },
        {
          label: 'Resting Upper (100 bpm)',
          data: ref100,
          borderColor: ct.amber,
          borderDash: [5, 5],
          borderWidth: 1.25,
          pointRadius: 0,
          fill: false,
          tension: 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: true,
          position: 'top',
          align: 'end',
          labels: { color: ct.text, boxWidth: 10, boxHeight: 10, usePointStyle: true, font: { size: 11, family: "'Plus Jakarta Sans', sans-serif" } },
        },
        tooltip: {
          ...baseTooltip(),
          callbacks: {
            afterBody: (items) => {
              const idx = items[0]?.dataIndex;
              return idx != null && metas[idx] ? metas[idx] : '';
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: ct.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 }, maxTicksLimit: 8 },
        },
        y: {
          grid: { color: ct.grid },
          ticks: { color: ct.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 } },
          suggestedMin: 45,
          suggestedMax: 120,
        },
      },
    },
  });
}

function renderSessionSnapshot(targetSession) {
  const container = document.getElementById('session-snapshot');
  const activityWrap = document.getElementById('activity-wrap');
  const badge = document.getElementById('snapshot-badge');
  const title = document.getElementById('snapshot-title');
  const sub = document.getElementById('snapshot-sub');
  if (!container) return;

  const act = vitalsData.activities || {};
  const hasActivity = (act.active_minutes || 0) > 0 || (act.calories_burned_kcal || 0) > 0;

  if (DEMO && hasActivity) {
    title.textContent = 'Daily Activity';
    sub.textContent = 'Progress against daily targets';
    badge.textContent = 'Sample';
    container.innerHTML = '';
    activityWrap.hidden = false;
    renderActivityChart();
    return;
  }

  activityWrap.hidden = true;
  const latest = sessionData;
  const meta = latest?.metadata || {};
  const v = latest?.summary_insights?.average_vitals || {};
  title.textContent = 'Latest Session';
  sub.textContent = meta.timestamp_start ? formatVNTime(meta.timestamp_start) : 'No session recorded';
  badge.textContent = capitalize(meta.session_type);

  const devices = (meta.devices || []).map(d => `<span class="sensor-chip">${esc(formatDevice(d))}</span>`).join('')
    || '<span class="sensor-chip">No devices</span>';

  const eegSource = hasEegData(targetSession) ? targetSession : null;
  let eegHtml = '';
  if (eegSource) {
    const e = eegSource.summary_insights.average_eeg;
    const rows = [
      ['Delta', e.delta, BAND_COLORS.delta],
      ['Theta', e.theta, BAND_COLORS.theta],
      ['Alpha', e.alpha, BAND_COLORS.alpha],
      ['Beta', e.beta, BAND_COLORS.beta],
    ];
    eegHtml = `
      <div class="mini-eeg">
        <span class="mini-eeg-title">EEG Relative Bands (${esc(eegSource.metadata.session_id)})</span>
        ${rows.map(([name, val, color]) => {
          const pct = Math.max(0, Math.min(100, (val || 0) * 100));
          return `
            <div class="mini-bar-row">
              <span class="mini-bar-label">${name}</span>
              <div class="mini-bar-track"><div class="mini-bar-fill" style="width:${pct.toFixed(1)}%;background:${color}"></div></div>
              <span class="mini-bar-val">${pct.toFixed(1)}%</span>
            </div>`;
        }).join('')}
      </div>`;
  }

  container.innerHTML = `
    <div class="snapshot-kv">
      <div class="snapshot-cell">
        <span class="snapshot-label">Duration</span>
        <span class="snapshot-val">${esc(formatDuration(meta.duration_seconds))}</span>
      </div>
      <div class="snapshot-cell">
        <span class="snapshot-label">Avg HR</span>
        <span class="snapshot-val">${v.heart_rate_bpm ? `${esc(v.heart_rate_bpm)} bpm` : '—'}</span>
      </div>
      <div class="snapshot-cell">
        <span class="snapshot-label">HR Source</span>
        <span class="snapshot-val">${esc(formatDevice(v.heart_rate_source))}</span>
      </div>
      <div class="snapshot-cell">
        <span class="snapshot-label">Raw Archive</span>
        <span class="snapshot-val">${meta.raw_data_s3_key ? 'S3 Gzip' : 'Pending'}</span>
      </div>
    </div>
    <div class="chip-row">${devices}</div>
    ${eegHtml}
  `;
}

function renderActivityChart() {
  destroyChart('activity');
  const canvas = document.getElementById('chart-activity');
  if (!canvas) return;
  const ct = getChartTheme();
  const a = vitalsData.activities || {};
  const goalMin = 60;
  const goalCal = 2500;

  charts.activity = new Chart(canvas.getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: ['Active min', 'Calories'],
      datasets: [{
        data: [
          Math.min(((a.active_minutes || 0) / goalMin) * 100, 100),
          Math.min(((a.calories_burned_kcal || 0) / goalCal) * 100, 100),
        ],
        backgroundColor: [ct.teal, ct.amber],
        borderWidth: 0,
        borderRadius: 5,
        spacing: 3,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: { display: false },
        tooltip: {
          ...baseTooltip(),
          callbacks: { label: c => `${c.label}: ${Number(c.raw).toFixed(0)}%` },
        },
      },
    },
  });

  document.getElementById('activity-stats').innerHTML = `
    <div class="activity-row"><span>Active minutes</span><span class="mono"><strong>${a.active_minutes || 0}</strong> / ${goalMin}</span></div>
    <div class="activity-row"><span>Calories</span><span class="mono"><strong>${(a.calories_burned_kcal || 0).toLocaleString()}</strong> / ${goalCal.toLocaleString()}</span></div>
  `;
}

function renderRecentSessionsTable() {
  const tbody = document.getElementById('recent-sessions-body');
  const badge = document.getElementById('sessions-count-badge');
  if (!tbody) return;

  badge.textContent = String(sessionsList.length);
  if (!sessionsList.length) {
    tbody.innerHTML = '<tr class="non-clickable"><td colspan="6" class="empty-cell">No sessions found</td></tr>';
    return;
  }

  tbody.innerHTML = sessionsList.map((s, idx) => {
    const m = s.metadata || {};
    const v = s.summary_insights?.average_vitals || {};
    const hr = Number(v.heart_rate_bpm || 0);
    const devices = (m.devices || []).map(d => d === 'magene_h303' ? 'H303' : d === 'muse2' ? 'Muse 2' : d).join(', ') || '—';
    const archive = m.raw_data_s3_key
      ? '<span class="status-pill normal">S3</span>'
      : (DEMO ? '<span class="status-pill neutral">Demo</span>' : '<span class="status-pill neutral">—</span>');
    return `
      <tr data-session-idx="${idx}" title="Inspect session in EEG & Sleep">
        <td class="mono">${esc(formatVNTime(m.timestamp_start))}</td>
        <td>${esc(capitalize(m.session_type))}</td>
        <td>${esc(devices)}</td>
        <td class="num">${esc(formatDuration(m.duration_seconds))}</td>
        <td class="num">${hr > 0 ? `${hr} bpm` : '—'}</td>
        <td>${archive}</td>
      </tr>`;
  }).join('');

  tbody.querySelectorAll('tr[data-session-idx]').forEach(row => {
    row.addEventListener('click', () => {
      const idx = Number(row.dataset.sessionIdx);
      if (sessionsList[idx]) {
        selectedSession = sessionsList[idx];
        switchPanel('sleep');
      }
    });
  });
}

function renderInsights() {
  const list = document.getElementById('insight-list');
  const badge = document.getElementById('insights-badge');
  if (!list) return;

  const bullets = sessionData?.summary_insights?.ai_summary_bullets || [];
  if (bullets.length > 0) {
    badge.textContent = DEMO ? 'Sample AI' : 'Session AI';
    list.innerHTML = bullets.map(text => `<li><span class="insight-bullet"></span><span>${esc(text)}</span></li>`).join('');
    return;
  }

  badge.textContent = 'Live Rules';
  const items = [];
  if (latestData?.heart_rate?.bpm) {
    const hr = Number(latestData.heart_rate.bpm);
    const st = hrStatus(hr);
    items.push(`<strong>Heart Rate ${hr} bpm (${st.label}):</strong> measured via ${formatDevice(latestData.heart_rate.source_device)} at ${formatVNTime(latestData.heart_rate.timestamp)}.`);
  }
  if (latestData?.spo2?.spo2_pct) {
    const sp = Number(latestData.spo2.spo2_pct);
    const st = spo2Status(sp);
    items.push(`<strong>SpO₂ ${sp}% (${st.label}):</strong> spot reading via ${formatDevice(latestData.spo2.source_device)} at ${formatVNTime(latestData.spo2.timestamp)}.`);
  }
  const eegCount = sessionsList.filter(hasEegData).length;
  const s3Count = sessionsList.filter(s => s.metadata?.raw_data_s3_key).length;
  if (sessionsList.length > 0) {
    items.push(`<strong>Archive &amp; Coverage:</strong> ${s3Count}/${sessionsList.length} sessions backed up to S3 gzip; ${eegCount} include Muse 2 EEG band summaries.`);
  }
  items.push('<strong>Unmeasured Signals:</strong> Blood pressure (no hardware) and HRV (H303 repeats RR at 2 Hz) are intentionally omitted to avoid fabricated data.');
  list.innerHTML = items.map(html => `<li><span class="insight-bullet"></span><span>${html}</span></li>`).join('');
}

// ========== EEG & Sleep Panel ==========
function renderSleep() {
  const target = selectedSession || sessionData || emptySession();
  renderEegSessionPicker(target);

  const hasSeries = (target.eeg_series || []).length > 0;
  const hasBlocks = (target.cognitive_states?.state_blocks || []).length > 0;
  const hasDist = Object.keys(target.cognitive_states?.state_distribution || {}).length > 0;

  document.getElementById('hypnogram-card').hidden = !hasBlocks;
  document.getElementById('sleep-vitals-card').hidden = (target.vitals_series || []).length === 0;
  document.getElementById('sleep-scope-notice').hidden = hasBlocks;

  if (hasSeries) {
    renderEegSeriesChart(target);
  } else {
    renderEegBandBarChart(target);
  }

  if (hasDist) {
    renderSleepDistChart(target);
    document.getElementById('eeg-ratios').hidden = true;
  } else {
    renderEegCompositionChart(target);
  }

  if (hasBlocks) renderHypnogram(target);
  if ((target.vitals_series || []).length > 0) renderSleepVitals(target);
}

function renderEegSessionPicker(active) {
  const bar = document.getElementById('eeg-session-picker');
  const chips = document.getElementById('eeg-session-chips');
  if (!bar || !chips) return;

  if (DEMO || sessionsList.length <= 1) {
    bar.hidden = true;
    return;
  }
  bar.hidden = false;
  chips.innerHTML = sessionsList.map((s, idx) => {
    const isAct = s.metadata?.session_id === active.metadata?.session_id;
    const tag = hasEegData(s) ? 'EEG' : 'HR only';
    return `<button type="button" class="picker-chip${isAct ? ' active' : ''}" data-idx="${idx}">${esc(formatVNTime(s.metadata?.timestamp_start))} · ${tag}</button>`;
  }).join('');

  chips.querySelectorAll('.picker-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedSession = sessionsList[Number(btn.dataset.idx)];
      renderSleep();
    });
  });
}

function renderEegSeriesChart(session) {
  destroyChart('eeg');
  const ct = getChartTheme();
  const eeg = session.eeg_series;
  document.getElementById('eeg-chart-title').textContent = 'Overnight EEG Brainwaves';
  document.getElementById('eeg-chart-sub').textContent = 'Relative spectral power trajectory over sleep';
  document.getElementById('eeg-chart-badge').textContent = 'Time Series';

  const makeDs = (label, key, color) => ({
    label,
    data: eeg.map(d => d[key]),
    borderColor: color,
    backgroundColor: 'transparent',
    tension: 0.35,
    borderWidth: 2,
    pointRadius: 2.5,
    pointHoverRadius: 5,
  });

  charts.eeg = new Chart(document.getElementById('chart-eeg').getContext('2d'), {
    type: 'line',
    data: {
      labels: eeg.map(d => d.timestamp),
      datasets: [
        makeDs('Alpha (8–12 Hz)', 'alpha', BAND_COLORS.alpha),
        makeDs('Beta (12–30 Hz)', 'beta', BAND_COLORS.beta),
        makeDs('Theta (4–8 Hz)', 'theta', BAND_COLORS.theta),
        makeDs('Delta (1–4 Hz)', 'delta', BAND_COLORS.delta),
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { labels: { color: ct.text, usePointStyle: true, pointStyle: 'circle', font: { size: 11.5 } } },
        tooltip: baseTooltip(),
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: ct.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 } } },
        y: { grid: { color: ct.grid }, ticks: { color: ct.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 } }, min: 0, max: 0.7 },
      },
    },
  });
}

function renderEegBandBarChart(session) {
  destroyChart('eeg');
  const ct = getChartTheme();
  const e = session.summary_insights?.average_eeg || {};
  const hasAny = hasEegData(session);
  document.getElementById('eeg-chart-title').textContent = hasAny
    ? `EEG Relative Band Power — ${session.metadata?.session_id}`
    : 'EEG Relative Band Power';
  document.getElementById('eeg-chart-sub').textContent = hasAny
    ? 'Mean of 4 Muse 2 channels (TP9, AF7, AF8, TP10) · note frontal blink elevates Delta'
    : 'Muse 2 was not worn during this session — select an EEG session above';
  document.getElementById('eeg-chart-badge').textContent = hasAny ? 'Muse 2 · 256 Hz' : 'No EEG';

  const values = [
    ((e.delta || 0) * 100),
    ((e.theta || 0) * 100),
    ((e.alpha || 0) * 100),
    ((e.beta || 0) * 100),
  ];

  charts.eeg = new Chart(document.getElementById('chart-eeg').getContext('2d'), {
    type: 'bar',
    data: {
      labels: ['Delta (1–4 Hz)', 'Theta (4–8 Hz)', 'Alpha (8–12 Hz)', 'Beta (12–30 Hz)'],
      datasets: [{
        label: 'Relative Power (%)',
        data: values,
        backgroundColor: [BAND_COLORS.delta, BAND_COLORS.theta, BAND_COLORS.alpha, BAND_COLORS.beta],
        borderRadius: 6,
        maxBarThickness: 64,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          ...baseTooltip(),
          callbacks: { label: c => `${Number(c.raw).toFixed(2)}% relative power` },
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: ct.textStrong, font: { size: 12, weight: '500' } } },
        y: {
          grid: { color: ct.grid },
          ticks: { color: ct.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 }, callback: v => `${v}%` },
          beginAtZero: true,
          suggestedMax: 80,
        },
      },
    },
  });
}

function renderSleepDistChart(session) {
  destroyChart('sleepDist');
  const ct = getChartTheme();
  const dist = session.cognitive_states.state_distribution;
  document.getElementById('dist-chart-title').textContent = 'Sleep Stage Distribution';
  document.getElementById('dist-chart-sub').textContent = 'Share of total sleep duration';

  charts.sleepDist = new Chart(document.getElementById('chart-sleep-dist').getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: Object.keys(dist),
      datasets: [{
        data: Object.values(dist).map(v => (v * 100).toFixed(1)),
        backgroundColor: ['#d97706', '#0284c7', '#4338ca', '#7c3aed'],
        borderWidth: 0,
        borderRadius: 5,
        spacing: 3,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '64%',
      plugins: {
        legend: { position: 'bottom', labels: { color: ct.text, usePointStyle: true, pointStyle: 'circle', padding: 12, font: { size: 11.5 } } },
        tooltip: { ...baseTooltip(), callbacks: { label: c => `${c.label}: ${c.raw}%` } },
      },
    },
  });
}

function renderEegCompositionChart(session) {
  destroyChart('sleepDist');
  const ct = getChartTheme();
  const e = session.summary_insights?.average_eeg || {};
  const ratiosEl = document.getElementById('eeg-ratios');
  document.getElementById('dist-chart-title').textContent = 'Spectral Composition';
  document.getElementById('dist-chart-sub').textContent = '4-band share & key ratios';

  const vals = [e.delta || 0, e.theta || 0, e.alpha || 0, e.beta || 0];
  const sum = vals.reduce((a, b) => a + b, 0);

  charts.sleepDist = new Chart(document.getElementById('chart-sleep-dist').getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: ['Delta', 'Theta', 'Alpha', 'Beta'],
      datasets: [{
        data: sum > 0 ? vals.map(v => Number(((v / sum) * 100).toFixed(1))) : [1],
        backgroundColor: sum > 0 ? [BAND_COLORS.delta, BAND_COLORS.theta, BAND_COLORS.alpha, BAND_COLORS.beta] : [ct.grid],
        borderWidth: 0,
        borderRadius: 4,
        spacing: sum > 0 ? 3 : 0,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '64%',
      plugins: {
        legend: { display: sum > 0, position: 'bottom', labels: { color: ct.text, usePointStyle: true, pointStyle: 'circle', padding: 10, font: { size: 11.5 } } },
        tooltip: { enabled: sum > 0, ...baseTooltip(), callbacks: { label: c => `${c.label}: ${c.raw}%` } },
      },
    },
  });

  if (sum > 0) {
    ratiosEl.hidden = false;
    const fmt = (a, b) => (b > 0 ? (a / b).toFixed(2) : '—');
    ratiosEl.innerHTML = `
      <div class="ratio-cell"><span class="ratio-name">α / β</span><span class="ratio-val">${fmt(e.alpha, e.beta)}</span></div>
      <div class="ratio-cell"><span class="ratio-name">θ / α</span><span class="ratio-val">${fmt(e.theta, e.alpha)}</span></div>
      <div class="ratio-cell"><span class="ratio-name">θ / β</span><span class="ratio-val">${fmt(e.theta, e.beta)}</span></div>
    `;
  } else {
    ratiosEl.hidden = true;
  }
}

function renderHypnogram(session) {
  const canvas = document.getElementById('canvas-hypnogram');
  const blocks = session.cognitive_states?.state_blocks || [];
  if (!canvas || !blocks.length) return;
  const ct = getChartTheme();

  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);

  const W = rect.width;
  const H = rect.height;
  const padTop = 16;
  const padBottom = 32;
  const padLeft = 4;
  const padRight = 12;
  const chartW = W - padLeft - padRight;
  const chartH = H - padTop - padBottom;
  const totalDuration = blocks.reduce((s, b) => s + b.duration_seconds, 0);

  const stateLevel = { Awake: 0, REM: 1, Light: 2, Deep: 3 };
  const stateColors = { Awake: '#d97706', REM: '#7c3aed', Light: '#0284c7', Deep: '#4338ca' };
  const levelH = chartH / 3;
  const yForLevel = lvl => padTop + lvl * levelH;
  const xForTime = sec => padLeft + (sec / totalDuration) * chartW;

  ctx.strokeStyle = ct.grid;
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const y = yForLevel(i);
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(W - padRight, y);
    ctx.stroke();
  }

  let elapsed = 0;
  const steps = blocks.map(b => {
    const x1 = xForTime(elapsed);
    const x2 = xForTime(elapsed + b.duration_seconds);
    elapsed += b.duration_seconds;
    return { x1, x2, y: yForLevel(stateLevel[b.state] ?? 2), state: b.state };
  });

  const bottomY = yForLevel(3) + 4;
  steps.forEach(s => {
    const g = ctx.createLinearGradient(0, s.y, 0, bottomY);
    g.addColorStop(0, `${stateColors[s.state] || '#0284c7'}30`);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(s.x1, s.y, s.x2 - s.x1, bottomY - s.y);
  });

  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  steps.forEach((s, i) => {
    ctx.strokeStyle = stateColors[s.state] || '#0284c7';
    ctx.beginPath();
    if (i > 0) ctx.moveTo(s.x1, steps[i - 1].y);
    else ctx.moveTo(s.x1, s.y);
    ctx.lineTo(s.x1, s.y);
    ctx.lineTo(s.x2, s.y);
    ctx.stroke();
  });

  ctx.fillStyle = ct.text;
  ctx.font = '10.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  const startMs = new Date(blocks[0].start_time).getTime();
  const totalMs = new Date(blocks[blocks.length - 1].end_time).getTime() - startMs;
  for (let i = 0; i <= 5; i++) {
    const frac = i / 5;
    const d = new Date(startMs + frac * totalMs);
    ctx.fillText(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, padLeft + frac * chartW, H - 8);
  }

  const summaryEl = document.getElementById('hypnogram-summary');
  const dist = session.cognitive_states.state_distribution || {};
  const totalSec = session.metadata.duration_seconds || totalDuration;
  summaryEl.innerHTML = [
    ['Awake', 'awake'],
    ['REM', 'rem'],
    ['Light', 'light'],
    ['Deep', 'deep'],
  ].map(([key, cls]) => {
    const pct = dist[key] || 0;
    const mins = Math.round(pct * totalSec / 60);
    const hrs = Math.floor(mins / 60);
    const timeStr = hrs > 0 ? `${hrs}h ${mins % 60}m` : `${mins}m`;
    return `
      <div class="hyp-summary-item">
        <span class="hyp-summary-dot ${cls}"></span>
        <div class="hyp-summary-text">
          <span class="hyp-summary-label">${key}</span>
          <span class="hyp-summary-value">${timeStr} (${(pct * 100).toFixed(0)}%)</span>
        </div>
      </div>`;
  }).join('');
}

function renderSleepVitals(session) {
  destroyChart('sleepVitals');
  const ct = getChartTheme();
  const vs = session.vitals_series || [];
  charts.sleepVitals = new Chart(document.getElementById('chart-sleep-vitals').getContext('2d'), {
    type: 'line',
    data: {
      labels: vs.map(d => d.timestamp),
      datasets: [
        { label: 'Heart Rate (bpm)', data: vs.map(d => d.heart_rate), borderColor: ct.rose, tension: 0.35, borderWidth: 2, pointRadius: 2.5, yAxisID: 'y' },
        { label: 'HRV (ms)', data: vs.map(d => d.hrv), borderColor: ct.sky, tension: 0.35, borderWidth: 2, pointRadius: 2.5, yAxisID: 'y1' },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { labels: { color: ct.text, usePointStyle: true, font: { size: 11.5 } } }, tooltip: baseTooltip() },
      scales: {
        x: { grid: { display: false }, ticks: { color: ct.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 } } },
        y: { type: 'linear', position: 'left', grid: { color: ct.grid }, ticks: { color: ct.rose, font: { family: "'JetBrains Mono', monospace", size: 10.5 } }, title: { display: true, text: 'HR (bpm)', color: ct.rose } },
        y1: { type: 'linear', position: 'right', grid: { drawOnChartArea: false }, ticks: { color: ct.sky, font: { family: "'JetBrains Mono', monospace", size: 10.5 } }, title: { display: true, text: 'HRV (ms)', color: ct.sky } },
      },
    },
  });
}

// ========== Vitals Panel ==========
function renderVitals() {
  const ds = vitalsData?.daily_summary || {};
  const act = vitalsData?.activities || {};
  document.getElementById('vt-rhr').textContent = ds.resting_heart_rate_bpm ?? '—';
  document.getElementById('vt-rhr-meta').textContent = vitalsData?.metadata?.date ? `Day summary · ${vitalsData.metadata.date}` : 'No daily record yet';
  // shortcut: H303 RR repeats at a fixed 2 Hz, so session hrv_ms is not a real HRV (04_Data/gateway/session.py);
  // show it again once beat-to-beat RR or PPG HRV exists.
  document.getElementById('vt-hrv').textContent = '--';

  const spo2Val = ds.average_blood_oxygen_pct ?? latestData?.spo2?.spo2_pct ?? null;
  document.getElementById('vt-spo2').textContent = spo2Val ?? '—';
  document.getElementById('vt-spo2-meta').textContent = ds.average_blood_oxygen_pct != null
    ? `Daily average · ${vitalsData.metadata?.date}`
    : (latestData?.spo2 ? `Latest spot · ${formatVNTime(latestData.spo2.timestamp)}` : 'No SpO₂ readings');

  document.getElementById('vt-active').textContent = act.active_minutes ?? 0;
  document.getElementById('vt-cal').textContent = (act.calories_burned_kcal ?? 0).toLocaleString();

  renderHRZones();
  renderSpO2Chart();
  renderWorkouts();
}

function renderHRZones() {
  const zones = profileData?.physiological_baselines?.target_heart_rate_zones;
  const maxHR = profileData?.physiological_baselines?.max_heart_rate || 195;
  const container = document.getElementById('hr-zones');
  if (!container || !zones) return;

  document.getElementById('hr-zones-sub').textContent = `Proportional scale from 0 to Max HR (${maxHR} bpm)`;
  const cfg = [
    ['warm_up', 'Warm-up', '#0284c7'],
    ['fat_burn', 'Fat burn', '#0d9488'],
    ['aerobic', 'Aerobic', '#d97706'],
    ['anaerobic', 'Anaerobic', '#e11d48'],
  ];
  container.innerHTML = cfg.map(([key, label, color]) => {
    const z = zones[key];
    const left = Math.max(0, (z.min / maxHR) * 100);
    const width = Math.max(2, ((z.max - z.min) / maxHR) * 100);
    return `
      <div class="hr-zone-row">
        <span class="hr-zone-label" style="color:${color}">${label}</span>
        <div class="hr-zone-bar-wrap">
          <div class="hr-zone-bar" style="left:${left.toFixed(1)}%;width:${width.toFixed(1)}%;background:${color}"></div>
        </div>
        <span class="hr-zone-range">${z.min}–${z.max} bpm</span>
      </div>`;
  }).join('');
}

function renderSpO2Chart() {
  destroyChart('spo2');
  const canvas = document.getElementById('chart-spo2');
  if (!canvas) return;
  const ct = getChartTheme();

  let log = vitalsData?.blood_oxygen_log || [];
  const badge = document.getElementById('spo2-chart-badge');
  if (!log.length && recentMeasurements.length > 0) {
    log = aggregateSpo2PerMinute(recentMeasurements);
    badge.textContent = `${log.length} min buckets`;
  } else {
    badge.textContent = log.length ? `${log.length} readings` : 'No readings';
  }

  const labels = log.map(d => formatVNTime(d.timestamp, !DEMO));
  const values = log.map(d => Number(d.spo2_pct));
  const threshold = labels.map(() => 95);

  charts.spo2 = new Chart(canvas.getContext('2d'), {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'SpO₂ (%)',
          data: values,
          borderColor: ct.sky,
          backgroundColor: (c) => {
            const g = c.chart.ctx.createLinearGradient(0, 0, 0, c.chart.height);
            g.addColorStop(0, ct.dark ? 'rgba(56,189,248,0.22)' : 'rgba(2,132,199,0.14)');
            g.addColorStop(1, 'rgba(2,132,199,0)');
            return g;
          },
          fill: true,
          tension: 0.3,
          borderWidth: 2.2,
          pointRadius: 4.5,
          pointBackgroundColor: ct.sky,
          pointBorderColor: ct.dark ? '#111827' : '#ffffff',
          pointBorderWidth: 2,
          pointHoverRadius: 7,
        },
        {
          label: 'Low SpO₂ Threshold (95%)',
          data: threshold,
          borderColor: ct.amber,
          borderDash: [5, 5],
          borderWidth: 1.25,
          pointRadius: 0,
          fill: false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top', align: 'end', labels: { color: ct.text, usePointStyle: true, font: { size: 11 } } },
        tooltip: baseTooltip(),
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: ct.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 }, maxTicksLimit: 8 } },
        y: { grid: { color: ct.grid }, ticks: { color: ct.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 }, callback: v => `${v}%` }, min: 90, max: 100 },
      },
    },
  });
}

function renderWorkouts() {
  const container = document.getElementById('workout-list');
  const workouts = vitalsData?.workout_sessions || [];
  if (!container) return;

  if (!workouts.length) {
    container.innerHTML = '<div class="empty-state">No workout sessions recorded for this day.</div>';
    return;
  }

  container.innerHTML = workouts.map(w => {
    const tStr = `${formatVNTime(w.timestamp_start, false)} – ${formatVNTime(w.timestamp_end, false)}`;
    const mins = Math.round((w.duration_seconds || 0) / 60);
    return `
      <div class="workout-item">
        <div class="workout-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>
          </svg>
        </div>
        <div class="workout-details">
          <div class="workout-name">${esc(w.type)}</div>
          <div class="workout-time">${esc(tStr)} · ${mins} min</div>
        </div>
        <div class="workout-stats">
          <div class="workout-stat"><span class="workout-stat-val" style="color:var(--rose)">${w.average_heart_rate}</span><span class="workout-stat-label">Avg HR</span></div>
          <div class="workout-stat"><span class="workout-stat-val" style="color:var(--crit-text)">${w.max_heart_rate}</span><span class="workout-stat-label">Max HR</span></div>
          <div class="workout-stat"><span class="workout-stat-val" style="color:var(--amber)">${w.calories_burned_kcal}</span><span class="workout-stat-label">kcal</span></div>
        </div>
      </div>`;
  }).join('');
}

// ========== Alerts Panel ==========
function collectAlerts() {
  const list = [];
  if (!DEMO) {
    if (latestData?.heart_rate?.bpm > 100) {
      list.push({
        type: 'Elevated Heart Rate',
        severity: 'warning',
        message: `Latest reading is ${latestData.heart_rate.bpm} bpm from ${formatDevice(latestData.heart_rate.source_device)} (above resting upper bound 100 bpm).`,
        timestamp: latestData.heart_rate.timestamp,
        tag: 'Live',
      });
    } else if (latestData?.heart_rate?.bpm > 0 && latestData.heart_rate.bpm < 50) {
      list.push({
        type: 'Low Heart Rate',
        severity: 'warning',
        message: `Latest reading is ${latestData.heart_rate.bpm} bpm from ${formatDevice(latestData.heart_rate.source_device)} (below 50 bpm).`,
        timestamp: latestData.heart_rate.timestamp,
        tag: 'Live',
      });
    }
    if (latestData?.spo2?.spo2_pct && latestData.spo2.spo2_pct < 95) {
      list.push({
        type: 'Low SpO₂',
        severity: latestData.spo2.spo2_pct < 90 ? 'critical' : 'warning',
        message: `Latest reading is ${latestData.spo2.spo2_pct}% from ${formatDevice(latestData.spo2.source_device)}. Repeat the spot reading to verify.`,
        timestamp: latestData.spo2.timestamp,
        tag: 'Live',
      });
    }
  }

  (sessionData?.summary_insights?.alerts || []).forEach(a => {
    list.push({
      type: a.type.replace(/_/g, ' '),
      severity: a.severity || 'info',
      message: a.message,
      timestamp: sessionData.metadata?.timestamp_start,
      tag: DEMO ? 'Sample' : 'Session',
    });
  });

  if (DEMO && alertsData?.proactive_alerts) {
    alertsData.proactive_alerts.forEach(a => {
      list.push({
        type: a.vital_type.replace(/_/g, ' '),
        severity: a.value < a.threshold ? 'warning' : 'info',
        message: a.alert_text,
        timestamp: a.timestamp,
        tag: a.call_status || 'Sample',
      });
    });
  }
  return list;
}

function updateAlertBadge() {
  const badge = document.getElementById('alert-badge');
  if (!badge) return;
  const count = collectAlerts().length;
  badge.textContent = String(count);
  badge.classList.toggle('has-alerts', count > 0);
}

function renderAlerts() {
  const container = document.getElementById('alerts-container');
  const logsContainer = document.getElementById('health-logs');
  const countBadge = document.getElementById('alerts-count-badge');
  const list = collectAlerts();
  countBadge.textContent = String(list.length);
  updateAlertBadge();

  if (!list.length) {
    container.innerHTML = '<div class="empty-state">All monitored live vitals are within normal thresholds.</div>';
  } else {
    container.innerHTML = list.map(a => {
      const pillCls = a.severity === 'critical' ? 'critical' : a.severity === 'warning' ? 'warning' : 'info';
      return `
        <div class="alert-item severity-${esc(a.severity)}">
          <div class="alert-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
              <line x1="12" y1="9" x2="12" y2="13"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </div>
          <div class="alert-body">
            <div class="alert-head">
              <span class="alert-title">${esc(capitalize(a.type))}</span>
              <span class="status-pill ${pillCls}">${esc(a.tag)}</span>
            </div>
            <div class="alert-message">${esc(a.message)}</div>
            <div class="alert-meta">${esc(formatVNTime(a.timestamp))}</div>
          </div>
        </div>`;
    }).join('');
  }

  const logs = DEMO ? (alertsData?.voice_health_logs || []) : [];
  if (!logs.length) {
    document.getElementById('logs-source-note').textContent = DEMO
      ? 'No voice health logs in sample data'
      : 'Voice health logging API is not connected yet (available in Demo mode)';
    logsContainer.innerHTML = '<div class="empty-state">No structured voice logs recorded yet.</div>';
    return;
  }

  logsContainer.innerHTML = logs.map(log => `
    <div class="health-log-item">
      <span class="health-log-category">${esc(log.category)}</span>
      <span class="health-log-text">${esc(log.raw_statement)}</span>
    </div>`).join('');
}

// ========== Voice Agent Integration ==========
const AGENT_BASE = (typeof AGENT_URL !== 'undefined' && AGENT_URL) ? AGENT_URL : location.origin;
const AGENT_WS_URL = AGENT_BASE.replace(/^http/, 'ws') + '/ws';

let agentWs = null;
let agentAudioCtx = null;
let agentMicStream = null;
let agentWorkletNode = null;
let agentRunning = false;
let nextStartTime = 0;
let activeSources = [];
let shouldTransitionToListening = false;
let lastBubble = null;
let lastWho = null;

function setupChat() {
  toggleChatBtn?.addEventListener('click', () => {
    const open = chatPanel.classList.toggle('open');
    toggleChatBtn.classList.toggle('active', open);
  });
  closeChatBtn?.addEventListener('click', () => {
    chatPanel.classList.remove('open');
    toggleChatBtn.classList.remove('active');
  });
  document.getElementById('chat-reset')?.addEventListener('click', clearAgentHistory);
  orb?.addEventListener('click', () => (agentRunning ? stopAgent() : startAgent()));
}

// Build the English system instruction (Prompt B factual format — never fabricates missing values).
function buildSystemInstruction() {
  let prompt = 'You are an extremely friendly, warm health assistant that answers briefly (at most 2-3 sentences). '
    + 'You answer questions about the user\'s vital signs and health. '
    + 'Always reply in English. No markdown, emoji or lists, since the reply will be read aloud. '
    + 'Answer only from these facts. Never make up a number.\n\n';

  const vn = ts => new Date(ts).toLocaleString('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
  const { heart_rate: hr, spo2 } = latestData || {};
  prompt += hr ? `Current heart rate: ${hr.bpm} bpm (${hr.source_device}, ${vn(hr.timestamp)} Vietnam time).\n`
    : 'Current heart rate: not measured.\n';
  prompt += spo2 ? `Current SpO2: ${spo2.spo2_pct}% (${spo2.source_device}, ${vn(spo2.timestamp)} Vietnam time).\n`
    : 'Current SpO2: not measured.\n';

  if (profileData) {
    const d = profileData.demographics;
    const gender = d.gender === 'male' ? 'male' : 'female';
    prompt += `User profile: ${d.age} years old, ${gender}, ${d.height_cm} cm, ${d.weight_kg} kg, `
      + `BMI = ${d.calculated_metrics.bmi}, BMR = ${d.calculated_metrics.bmr_kcal} kcal.\n`;
  }

  if (vitalsData) {
    const s = vitalsData.daily_summary || {};
    const facts = [];
    if (s.resting_heart_rate_bpm) facts.push(`resting heart rate ${s.resting_heart_rate_bpm} bpm`);
    if (s.average_blood_pressure?.systolic) facts.push(`average blood pressure ${s.average_blood_pressure.systolic}/${s.average_blood_pressure.diastolic} mmHg`);
    if (s.average_blood_oxygen_pct) facts.push(`average SpO2 ${s.average_blood_oxygen_pct}%`);
    if (s.sleep_summary?.sleep_score) facts.push(`sleep score ${s.sleep_summary.sleep_score}/100 over ${(s.sleep_summary.total_sleep_seconds / 3600).toFixed(1)} h`);
    if (vitalsData.activities?.active_minutes) facts.push(`${vitalsData.activities.active_minutes} active minutes, ${vitalsData.activities.calories_burned_kcal} kcal`);
    if (!s.average_blood_pressure?.systolic) prompt += 'Blood pressure: not measured.\n';
    if (!s.sleep_summary?.sleep_score) prompt += 'Sleep: not measured.\n';
    if (facts.length && vitalsData.metadata?.date) prompt += `Daily summary for ${vitalsData.metadata.date}: ${facts.join(', ')}.\n`;
  }

  if (sessionData?.summary_insights) {
    const insights = sessionData.summary_insights;
    if (insights.ai_summary_bullets?.length) prompt += `AI analysis: ${insights.ai_summary_bullets.join('. ')}.\n`;
    if (insights.alerts?.length) prompt += `Alerts: ${insights.alerts.map(a => a.message).join('. ')}.\n`;
  }

  if (DEMO && alertsData?.proactive_alerts) {
    const active = alertsData.proactive_alerts.filter(a => a.call_status !== 'resolved');
    if (active.length) prompt += `Proactive alerts: ${active.map(a => a.alert_text).join('. ')}.\n`;
  }

  return prompt;
}

const WORKLET_CODE = `
class DS extends AudioWorkletProcessor {
  constructor(){ super(); this.ratio = sampleRate/16000; this.buf=[]; this.pos=0; }
  process(inputs){
    const ch = inputs[0][0]; if(!ch) return true;
    for(let i=0;i<ch.length;i++) this.buf.push(ch[i]);
    const out=[];
    while(Math.floor(this.pos) < this.buf.length){ out.push(this.buf[Math.floor(this.pos)]); this.pos+=this.ratio; }
    const consumed=Math.floor(this.pos); this.buf=this.buf.slice(consumed); this.pos-=consumed;
    if(out.length){
      const i16=new Int16Array(out.length);
      for(let i=0;i<out.length;i++){ let s=Math.max(-1,Math.min(1,out[i])); i16[i]=s<0?s*0x8000:s*0x7fff; }
      this.port.postMessage(i16.buffer,[i16.buffer]);
    }
    return true;
  }
}
registerProcessor('ds', DS);`;

async function startAgent() {
  stopAgentPlayback();
  try {
    agentMicStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch (e) {
    statusText.textContent = t('status.micError') + e.message;
    return;
  }

  const systemInstruction = buildSystemInstruction();
  agentWs = new WebSocket(`${AGENT_WS_URL}?system_instruction=${encodeURIComponent(systemInstruction)}`);
  agentWs.binaryType = 'arraybuffer';
  agentWs.onmessage = onAgentMessage;
  agentWs.onclose = () => { if (agentRunning) stopAgent(); };
  agentWs.onerror = (e) => {
    console.error('WebSocket error:', e);
    statusText.textContent = t('status.connError');
    setConnectionBadge(false);
  };

  try {
    await new Promise((resolve, reject) => {
      agentWs.onopen = resolve;
      setTimeout(() => reject(new Error('timeout')), 5000);
    });
  } catch (_) {
    statusText.textContent = t('status.connectFail');
    if (agentMicStream) agentMicStream.getTracks().forEach(tr => tr.stop());
    return;
  }

  agentAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (agentAudioCtx.state === 'suspended') await agentAudioCtx.resume();
  const blobURL = URL.createObjectURL(new Blob([WORKLET_CODE], { type: 'application/javascript' }));
  await agentAudioCtx.audioWorklet.addModule(blobURL);

  const src = agentAudioCtx.createMediaStreamSource(agentMicStream);
  agentWorkletNode = new AudioWorkletNode(agentAudioCtx, 'ds');
  agentWorkletNode.port.onmessage = (e) => {
    if (agentWs && agentWs.readyState === 1) agentWs.send(e.data);
  };
  src.connect(agentWorkletNode);
  const sink = agentAudioCtx.createGain();
  sink.gain.value = 0;
  agentWorkletNode.connect(sink);
  sink.connect(agentAudioCtx.destination);

  agentRunning = true;
  setConnectionBadge(true);
  setOrbState('listening');
}

function stopAgent() {
  agentRunning = false;
  setOrbState('idle');
  setConnectionBadge(false);
  if (agentWorkletNode) agentWorkletNode.disconnect();
  if (agentAudioCtx) agentAudioCtx.close();
  if (agentMicStream) agentMicStream.getTracks().forEach(tr => tr.stop());
  if (agentWs && agentWs.readyState === 1) agentWs.close();
  stopAgentPlayback();
  agentWs = agentAudioCtx = agentMicStream = agentWorkletNode = null;
  lastWho = null;
  lastBubble = null;
}

function stopAgentPlayback() {
  activeSources.forEach(src => { try { src.stop(); } catch (_) { /* ignore */ } });
  activeSources = [];
  nextStartTime = 0;
  shouldTransitionToListening = false;
}

function playPCMChunk(base64Audio) {
  if (!agentAudioCtx) return;
  const ctx = agentAudioCtx;
  if (ctx.state === 'suspended') ctx.resume();
  try {
    const raw = window.atob(base64Audio);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const view = new DataView(bytes.buffer);
    const numSamples = bytes.length / 2;
    const f32 = new Float32Array(numSamples);
    for (let i = 0; i < numSamples; i++) f32[i] = view.getInt16(i * 2, true) / 32768.0;

    const audioBuf = ctx.createBuffer(1, numSamples, 24000);
    audioBuf.copyToChannel(f32, 0);
    const source = ctx.createBufferSource();
    source.buffer = audioBuf;
    source.connect(ctx.destination);
    const now = ctx.currentTime;
    if (nextStartTime < now) nextStartTime = now + 0.01;
    source.start(nextStartTime);
    activeSources.push(source);
    source.onended = () => {
      activeSources = activeSources.filter(s => s !== source);
      if (!activeSources.length) {
        if (shouldTransitionToListening) {
          shouldTransitionToListening = false;
          setOrbState('listening');
        } else if (orb.classList.contains('speaking')) {
          setTimeout(() => {
            if (!activeSources.length && orb.classList.contains('speaking')) setOrbState('listening');
          }, 150);
        }
      }
    };
    nextStartTime += audioBuf.duration;
  } catch (err) {
    console.error('Error playing audio chunk:', err);
  }
}

function addAgentBubble(text, who) {
  const d = document.createElement('div');
  d.className = `chat-bubble ${who === 'user' ? 'user-bubble' : 'bot-bubble'}`;
  d.textContent = text;
  chatArea.appendChild(d);
  chatArea.scrollTop = chatArea.scrollHeight;
  return d;
}

function handleTextChunk(text, who) {
  if (lastWho === who && lastBubble) {
    lastBubble.textContent += text;
    chatArea.scrollTop = chatArea.scrollHeight;
  } else {
    lastBubble = addAgentBubble(text, who);
    lastWho = who;
  }
}

function setOrbState(s) {
  orb.className = 'mic-orb';
  const transBox = document.getElementById('live-transcript');
  if (s === 'listening') {
    orb.classList.add('listening');
    statusText.textContent = t('status.listening');
    if (transBox && agentRunning) {
      transBox.style.display = 'flex';
      transBox.textContent = t('transcript.hint');
    }
  } else if (s === 'thinking') {
    orb.classList.add('thinking');
    statusText.textContent = t('status.thinking');
  } else if (s === 'speaking') {
    orb.classList.add('speaking');
    statusText.textContent = t('status.speaking');
    if (transBox) transBox.style.display = 'none';
  } else {
    statusText.textContent = t('status.idle');
    if (transBox) {
      transBox.style.display = 'none';
      transBox.textContent = '';
    }
  }
}

function setConnectionBadge(connected) {
  const badge = document.getElementById('chat-connection-badge');
  const text = document.getElementById('chat-connection-text');
  if (!badge || !text) return;
  badge.className = `chat-connection-badge ${connected ? 'connected' : 'disconnected'}`;
  text.textContent = connected ? 'Live' : 'Offline';
}

function onAgentMessage(ev) {
  const m = JSON.parse(ev.data);
  const transBox = document.getElementById('live-transcript');
  if (m.type === 'state') {
    if (m.value === 'listening' && activeSources.length > 0) shouldTransitionToListening = true;
    else setOrbState(m.value);
  } else if (m.type === 'user') {
    addAgentBubble(m.text, 'user');
    lastWho = lastBubble = null;
  } else if (m.type === 'bot') {
    addAgentBubble(m.text, 'bot');
    lastWho = lastBubble = null;
  } else if (m.type === 'user_chunk') {
    handleTextChunk(m.text, 'user');
    setOrbState('listening');
    shouldTransitionToListening = false;
    if (transBox) {
      transBox.style.display = 'flex';
      transBox.textContent = `${t('transcript.you')} "${m.text}"`;
    }
  } else if (m.type === 'bot_chunk') {
    handleTextChunk(m.text, 'bot');
    setOrbState('speaking');
    if (transBox) transBox.style.display = 'none';
  } else if (m.type === 'interrupt') {
    stopAgentPlayback();
    lastWho = lastBubble = null;
    setOrbState('listening');
  } else if (m.type === 'audio') {
    stopAgentPlayback();
    new Audio(`data:${m.mime};base64,${m.data}`).play().catch(e => {
      statusText.textContent = t('status.audioFail') + e.message;
    });
  } else if (m.type === 'audio_chunk') {
    playPCMChunk(m.data);
    setOrbState('speaking');
  } else if (m.type === 'error') {
    addAgentBubble(`Error: ${m.text}`, 'bot');
    setOrbState('idle');
  }
}

function clearAgentHistory() {
  stopAgentPlayback();
  if (agentWs && agentWs.readyState === 1) agentWs.send('reset');
  chatArea.innerHTML = `<div class="meta-info"><p>${esc(t('chat.cleared'))}</p></div>`;
  lastWho = lastBubble = null;
}
