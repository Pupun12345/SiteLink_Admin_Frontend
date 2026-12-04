// ═══════════════════════════════════════════════════════════════════
//  EDUCATION — worker ki sabse oonchi padhai (chips)
// ═══════════════════════════════════════════════════════════════════
// Backend sirf key rakhta hai (SiteLink_Backend/utils/education.js).
// App bhi yahi keys bhejti hai. Naya level jodna ho to teeno jagah.

export const EDUCATION_LEVELS = [
  { key: 'below_10th', label: '10th or Below 10th' },
  { key: '12th_pass', label: '12th Pass' },
  { key: 'diploma', label: 'Diploma' },
  { key: 'iti', label: 'ITI' },
  { key: 'graduate', label: 'Graduate' },
  { key: 'post_graduate', label: 'Post Graduate' },
];

/// 'iti' → 'ITI'. Khaali → ''.
export function educationText(value) {
  if (!value) return '';
  const found = EDUCATION_LEVELS.find((e) => e.key === value);
  return found ? found.label : String(value);
}

/// value: key ya '' ; onChange(newKey) — dobara usi chip par tap = hata do.
export default function EducationField({ value, onChange }) {
  const chip = (active) => ({
    padding: '8px 14px',
    borderRadius: 999,
    border: `1.5px solid ${active ? '#f97316' : '#e5e7eb'}`,
    background: active ? '#fff7ed' : '#fff',
    color: active ? '#c2410c' : '#374151',
    fontWeight: active ? 700 : 500,
    fontSize: 13,
    cursor: 'pointer',
  });
  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {EDUCATION_LEVELS.map((e) => (
          <button
            key={e.key}
            type="button"
            style={chip(value === e.key)}
            onClick={() => onChange(value === e.key ? '' : e.key)}
          >
            {e.label}
          </button>
        ))}
      </div>
      <small style={{ display: 'block', marginTop: 4, fontSize: 12, color: '#6b7280' }}>
        Highest education level, even if not completed.
      </small>
    </div>
  );
}
