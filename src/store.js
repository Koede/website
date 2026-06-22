const STORAGE_KEY = 'life-timeline-v1';

export const DEFAULT_DATA = {
  timeline: [
    {
      id: 'ex-1',
      title: 'Started College',
      description: 'Kicked off the journey',
      date: '2015-09',
      category: 'education',
    },
    {
      id: 'ex-2',
      title: 'First Internship',
      description: 'Landed a software engineering role',
      date: '2017-06',
      category: 'career',
    },
    {
      id: 'ex-3',
      title: 'Graduated',
      description: 'B.S. Computer Science',
      date: '2019-05',
      category: 'education',
    },
    {
      id: 'ex-4',
      title: 'First Full-time Role',
      description: 'Frontend developer at a product company',
      date: '2019-08',
      category: 'career',
    },
    {
      id: 'ex-5',
      title: 'Promoted to Senior',
      description: 'Leveled up to senior engineer',
      date: '2022-03',
      category: 'career',
    },
  ],
  present: {
    id: 'present',
    title: 'Senior Developer',
    description: "Building products & figuring out what's next",
    date: '2024-01',
  },
  futures: [
    {
      id: 'f-1',
      title: 'Lead Engineer Role',
      description: 'Step into a tech lead position',
      targetDate: '2024-06',
      category: 'career',
    },
    {
      id: 'f-2',
      title: 'Launch Side Project',
      description: 'Ship the MVP of my app idea',
      targetDate: '2024-04',
      category: 'project',
    },
    {
      id: 'f-3',
      title: 'Conference Speaker',
      description: 'Submit and deliver my first tech talk',
      targetDate: '2024-09',
      category: 'skill',
    },
  ],
};

export function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return structuredClone(DEFAULT_DATA);
}

export function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {}
}

export function resetData() {
  localStorage.removeItem(STORAGE_KEY);
  return structuredClone(DEFAULT_DATA);
}

export const CATEGORIES = [
  { value: 'career',    label: 'Career',       color: '#3b82f6' },
  { value: 'education', label: 'Education',     color: '#8b5cf6' },
  { value: 'project',   label: 'Project',       color: '#10b981' },
  { value: 'skill',     label: 'Skill / Growth', color: '#f97316' },
  { value: 'life',      label: 'Life',          color: '#ec4899' },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map(c => [c.value, c]));
