import { useState, useCallback } from 'react';
import MindMap from './components/MindMap';
import NodeModal from './components/NodeModal';
import { loadData, saveData, resetData, CATEGORIES } from './store';

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [data,  setData]  = useState(loadData);
  const [modal, setModal] = useState(null);
  const [showReset, setShowReset] = useState(false);

  const update = useCallback((newData) => {
    setData(newData);
    saveData(newData);
  }, []);

  // Lock in a future: it becomes the new present, old present joins past
  const handleLockIn = useCallback((future) => {
    update({
      timeline: [
        ...data.timeline,
        { ...data.present, id: uid() },
      ],
      present: {
        ...future,
        id: 'present',
        date: future.targetDate || future.date,
        targetDate: undefined,
      },
      futures: data.futures.filter(f => f.id !== future.id),
    });
  }, [data, update]);

  const handleEdit = useCallback((node, type) => {
    setModal({ mode: `edit-${type}`, node });
  }, []);

  const handleSave = useCallback((savedNode, mode) => {
    let newData;

    if (mode === 'add-past') {
      newData = { ...data, timeline: [...data.timeline, { ...savedNode, id: uid() }] };
    } else if (mode === 'add-future') {
      newData = { ...data, futures: [...data.futures, { ...savedNode, id: uid() }] };
    } else if (mode === 'edit-present') {
      newData = { ...data, present: { ...data.present, ...savedNode } };
    } else if (mode === 'edit-past') {
      newData = { ...data, timeline: data.timeline.map(n => n.id === savedNode.id ? savedNode : n) };
    } else if (mode === 'edit-future') {
      newData = { ...data, futures: data.futures.map(n => n.id === savedNode.id ? savedNode : n) };
    } else {
      return;
    }

    update(newData);
    setModal(null);
  }, [data, update]);

  const handleDelete = useCallback((node, type) => {
    let newData;
    if (type === 'past') {
      newData = { ...data, timeline: data.timeline.filter(n => n.id !== node.id) };
    } else if (type === 'future') {
      newData = { ...data, futures: data.futures.filter(n => n.id !== node.id) };
    } else {
      return;
    }
    update(newData);
    setModal(null);
  }, [data, update]);

  const handleReset = () => {
    setData(resetData());
    setShowReset(false);
  };

  const pastCount   = data.timeline.length;
  const futureCount = data.futures.length;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#060b14' }}>
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-gray-900">
        <div>
          <h1 className="text-[16px] font-bold text-white tracking-tight">
            Life Timeline
          </h1>
          <p className="text-[11px] text-gray-600 mt-0.5">
            {pastCount} milestone{pastCount !== 1 ? 's' : ''} · present · {futureCount} potential path{futureCount !== 1 ? 's' : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setModal({ mode: 'add-past' })}
            className="text-[12px] px-3 py-1.5 rounded-lg border border-gray-700 text-gray-400 hover:text-white hover:border-gray-500 transition-colors"
          >
            + Past
          </button>
          <button
            onClick={() => setModal({ mode: 'add-future' })}
            className="text-[12px] px-3 py-1.5 rounded-lg border border-violet-900 text-violet-500 hover:border-violet-700 hover:text-violet-300 transition-colors"
          >
            + Future
          </button>
        </div>
      </header>

      {/* ── Legend ─────────────────────────────────────────────────────── */}
      <div className="flex items-center flex-wrap gap-x-5 gap-y-1 px-6 py-2 border-b border-gray-900/60">
        {/* Node type legend */}
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-0.5 bg-[#1e3a5f]" />
          <div className="w-2.5 h-2.5 rounded border border-[#1e3a5f] bg-[#0c1829]" />
          <span className="text-[10px] text-gray-600">Past</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded border-2 border-green-600 bg-[#071f10]" />
          <span className="text-[10px] text-gray-600">Present</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div
            className="w-2.5 h-2.5 rounded bg-[#0c0818]"
            style={{ border: '1.5px dashed #4c1d95' }}
          />
          <span className="text-[10px] text-gray-600">Future</span>
        </div>

        {/* Category dots */}
        <div className="flex items-center gap-3 ml-2 pl-3 border-l border-gray-800">
          {CATEGORIES.map(c => (
            <div key={c.value} className="flex items-center gap-1">
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: c.color }} />
              <span className="text-[9.5px] text-gray-700">{c.label}</span>
            </div>
          ))}
        </div>

        <div className="ml-auto text-[9.5px] text-gray-700">Click any node to edit</div>
      </div>

      {/* ── Mind Map ───────────────────────────────────────────────────── */}
      <div className="flex-1 p-6">
        <MindMap
          data={data}
          onLockIn={handleLockIn}
          onEditNode={handleEdit}
        />
      </div>

      {/* ── Footer ─────────────────────────────────────────────────────── */}
      <footer className="px-6 py-3 border-t border-gray-900/60 flex items-center justify-between">
        <p className="text-[10px] text-gray-700">
          Saved locally in your browser · update monthly, lock in what happened
        </p>
        <div>
          {showReset ? (
            <span className="text-[10px] text-gray-600">
              Reset to sample data?{' '}
              <button onClick={handleReset} className="text-red-600 hover:text-red-400 underline">Yes</button>
              {' · '}
              <button onClick={() => setShowReset(false)} className="text-gray-500 hover:text-gray-400 underline">Cancel</button>
            </span>
          ) : (
            <button
              onClick={() => setShowReset(true)}
              className="text-[10px] text-gray-700 hover:text-gray-500 underline transition-colors"
            >
              Reset to sample data
            </button>
          )}
        </div>
      </footer>

      {/* ── Modal ──────────────────────────────────────────────────────── */}
      {modal && (
        <NodeModal
          mode={modal.mode}
          node={modal.node}
          onSave={handleSave}
          onDelete={handleDelete}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}
