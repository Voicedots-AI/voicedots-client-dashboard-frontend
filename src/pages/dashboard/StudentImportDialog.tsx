import { useEffect, useState } from 'react';
import type { CollegeStudent } from '@/api/collegeApi';
import AddStudentDialog from './AddStudentDialog';
import StudentExcelImport from './StudentExcelImport';
import { loadAllStudents } from './studentRoster';
import type { Structure } from './WizardAcademicStructure';

/** "Import Students" from the Semester step: add one student, or fill and upload the Excel template. */
export default function StudentImportDialog({ structure, onClose }: { structure: Structure; onClose: () => void }) {
  const [students, setStudents] = useState<CollegeStudent[]>([]);
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const c = new AbortController();
    loadAllStudents(c.signal).then(rows => { if (!c.signal.aborted) setStudents(rows); }).catch(() => {});
    return () => c.abort();
  }, [reload]);

  if (adding) return <AddStudentDialog structure={structure} defaults={{ batchId: '', programCode: '', departmentCode: '', semesterId: '', sectionId: '' }}
    onClose={() => setAdding(false)} onCreated={message => { setAdding(false); setNotice(message); setReload(v => v + 1); }} />;

  return <dialog ref={el => { if (el && !el.open) el.showModal(); }} aria-label="Import students" onCancel={e => { e.preventDefault(); onClose(); }}
    className="m-auto w-[calc(100%-24px)] max-w-lg rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 backdrop:bg-black/60 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
    <div className="space-y-5 p-6">
      <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
        <h2 className="text-xl font-bold">Import students</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700">✕</button>
      </div>
      {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
        <strong className="block text-sm">Add one student</strong>
        <p className="mb-3 mt-1 text-sm text-slate-500">Fill a form with the student's details, batch, degree, department and semester.</p>
        <button type="button" onClick={() => setAdding(true)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">+ Add student</button>
      </div>
      <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
        <strong className="block text-sm">Many students from Excel</strong>
        <p className="mb-3 mt-1 text-sm text-slate-500">Download the template, fill one row per student with their batch, degree, department, semester and section, then import it.</p>
        <div className="flex flex-wrap gap-2 text-sm">
          <StudentExcelImport structure={structure} students={students} onDone={message => { setNotice(message); setReload(v => v + 1); }} />
        </div>
      </div>
    </div>
  </dialog>;
}
