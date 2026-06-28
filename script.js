const passwordInput = document.getElementById('passwordInput');
const toggleBtn = document.getElementById('toggleBtn');
const analyzeBtn = document.getElementById('analyzeBtn');
const results = document.getElementById('results');
const themeToggle = document.getElementById('themeToggle');

let visible = false;

// Theme toggle
const STORAGE_KEY = 'psa-theme';

function applyTheme(theme) {
  document.body.classList.toggle('light-theme', theme === 'light');
  themeToggle.textContent = theme === 'light' ? '\uD83C\uDF19' : '\u2600\uFE0F';
}

function toggleTheme() {
  const next = document.body.classList.contains('light-theme') ? 'dark' : 'light';
  applyTheme(next);
  try { localStorage.setItem(STORAGE_KEY, next); } catch {}
}

(function initTheme() {
  let theme;
  try { theme = localStorage.getItem(STORAGE_KEY); } catch {}
  if (!theme) {
    try { theme = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'; } catch {}
  }
  applyTheme(theme || 'dark');
})();

themeToggle.addEventListener('click', toggleTheme);

const liveBar = document.getElementById('liveBar');
const meterPercent = document.getElementById('meterPercent');
const meterLabel = document.getElementById('meterLabel');

function lerpColor(score) {
  const stops = [
    { pos: 0, r: 239, g: 68, b: 68 },
    { pos: 25, r: 249, g: 115, b: 22 },
    { pos: 50, r: 234, g: 179, b: 8 },
    { pos: 75, r: 34, g: 208, b: 108 },
    { pos: 100, r: 16, g: 185, b: 129 },
  ];
  let low = stops[0];
  let high = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (score >= stops[i].pos && score <= stops[i + 1].pos) {
      low = stops[i];
      high = stops[i + 1];
      break;
    }
  }
  const t = (score - low.pos) / (high.pos - low.pos);
  const r = Math.round(low.r + (high.r - low.r) * t);
  const g = Math.round(low.g + (high.g - low.g) * t);
  const b = Math.round(low.b + (high.b - low.b) * t);
  return `rgb(${r},${g},${b})`;
}

const ratingLabels = [
  { max: 19, label: 'Very Weak' },
  { max: 39, label: 'Weak' },
  { max: 59, label: 'Medium' },
  { max: 79, label: 'Strong' },
  { max: 100, label: 'Very Strong' },
];

function getRatingLabel(score) {
  for (const r of ratingLabels) {
    if (score <= r.max) return r.label;
  }
  return 'Very Strong';
}

const checklistItems = document.querySelectorAll('.checklist-item');

const commonList = ['password', '123456', '12345678', 'qwerty', 'abc123', 'password123', 'admin'];

function updateChecklist(password) {
  const checks = {
    length: password.length >= 12,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
    common: !commonList.includes(password.toLowerCase()),
  };
  checklistItems.forEach(item => {
    const key = item.dataset.check;
    item.classList.toggle('checked', checks[key]);
  });
}

let lastDetails = null;

function updateResults(password) {
  if (!password) {
    liveBar.style.width = '0%';
    liveBar.style.background = '#4a5678';
    meterPercent.textContent = '—';
    meterPercent.style.color = '#4a5678';
    meterLabel.textContent = 'Enter a password';
    meterLabel.style.color = '#4a5678';
    updateChecklist('');
    results.innerHTML = `<p class="placeholder-text">Analysis results will appear here</p>`;
    return;
  }
  const { score, details } = analyze(password);
  lastDetails = { score, details };
  const color = lerpColor(score);
  liveBar.style.width = score + '%';
  liveBar.style.background = color;
  meterPercent.textContent = score + '%';
  meterPercent.style.color = color;
  meterLabel.textContent = getRatingLabel(score);
  meterLabel.style.color = color;
  updateChecklist(password);
  results.innerHTML = renderResults(score, details);
}

results.addEventListener('click', (e) => {
  if (e.target.id === 'exportBtn' && lastDetails) {
    generatePDF(lastDetails.score, lastDetails.details);
  }
});

passwordInput.addEventListener('input', () => {
  updateResults(passwordInput.value);
});

toggleBtn.addEventListener('click', () => {
  visible = !visible;
  passwordInput.type = visible ? 'text' : 'password';
  toggleBtn.textContent = visible ? 'Hide' : 'Show';
});

analyzeBtn.addEventListener('click', () => {
  if (!passwordInput.value) {
    results.innerHTML = `<p class="placeholder-text" style="color:#ef4444;">Please enter a password first.</p>`;
    return;
  }
  updateResults(passwordInput.value);
});

function analyze(password) {
  const len = password.length;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  let score = 0;

  if (len >= 16) score += 40;
  else if (len >= 12) score += 32;
  else if (len >= 10) score += 24;
  else if (len >= 8) score += 16;
  else if (len >= 6) score += 10;
  else score += Math.min(8, Math.floor(len * 1.5));

  const types = [hasUpper, hasLower, hasNumber, hasSpecial];
  const matchCount = types.filter(Boolean).length;
  score += matchCount * 10;

  if (matchCount >= 4) score += 20;
  else if (matchCount === 3) score += 10;
  else if (matchCount === 2) score += 5;

  score = Math.min(100, Math.max(0, Math.round(score)));

  let rating;
  let color;
  if (score <= 19) { rating = 'Very Weak'; color = '#ef4444'; }
  else if (score <= 39) { rating = 'Weak'; color = '#f97316'; }
  else if (score <= 59) { rating = 'Medium'; color = '#eab308'; }
  else if (score <= 79) { rating = 'Strong'; color = '#22d06c'; }
  else { rating = 'Very Strong'; color = '#10b981'; }

  const upperCount = (password.match(/[A-Z]/g) || []).length;
  const lowerCount = (password.match(/[a-z]/g) || []).length;
  const numberCount = (password.match(/[0-9]/g) || []).length;
  const specialCount = (password.match(/[^A-Za-z0-9]/g) || []).length;
  const uniqueCount = new Set(password).size;

  let pool = 0;
  if (hasLower) pool += 26;
  if (hasUpper) pool += 26;
  if (hasNumber) pool += 10;
  if (hasSpecial) pool += 33;
  const entropy = pool > 0 ? +(len * Math.log2(pool)).toFixed(1) : 0;

  let entropyLabel;
  if (entropy < 40) entropyLabel = 'Weak';
  else if (entropy <= 60) entropyLabel = 'Medium';
  else if (entropy <= 80) entropyLabel = 'Strong';
  else entropyLabel = 'Very Strong';

  const isCommon = commonList.includes(password.toLowerCase());

  const details = { len, hasUpper, hasLower, hasNumber, hasSpecial, rating, color, upperCount, lowerCount, numberCount, specialCount, uniqueCount, entropy, entropyLabel, isCommon };

  return { score, details };
}

function renderResults(score, details) {
  const { len, hasUpper, hasLower, hasNumber, hasSpecial, rating, color, upperCount, lowerCount, numberCount, specialCount, uniqueCount, entropy, entropyLabel, isCommon } = details;

  const checks = [
    { label: 'Length', pass: true, detail: `${len} character${len !== 1 ? 's' : ''}` },
    { label: 'Uppercase', pass: hasUpper },
    { label: 'Lowercase', pass: hasLower },
    { label: 'Numbers', pass: hasNumber },
    { label: 'Special characters', pass: hasSpecial },
    { label: 'Not commonly used', pass: !isCommon },
  ];

  const checkItems = checks.map(c =>
    `<div class="result-check ${c.pass ? 'pass' : 'fail'}">
      <span class="check-icon">${c.pass ? '&#10003;' : '&#10007;'}</span>
      <span>${c.label}${c.detail ? ` — <span class="check-detail">${c.detail}</span>` : ''}</span>
    </div>`
  ).join('');

  const stats = [
    { label: 'Password Length', value: len },
    { label: 'Uppercase Count', value: upperCount },
    { label: 'Lowercase Count', value: lowerCount },
    { label: 'Number Count', value: numberCount },
    { label: 'Special Character Count', value: specialCount },
    { label: 'Unique Character Count', value: uniqueCount },
  ];

  const statRows = stats.map(s =>
    `<div class="stat-row">
      <span class="stat-label">${s.label}</span>
      <span class="stat-value">${s.value}</span>
    </div>`
  ).join('');

  const crackTime = rating === 'Very Weak' ? 'Instantly'
    : rating === 'Weak' ? 'Several minutes'
    : rating === 'Medium' ? 'Several months'
    : rating === 'Strong' ? 'Several decades'
    : 'Centuries';

  return `
    <div class="result-scorebar">
      <div class="scorebar-track">
        <div class="scorebar-fill" style="width:${score}%; background:${color}; box-shadow: 0 0 10px ${color}44;"></div>
      </div>
      <span class="score-value" style="color:${color};">${score}/100</span>
    </div>
    <div class="result-rating" style="color:${color};">${rating}</div>
    ${isCommon ? `<div class="common-warning">This password is commonly used and highly insecure even if it meets complexity requirements.</div>` : ''}
    <div class="result-breakdown">${checkItems}</div>
    <div class="stats-panel">
      <div class="stats-title"><svg class="icon icon-chart-inline" viewBox="0 0 16 16" fill="none"><polyline points="1.5 12 5 7 8.5 9 14.5 2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M1.5 14.5h13" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg> Statistics</div>
      ${statRows}
    </div>
    <div class="entropy-panel">
      <div class="entropy-row">
        <span class="entropy-label"><svg class="icon icon-bulb-inline" viewBox="0 0 16 16" fill="none"><path d="M8 1.5a4.5 4.5 0 0 0-2.5 8.16c.72.54 1.1 1.16 1.1 1.84h2.8c0-.68.38-1.3 1.1-1.84A4.5 4.5 0 0 0 8 1.5z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M6.5 12.5h3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg> Password Entropy</span>
        <span class="entropy-value">${entropy} bits</span>
      </div>
      <div class="entropy-row">
        <span class="entropy-label">Entropy Rating</span>
        <span class="entropy-rating" style="color:${entropy < 40 ? '#f97316' : entropy <= 60 ? '#eab308' : entropy <= 80 ? '#22d06c' : '#10b981'};">${entropyLabel}</span>
      </div>
    </div>
    <div class="crack-time" style="color:${color};">
      <span class="crack-time-label">Estimated crack time:</span>
      <span class="crack-time-value">${crackTime}</span>
    </div>
    <button id="exportBtn" class="export-btn"><svg class="icon icon-doc" viewBox="0 0 16 16" fill="none"><path d="M3 1.5h6l4 4v9a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-12a1 1 0 0 1 1-1z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M9 1.5v4h4" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M5.5 8.5h5M5.5 11h5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg> Export Report (PDF)</button>
  `;
}

function generatePDF(score, details) {
  const { len, hasUpper, hasLower, hasNumber, hasSpecial, rating, color, upperCount, lowerCount, numberCount, specialCount, uniqueCount, entropy, entropyLabel, isCommon } = details;

  const crackTime = rating === 'Very Weak' ? 'Instantly'
    : rating === 'Weak' ? 'Several minutes'
    : rating === 'Medium' ? 'Several months'
    : rating === 'Strong' ? 'Several decades'
    : 'Centuries';

  const recs = [];
  if (len < 12) recs.push('Use at least 12 characters');
  if (!hasUpper) recs.push('Add uppercase letters');
  if (!hasLower) recs.push('Add lowercase letters');
  if (!hasNumber) recs.push('Add numbers');
  if (!hasSpecial) recs.push('Add special characters');
  if (isCommon) recs.push('Avoid commonly used passwords');
  if (recs.length === 0) recs.push('Your password meets all basic criteria');

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = 210;
  const margin = 20;
  const x = margin;
  let y = margin;

  const green = '#22d06c';
  const cyan = '#06b6d4';
  const dark = '#1e293b';
  const gray = '#64748b';

  // helpers
  function sep() { doc.setDrawColor(green); doc.setLineWidth(0.4); doc.line(x, y, pageW - margin, y); y += 6; }
  function meta(text, sub) { doc.setFontSize(22); doc.setTextColor(green); doc.text(text, x, y); y += 4; doc.setFontSize(9); doc.setTextColor(gray); doc.text(sub, x, y); y += 4; sep(); }

  function heading(text) {
    y += 2;
    doc.setDrawColor(cyan); doc.setLineWidth(0.8);
    const tw = doc.getStringUnitWidth(text) * doc.internal.getFontSize() / doc.internal.scaleFactor;
    doc.line(x, y, x + tw + 2, y);
    y += 2;
    doc.setFontSize(12); doc.setTextColor(cyan); doc.text(text, x, y); y += 7;
  }

  function kv(label, value, valueColor) {
    doc.setFontSize(10); doc.setTextColor(gray); doc.text(label, x + 2, y);
    doc.setTextColor(valueColor || dark); doc.text(String(value), x + 85, y);
    y += 5.5;
  }

  function bullet(text) {
    doc.setFontSize(10); doc.setTextColor(dark);
    doc.text('\u2022', x + 2, y);
    const lines = doc.splitTextToSize(text, pageW - margin - 12);
    doc.text(lines, x + 7, y);
    y += 5.5 * lines.length + 1;
  }

  // === HEADER ===
  doc.setFontSize(24);
  doc.setTextColor(green);
  doc.text('Password Strength Report', x, y);
  y += 5;
  doc.setFontSize(9);
  doc.setTextColor(gray);
  doc.text(`Generated: ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}`, x, y);
  y += 4;
  doc.text('The password itself is NOT included in this report for security.', x, y);
  y += 8;

  // === STRENGTH SCORE ===
  heading('Strength Score');
  const barW = pageW - margin - 2;
  const barH = 6;
  const barY = y + 2;
  doc.setDrawColor('#e2e8f0'); doc.setFillColor('#f1f5f9');
  doc.roundedRect(x, barY, barW, barH, 2, 2, 'FD');
  const fillW = Math.max(barW * (score / 100), 4);
  doc.setFillColor(color);
  doc.roundedRect(x, barY, fillW, barH, 2, 2, 'F');
  doc.setFontSize(10); doc.setTextColor(dark);
  doc.text(`${score}/100`, x + barW - 1, barY + 4.5, { align: 'right' });
  y = barY + barH + 5;
  doc.setFontSize(14); doc.setTextColor(color); doc.text(rating, x + 2, y);
  y += 10;

  // === ENTROPY ===
  heading('Entropy');
  const entropyColor = entropy < 40 ? '#f97316' : entropy <= 60 ? '#eab308' : entropy <= 80 ? '#22d06c' : '#10b981';
  kv('Password Entropy', `${entropy} bits`, entropyColor);
  kv('Entropy Rating', entropyLabel, entropyColor);
  y += 3;

  // === STATISTICS ===
  heading('Statistics');
  const stats = [
    ['Uppercase Letters', upperCount],
    ['Lowercase Letters', lowerCount],
    ['Digits', numberCount],
    ['Special Characters', specialCount],
    ['Total Length', len],
    ['Unique Characters', uniqueCount],
  ];
  stats.forEach(([label, val]) => kv(label, val));
  y += 3;

  // === CHECKLIST RESULTS ===
  heading('Checklist Results');
  const checks = [
    ['At least 12 characters', len >= 12],
    ['Contains uppercase letter', hasUpper],
    ['Contains lowercase letter', hasLower],
    ['Contains digit', hasNumber],
    ['Contains special character', hasSpecial],
    ['Not a commonly used password', !isCommon],
  ];
  checks.forEach(([label, pass]) => {
    const mark = pass ? '\u2713' : '\u2717';
    doc.setFontSize(11);
    doc.setTextColor(pass ? green : '#cbd5e1');
    doc.text(`${mark}  ${label}`, x + 2, y);
    y += 6;
  });
  y += 2;

  // === SUGGESTIONS ===
  heading('Suggestions');
  recs.forEach(r => bullet(r));
  y += 3;

  // === CRACK TIME ===
  heading('Estimated Crack Time');
  doc.setFontSize(15); doc.setTextColor(color); doc.text(crackTime, x + 2, y);

  // === FOOTER ===
  const footerY = 286;
  doc.setDrawColor(green); doc.setLineWidth(0.3);
  doc.line(x, footerY - 2, pageW - margin, footerY - 2);
  doc.setFontSize(7.5);
  doc.setTextColor(gray);
  doc.text('Password Strength Analyzer v1.0 \u2014 Built for cybersecurity education', x, footerY);

  doc.save('password-report.pdf');
}

/* Generator */
const lengthSelect = document.getElementById('lengthSelect');
const generateBtn = document.getElementById('generateBtn');
const genOutput = document.getElementById('genOutput');
const genPassword = document.getElementById('genPassword');
const copyBtn = document.getElementById('copyBtn');

function cryptoRandom(range) {
  const max = 4294967295;
  const maxValid = max - (max % range);
  const buf = new Uint32Array(1);
  do { crypto.getRandomValues(buf); } while (buf[0] > maxValid);
  return buf[0] % range;
}

function generatePassword(length) {
  const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lower = 'abcdefghijklmnopqrstuvwxyz';
  const numbers = '0123456789';
  const special = '!@#$%^&*()_+-=[]{}|;:,.<>?';
  const all = upper + lower + numbers + special;

  const pick = (chars) => chars[cryptoRandom(chars.length)];

  let password = '';
  password += pick(upper);
  password += pick(lower);
  password += pick(numbers);
  password += pick(special);

  for (let i = password.length; i < length; i++) {
    password += pick(all);
  }

  const arr = password.split('');
  for (let i = arr.length - 1; i > 0; i--) {
    const j = cryptoRandom(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }

  return arr.join('');
}

generateBtn.addEventListener('click', () => {
  const len = parseInt(lengthSelect.value, 10);
  genPassword.value = generatePassword(len);
  genOutput.hidden = false;
  copyBtn.textContent = 'Copy';
  copyBtn.classList.remove('copied');
});

copyBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(genPassword.value);
    copyBtn.textContent = 'Copied!';
    copyBtn.classList.add('copied');
  } catch {
    genPassword.select();
    document.execCommand('copy');
    copyBtn.textContent = 'Copied!';
    copyBtn.classList.add('copied');
  }
});

/* Rotating tips */
const tips = [
  'Use a password manager',
  'Enable multi-factor authentication (MFA)',
  'Do not reuse passwords across different sites',
  'Use long passphrases instead of short passwords',
  'Avoid personal information in passwords',
];

const tipEl = document.getElementById('tipText');
let tipIndex = 0;

function rotateTip() {
  tipEl.style.opacity = '0';
  setTimeout(() => {
    tipIndex = (tipIndex + 1) % tips.length;
    tipEl.textContent = tips[tipIndex];
    tipEl.style.opacity = '1';
  }, 400);
}

setInterval(rotateTip, 5000);

/* About panel toggle */
const aboutPanel = document.getElementById('aboutPanel');
const aboutToggle = document.getElementById('aboutToggle');

aboutToggle.addEventListener('click', () => {
  const isOpen = aboutPanel.classList.toggle('open');
  aboutToggle.setAttribute('aria-expanded', isOpen);
});
