import { useState, useEffect } from 'react';
import { CATEGORIES } from '../store';

const MODE_CONFIG = {
  'add-past':     { title: 'Add Past Milestone',  dateLabel: 'Date',        showCat: true,  canDelete: false },
  'add-future':   { title: 'Add Future Goal',      dateLabel: 'Target Date', showCat: true,  canDelete: false },
  'edit-past':    { title: 'Edit Milestone',       dateLabel: 'Date',        showCat: true,  canDelete: true  },
  'edit-present': { title: 'Edit Current State',   dateLabel: 'Since',       showCat: false, canDelete: false },
  'edit-future':  { title: 'Edit Future Goal',     dateLabel: 'Target Date', showCat: true,  canDelete: true  },
};

export default function NodeModal({ mode, node, onSave, onDelete, onClose }) {
  const cfg = MODE_CONFIG[mode] || MODE_CONFIG['add-past'];
  const isFuture = mode.includes('future');

  const [form, setForm] = useState({
    title:       node?.title       || '',
    description: node?.description || '',
    date:        (isFuture ? node?.targetDate : node?.date) || '',
    category:    node?.category    || 'career',
  });

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  const handleSave = () => {
    if (!form.title.trim()) return;
    const saved = {
      ...(node || {}),
      title:       form.title.trim(),
      description: form.description.trim(),
      category:    form.category,
      ...(isFuture
        ? { targetDate: form.date, date: undefined }
        : { date: form.date }
      ),
    };
    onSave(saved, mode);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSave();
  };

  const handleDelete = () => {
    const type = mode.includes('past') ? 'past' : 'future';
    onDelete(node, type);
  };

  return (
    <div
      className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="modal-enter bg-[#0d1424] border border-gray-800 rounded-2xl w-full max-w-[420px] shadow-2xl"
        onKeyDown={handleKeyDown}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800/80">
          <h2 className="text-[14px] font-semibold text-white">{cfg.title}</h2>
          <button
            onClick={onClose}
            className="text-gray-600 hover:text-gray-400 text-xl leading-none transition-colors w-6 h-6 flex items-center justify-center rounded"
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Title */}
          <div>
            <label className="text-[11px] text-gray-500 mb-1.5 block tracking-wide">
              TITLE <span className="text-red-600">*</span>
            </label>
            <input
              className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2.5 text-[13px] text-white outline-none focus:border-blue-600 transition-colors placeholder:text-gray-700"
              value={form.title}
              onChange={e => set('title', e.target.value)}
              placeholder={isFuture ? 'e.g. Lead Engineer Role' : 'e.g. Got my first job'}
              autoFocus
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-[11px] text-gray-500 mb-1.5 block tracking-wide">
              DESCRIPTION
            </label>
            <textarea
              className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2.5 text-[13px] text-white outline-none focus:border-blue-600 transition-colors resize-none placeholder:text-gray-700"
              rows={2}
              value={form.description}
              onChange={e => set('description', e.target.value)}
              placeholder="A bit more detail..."
            />
          </div>

          {/* Date + Category row */}
          <div className={`grid gap-3 ${cfg.showCat ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <div>
              <label className="text-[11px] text-gray-500 mb-1.5 block tracking-wide uppercase">
                {cfg.dateLabel}
              </label>
              <input
                type="month"
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2.5 text-[13px] text-white outline-none focus:border-blue-600 transition-colors"
                value={form.date}
                onChange={e => set('date', e.target.value)}
              />
            </div>

            {cfg.showCat && (
              <div>
                <label className="text-[11px] text-gray-500 mb-1.5 block tracking-wide">
                  CATEGORY
                </label>
                <select
                  className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2.5 text-[13px] text-white outline-none focus:border-blue-600 transition-colors"
                  value={form.category}
                  onChange={e => set('category', e.target.value)}
                >
                  {CATEGORIES.map(c => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-4 border-t border-gray-800/80">
          <div>
            {cfg.canDelete && (
              <button
                onClick={handleDelete}
                className="text-[12px] text-red-700 hover:text-red-500 underline transition-colors"
              >
                Delete
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-gray-700 mr-1 hidden sm:block">⌘↵ to save</span>
            <button
              onClick={onClose}
              className="text-[12px] px-3.5 py-2 rounded-lg border border-gray-700 text-gray-500 hover:text-white hover:border-gray-500 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={!form.title.trim()}
              className="text-[12px] px-3.5 py-2 rounded-lg bg-blue-700 text-white hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-medium"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
