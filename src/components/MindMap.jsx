import { useState } from 'react';
import { CATEGORY_MAP } from '../store';

// ─── Layout constants ────────────────────────────────────────────────────────
const PAD_L      = 40;
const PAD_R      = 64;
const PAD_V      = 52;
const PAST_W     = 142;
const PAST_H     = 68;
const PAST_GAP   = 20;
const PAST_STEP  = PAST_W + PAST_GAP;
const SEC_GAP    = 48;
const PRE_W      = 178;
const PRE_H      = 84;
const FUT_W      = 158;
const FUT_H      = 70;
const FUT_V_GAP  = 20;

// ─── Helpers ─────────────────────────────────────────────────────────────────
function formatDate(dateStr) {
  if (!dateStr) return '';
  const [year, month] = dateStr.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const m = parseInt(month, 10) - 1;
  if (isNaN(m) || m < 0 || m > 11) return year || '';
  return `${months[m]} '${(year || '').slice(2)}`;
}

function sortByDate(arr, field = 'date') {
  return [...arr].sort((a, b) => {
    const da = a[field] || '';
    const db = b[field] || '';
    if (!da) return 1;
    if (!db) return -1;
    return da.localeCompare(db);
  });
}

// ─── Layout computation ───────────────────────────────────────────────────────
function computeLayout(data) {
  const sorted    = sortByDate(data.timeline);
  const futures   = sortByDate(data.futures, 'targetDate');
  const nPast     = sorted.length;
  const nFuture   = futures.length;

  const futSpanH  = nFuture * FUT_H + Math.max(0, nFuture - 1) * FUT_V_GAP;
  const canvasH   = Math.max(300, futSpanH + PAD_V * 2 + PRE_H);
  const cy        = Math.round(canvasH / 2);

  const pastW     = nPast > 0 ? nPast * PAST_STEP - PAST_GAP : 0;
  const preLeft   = PAD_L + pastW + (nPast > 0 ? SEC_GAP : 0);
  const futLeft   = preLeft + PRE_W + SEC_GAP;
  const canvasW   = Math.max(700, futLeft + (nFuture > 0 ? FUT_W + PAD_R : PAD_R));

  const pastLayout = sorted.map((node, i) => ({
    node,
    left: PAD_L + i * PAST_STEP,
    top:  cy - PAST_H / 2,
    cx:   PAD_L + i * PAST_STEP + PAST_W / 2,
    cy,
  }));

  const preLayout = {
    node:  data.present,
    left:  preLeft,
    top:   cy - PRE_H / 2,
    cx:    preLeft + PRE_W / 2,
    cy,
  };

  const futStartY = cy - futSpanH / 2;
  const futLayout = futures.map((node, i) => {
    const top = futStartY + i * (FUT_H + FUT_V_GAP);
    return { node, left: futLeft, top, cx: futLeft + FUT_W / 2, cy: top + FUT_H / 2 };
  });

  return { canvasW, canvasH, cy, preLeft, futLeft, pastLayout, preLayout, futLayout };
}

// ─── SVG Connection Lines ─────────────────────────────────────────────────────
function Lines({ layout }) {
  const { cy, pastLayout, preLayout, futLayout } = layout;

  return (
    <g>
      {/* Dot at center of each past node */}
      {pastLayout.map((p, i) => (
        <circle key={`dot-p-${i}`} cx={p.cx} cy={cy} r="3" fill="#1e3a5f" />
      ))}

      {/* Past-to-past connectors */}
      {pastLayout.slice(0, -1).map((p, i) => (
        <line
          key={`l-pp-${i}`}
          x1={p.left + PAST_W} y1={cy}
          x2={pastLayout[i + 1].left} y2={cy}
          stroke="#1e3a5f" strokeWidth="2"
        />
      ))}

      {/* Last past → present */}
      {pastLayout.length > 0 && (
        <line
          x1={pastLayout[pastLayout.length - 1].left + PAST_W} y1={cy}
          x2={preLayout.left} y2={cy}
          stroke="#1e3a5f" strokeWidth="2"
        />
      )}

      {/* Present center dot */}
      <circle cx={preLayout.cx} cy={cy} r="4" fill="#22c55e" opacity="0.6" />

      {/* Present → future bezier curves */}
      {futLayout.map((f, i) => {
        const x1   = preLayout.left + PRE_W;
        const x2   = f.left;
        const cpx1 = x1 + SEC_GAP * 0.7;
        const cpx2 = x2 - SEC_GAP * 0.3;
        return (
          <path
            key={`l-pf-${i}`}
            d={`M ${x1} ${cy} C ${cpx1} ${cy}, ${cpx2} ${f.cy}, ${x2} ${f.cy}`}
            stroke="#5b21b6"
            strokeWidth="1.5"
            strokeDasharray="5 4"
            fill="none"
            opacity="0.65"
          />
        );
      })}
    </g>
  );
}

// ─── Past Node ────────────────────────────────────────────────────────────────
function PastCard({ pos, onEdit }) {
  const { node, left, top } = pos;
  const cat = CATEGORY_MAP[node.category];
  const dotColor = cat?.color || '#4a5568';

  return (
    <div
      onClick={() => onEdit(node, 'past')}
      title="Click to edit"
      style={{ position: 'absolute', left, top, width: PAST_W, height: PAST_H }}
      className="group cursor-pointer select-none"
    >
      <div
        className="w-full h-full rounded-lg flex flex-col justify-center px-3 transition-all duration-150 group-hover:brightness-[1.3] border"
        style={{ background: '#0c1829', borderColor: '#1e3a5f' }}
      >
        <div className="flex items-center gap-1.5 mb-1">
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: dotColor, flexShrink: 0 }} />
          <span className="text-[10px] text-slate-500 font-mono tracking-wide">
            {formatDate(node.date)}
          </span>
        </div>
        <div className="text-[12.5px] font-semibold text-slate-300 leading-tight truncate">
          {node.title}
        </div>
        {node.description && (
          <div className="text-[10px] text-slate-600 mt-0.5 truncate">{node.description}</div>
        )}
      </div>
    </div>
  );
}

// ─── Present Node ─────────────────────────────────────────────────────────────
function PresentCard({ pos, onEdit }) {
  const { node, left, top } = pos;

  return (
    <div
      onClick={() => onEdit(node, 'present')}
      title="Click to edit"
      style={{ position: 'absolute', left, top, width: PRE_W, height: PRE_H }}
      className="group cursor-pointer select-none"
    >
      <div
        className="present-glow w-full h-full rounded-xl flex flex-col justify-center px-4 transition-all duration-150 group-hover:brightness-[1.15] border-2"
        style={{ background: '#071f10', borderColor: '#22c55e' }}
      >
        <div className="text-[9px] font-bold tracking-[0.18em] text-green-500 mb-1.5 uppercase">
          ● Now
        </div>
        <div className="text-[14px] font-bold text-green-300 leading-tight">
          {node.title}
        </div>
        {node.description && (
          <div className="text-[10.5px] text-green-800 mt-1 line-clamp-2 leading-snug">
            {node.description}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Future Node ──────────────────────────────────────────────────────────────
function FutureCard({ pos, onEdit, onLockIn }) {
  const { node, left, top } = pos;
  const cat      = CATEGORY_MAP[node.category];
  const dotColor = cat?.color || '#6d28d9';
  const [confirming, setConfirming] = useState(false);

  const handleLock = (e) => {
    e.stopPropagation();
    if (confirming) {
      onLockIn(node);
    } else {
      setConfirming(true);
    }
  };

  return (
    <div
      onMouseLeave={() => setConfirming(false)}
      onClick={() => onEdit(node, 'future')}
      title="Click to edit · hover to lock in"
      style={{ position: 'absolute', left, top, width: FUT_W, height: FUT_H }}
      className="group cursor-pointer select-none"
    >
      <div
        className="w-full h-full rounded-lg flex flex-col justify-between p-3 transition-all duration-150 group-hover:brightness-[1.25] border"
        style={{
          background: '#0c0818',
          borderColor: '#4c1d95',
          borderStyle: 'dashed',
          borderWidth: '1.5px',
        }}
      >
        {/* Top row */}
        <div className="flex items-start justify-between gap-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <div
              style={{ width: 6, height: 6, borderRadius: '50%', borderWidth: 1.5, borderStyle: 'solid', borderColor: dotColor, flexShrink: 0 }}
            />
            <span className="text-[12px] font-semibold text-violet-300 leading-tight truncate">
              {node.title}
            </span>
          </div>
          {node.targetDate && (
            <span className="text-[9px] text-violet-700 font-mono shrink-0 mt-0.5">
              {formatDate(node.targetDate)}
            </span>
          )}
        </div>

        {/* Description */}
        {node.description && (
          <div className="text-[10px] text-violet-800 leading-snug line-clamp-2">
            {node.description}
          </div>
        )}

        {/* Lock In button */}
        <div className="flex justify-end">
          <button
            onClick={handleLock}
            className={`text-[9.5px] px-2 py-0.5 rounded font-semibold transition-all duration-100 border ${
              confirming
                ? 'bg-green-900/70 text-green-300 border-green-700 opacity-100'
                : 'bg-violet-900/30 text-violet-500 border-violet-800/40 opacity-0 group-hover:opacity-100'
            }`}
          >
            {confirming ? 'Confirm ✓' : 'Lock In →'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Empty State Hints ────────────────────────────────────────────────────────
function EmptyFuturesHint({ preLayout }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: preLayout.left + PRE_W + SEC_GAP,
        top:  preLayout.top + PRE_H / 2 - 20,
        width: 200,
      }}
      className="text-[11px] text-violet-900 italic pointer-events-none"
    >
      ← click "+ Future" to branch out
    </div>
  );
}

function EmptyPastHint({ canvasH }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: PAD_L,
        top:  canvasH / 2 - 10,
        width: 200,
      }}
      className="text-[11px] text-slate-700 italic pointer-events-none"
    >
      ← add your history with "+ Past"
    </div>
  );
}

// ─── Main MindMap ─────────────────────────────────────────────────────────────
export default function MindMap({ data, onLockIn, onEditNode }) {
  const layout = computeLayout(data);
  const { canvasW, canvasH, pastLayout, preLayout, futLayout } = layout;

  return (
    <div className="overflow-x-auto pb-2">
      <div
        className="canvas-bg relative"
        style={{ width: canvasW, height: canvasH, minWidth: canvasW, borderRadius: 16 }}
      >
        {/* SVG connection lines */}
        <svg
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
        >
          <Lines layout={layout} />
        </svg>

        {/* Past nodes */}
        {pastLayout.map((pos) => (
          <PastCard key={pos.node.id} pos={pos} onEdit={onEditNode} />
        ))}

        {/* Present node */}
        <PresentCard pos={preLayout} onEdit={onEditNode} />

        {/* Future nodes */}
        {futLayout.map((pos) => (
          <FutureCard
            key={pos.node.id}
            pos={pos}
            onEdit={onEditNode}
            onLockIn={onLockIn}
          />
        ))}

        {/* Empty state hints */}
        {data.futures.length === 0 && <EmptyFuturesHint preLayout={preLayout} />}
        {data.timeline.length === 0 && <EmptyPastHint canvasH={canvasH} />}
      </div>
    </div>
  );
}
