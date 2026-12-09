import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import WizardAcademicStructure from './WizardAcademicStructure';
import EnrollStudentsStep from './EnrollStudentsStep';

const steps = [
  { key: 'batches', title: 'Batch Year', short: 'Batch', text: 'Manage admission batches for your institution.' },
  { key: 'degree', title: 'Degree', short: 'Degree', text: 'Configure the degrees offered in each batch.' },
  { key: 'departments', title: 'Department & Sections', short: 'Dept.', text: 'Add departments to a degree and set up their sections.' },
  { key: 'semesters', title: 'Semester', short: 'Sem.', text: 'Define the academic period of each semester.' },
  { key: 'students', title: 'Student Enrollment', short: 'Students', text: 'Place students in a semester and section.' },
  { key: 'more', title: 'Other Tools', short: 'More', text: 'Rosters, staff, attendance and access control.' },
] as const;

const tools: [string, string, string][] = [
  ['Student Roster', 'Add, edit and import students.', 'students'],
  ['Staff Roster', 'Placement staff and their scope.', 'placement-staff'],
  ['Attendance register', 'Take and review class attendance.', 'attendance'],
  ['Classes', 'Create classes from your roster.', 'classes'],
  ['Attendance staff', 'Staff who record attendance.', 'staff'],
  ['Access control', 'Who can sign in and what they can see.', 'access-control'],
];

export default function MasterWizardPage() {
  const [params, setParams] = useSearchParams();
  const [revision, setRevision] = useState(0);
  const found = steps.findIndex(s => s.key === params.get('step'));
  const index = found < 0 ? 0 : found;
  const step = steps[index];
  const go = (next: number) => setParams({ step: steps[next].key });
  const refresh = () => setRevision(v => v + 1);
  const mode = ({ batches: 'batch', degree: 'degree', departments: 'department', semesters: 'semester' } as const)[step.key as 'batches'];

  return <section className="flex min-w-0 flex-col gap-6" aria-label="Master Wizard">
    <header>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Master Wizard</h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Set up batches, degrees, departments, sections, semesters and students. Everything you save here is what the ERP uses.</p>
    </header>
    <nav className="w-full overflow-x-auto pb-1" aria-label="Master setup steps">
      <div className="flex w-full min-w-[640px] items-start justify-between px-2">
        {steps.map((s, i) => <div key={s.key} className="flex flex-1 items-start last:flex-none">
          <button type="button" onClick={() => go(i)} aria-current={i === index ? 'step' : undefined} aria-label={`Step ${i + 1}: ${s.title}`} className="group flex shrink-0 flex-col items-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
            <span className={`flex size-8 items-center justify-center rounded-full text-xs ${i === index ? 'bg-indigo-600 font-bold text-white ring-4 ring-indigo-100 dark:ring-indigo-950' : i < index ? 'bg-indigo-600 font-bold text-white' : 'border border-slate-300 bg-white font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-900'}`}>{i + 1}</span>
            <span className={`pt-2 text-xs ${i === index ? 'font-bold text-indigo-600 dark:text-indigo-300' : 'font-medium text-slate-500'}`}>{s.short}</span>
          </button>
          {i < steps.length - 1 && <span aria-hidden className="mx-1 mt-4 h-0.5 min-w-4 flex-1 bg-slate-200 dark:bg-slate-700" />}
        </div>)}
      </div>
    </nav>
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-xl font-bold text-slate-900 dark:text-white">{step.title}</h2>
      <p className="mb-5 mt-0.5 text-sm text-slate-500">{step.text}</p>
      <div key={step.key}>
        {mode && <WizardAcademicStructure mode={mode} onChanged={refresh} />}
        {step.key === 'students' && <EnrollStudentsStep revision={revision} />}
        {step.key === 'more' && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map(([title, text, tab]) => <Link key={tab} to={`/dashboard/attendance/classic?tab=${tab}`} className="rounded-xl border border-slate-200 p-4 transition hover:border-indigo-300 dark:border-slate-700">
            <strong className="block text-sm text-slate-900 dark:text-white">{title}</strong><span className="text-sm text-slate-500">{text}</span></Link>)}
        </div>}
      </div>
    </div>
    <div className="flex justify-between">
      <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-50" onClick={() => go(index - 1)} disabled={index === 0}>← Back</button>
      <button type="button" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" onClick={() => go(index + 1)} disabled={index === steps.length - 1}>Continue →</button>
    </div>
  </section>;
}
