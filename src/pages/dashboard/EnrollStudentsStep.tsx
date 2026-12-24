import { useEffect, useMemo, useRef, useState } from 'react';
import { collegeApi, collegeError, type CollegeStudent } from '@/api/collegeApi';
import GDSelect from './GDSelect';
import AddStudentDialog from './AddStudentDialog';
import StudentExcelImport from './StudentExcelImport';
import { readWizardPick, saveWizardPick } from './wizardSelection';
import type { Structure } from './WizardAcademicStructure';
import { currentPlacement, loadAllStudents } from './studentRoster';

const empty: Structure = { batch: [], degree: [], department: [], semester: [], section: [] };
export default function EnrollStudentsStep({ revision }: { revision: number }) {
  const [structure, setStructure] = useState<Structure>(empty);
  const [students, setStudents] = useState<CollegeStudent[]>([]);
  const [pick] = useState(readWizardPick);
  const [batchId, setBatchId] = useState(pick.batchId);
  const [degreeId, setDegreeId] = useState(pick.degreeId);
  const [departmentId, setDepartmentId] = useState(pick.departmentId);
  const [semesterId, setSemesterId] = useState(pick.semesterId);
  const [sectionId, setSectionId] = useState(pick.sectionId);
  useEffect(() => { saveWizardPick({ batchId, degreeId, departmentId, semesterId, sectionId }); }, [batchId, degreeId, departmentId, semesterId, sectionId]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reload, setReload] = useState(0);
  const [adding, setAdding] = useState(false);
  const loadedOnce = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    if (!loadedOnce.current) setLoading(true);
    setError('');
    Promise.all([collegeApi.get<Structure>('master/structure', controller.signal), loadAllStudents(controller.signal)])
      .then(([next, rows]) => { if (!controller.signal.aborted) { setStructure(next); setStudents(rows); loadedOnce.current = true; } })
      .catch(e => { if (!controller.signal.aborted) setError(collegeError(e)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision, reload]);

  // A remembered selection may point at records deleted since; drop what no longer exists.
  useEffect(() => {
    if (!loadedOnce.current) return;
    const has = (rows: { id: string }[], id: string) => !id || rows.some(r => r.id === id);
    if (!has(structure.batch, batchId)) { setBatchId(''); setDegreeId(''); setDepartmentId(''); setSemesterId(''); setSectionId(''); return; }
    if (!has(structure.degree, degreeId)) { setDegreeId(''); setDepartmentId(''); setSemesterId(''); setSectionId(''); return; }
    if (!has(structure.department, departmentId)) { setDepartmentId(''); setSemesterId(''); setSectionId(''); return; }
    if (!has(structure.semester, semesterId)) setSemesterId('');
    if (!has(structure.section, sectionId)) setSectionId('');
  }, [structure, batchId, degreeId, departmentId, semesterId, sectionId]);

  const degrees = structure.degree.filter(d => d.batch_id === batchId);
  const departments = structure.department.filter(d => d.batch_degree_id === degreeId);
  const semesters = structure.semester.filter(s => s.department_id === departmentId && s.is_active).sort((a, b) => a.number - b.number);
  const sections = structure.section.filter(s => s.department_id === departmentId).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const batch = structure.batch.find(b => b.id === batchId);
  const degree = degrees.find(d => d.id === degreeId);
  const department = departments.find(d => d.id === departmentId);
  const semester = semesters.find(s => s.id === semesterId);
  const placement = useMemo(() => currentPlacement(structure), [structure]);

  // All students by default; each chosen filter narrows the list.
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter(s => (!batch || s.batch_label === batch.label) && (!degree || s.program === degree.program_code)
      && (!department || s.department_code === department.department_code)
      && (!q || s.full_name.toLowerCase().includes(q) || String(s.roll_number).toLowerCase().includes(q)))
      .sort((a, b) => String(a.roll_number).localeCompare(String(b.roll_number), undefined, { numeric: true }));
  }, [students, batch, degree, department, search]);

  const choose = (level: 'batch' | 'degree' | 'department' | 'semester', value: string) => {
    setNotice(''); setSelected(new Set());
    if (level === 'batch') { setBatchId(value); setDegreeId(''); setDepartmentId(''); setSemesterId(''); setSectionId(''); }
    if (level === 'degree') { setDegreeId(value); setDepartmentId(''); setSemesterId(''); setSectionId(''); }
    if (level === 'department') { setDepartmentId(value); setSemesterId(''); setSectionId(''); }
    if (level === 'semester') setSemesterId(value);
  };
  const toggle = (id: string) => setSelected(previous => { const next = new Set(previous); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  async function enroll() {
    if (!semesterId || !selected.size || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await collegeApi.save<{ enrolled: number }>('master/structure/enroll', {
        semester_id: semesterId, student_ids: [...selected], ...(sectionId ? { section_id: sectionId } : {}),
      });
      setNotice(`${result.enrolled} student${result.enrolled === 1 ? '' : 's'} enrolled.`);
      setSelected(new Set());
      setReload(v => v + 1);
    } catch (e) { setError(collegeError(e)); } finally { setBusy(false); }
  }

  if (loading) return <p role="status" className="p-8 text-center text-sm text-slate-500">Loading students and academic structure…</p>;
  const canEnroll = !!semester;
  const filtered = !!(batch || search.trim());
  return <section className="space-y-5" aria-label="Enroll students">
    <p className="text-sm text-slate-600 dark:text-slate-300">
      All students are listed below. Use the filters to narrow the list. To place students in a semester, choose the batch, degree,
      department and semester, tick the students and click Enroll selected.
    </p>
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <label className="text-sm font-medium">Batch year<GDSelect ariaLabel="Batch year" placeholder="All batches" value={batchId} onChange={v => choose('batch', v)} options={structure.batch.map(b => ({ value: b.id, label: b.label }))} /></label>
      <label className="text-sm font-medium">Degree<GDSelect ariaLabel="Degree" placeholder="All degrees" emptyText="Choose a batch first" value={degreeId} disabled={!batchId} onChange={v => choose('degree', v)} options={degrees.map(d => ({ value: d.id, label: d.program_code }))} /></label>
      <label className="text-sm font-medium">Department<GDSelect ariaLabel="Department" placeholder="All departments" emptyText="Choose a degree first" value={departmentId} disabled={!degreeId} onChange={v => choose('department', v)} options={departments.map(d => ({ value: d.id, label: d.department_code }))} /></label>
      <label className="text-sm font-medium">Enroll into semester<GDSelect ariaLabel="Semester" placeholder="Choose semester" emptyText="Choose a department first" value={semesterId} disabled={!departmentId} onChange={v => choose('semester', v)} options={semesters.map(s => ({ value: s.id, label: `Semester ${s.number}` }))} /></label>
      <label className="text-sm font-medium">Section <small className="font-normal text-slate-500">(optional)</small><GDSelect ariaLabel="Section" placeholder="Not assigned" emptyText="Choose a semester first" value={sectionId} disabled={!semesterId} onChange={setSectionId} options={sections.map(s => ({ value: s.id, label: s.name }))} /></label>
    </div>
    <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-900">
        <span className="flex flex-wrap items-center gap-3">
          <span>{shown.length} of {students.length} student{students.length === 1 ? '' : 's'}{canEnroll ? ` · ${selected.size} selected` : ''}</span>
          <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or roll number" aria-label="Search students"
            className="w-56 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800" />
        </span>
        <span className="flex flex-wrap gap-2">
          <StudentExcelImport structure={structure} students={students} onDone={message => { setNotice(message); setReload(v => v + 1); }}
            defaults={{ batchLabel: batch?.label, program: degree?.program_code, department: department?.department_code, semesterNumber: semester?.number, sectionName: sections.find(s => s.id === sectionId)?.name }} />
          <button type="button" className="rounded-lg border border-indigo-600 px-3 py-1.5 font-semibold text-indigo-700 dark:text-indigo-300" onClick={() => setAdding(true)}>+ Add student</button>
          {canEnroll && <>
            <button type="button" className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold" onClick={() => setSelected(new Set(shown.map(s => s.id)))} disabled={!shown.length}>Select all</button>
            <button type="button" className="rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white disabled:opacity-50" onClick={() => void enroll()} disabled={busy || !selected.size}>{busy ? 'Enrolling…' : `Enroll in Semester ${semester.number}`}</button>
          </>}
        </span>
      </div>
      {shown.length ? <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm">
        <thead><tr className="whitespace-nowrap text-xs uppercase text-slate-500">
          {canEnroll && <th className="w-10 px-4 py-2" />}
          <th className="px-4 py-2">Roll number</th><th className="px-4 py-2">Name</th><th className="px-4 py-2">Batch</th><th className="px-4 py-2">Degree</th>
          <th className="px-4 py-2">Department</th><th className="px-4 py-2">Current semester</th><th className="px-4 py-2">Section</th><th className="px-4 py-2">Phone</th><th className="px-4 py-2">Email</th>
        </tr></thead>
        <tbody>{shown.map(s => { const at = placement.get(s.id); return <tr key={s.id} className="whitespace-nowrap border-t border-slate-100 dark:border-slate-800">
          {canEnroll && <td className="px-4 py-2"><input type="checkbox" aria-label={`Select ${s.full_name}`} checked={selected.has(s.id)} onChange={() => toggle(s.id)} /></td>}
          <td className="px-4 py-2">{s.roll_number}</td><td className="px-4 py-2 font-medium">{s.full_name}</td>
          <td className="px-4 py-2">{s.batch_label || '—'}</td><td className="px-4 py-2">{s.program || '—'}</td><td className="px-4 py-2">{s.department_code || '—'}</td>
          <td className="px-4 py-2">{at?.semester ? `Semester ${at.semester}` : <span className="text-slate-400">Not enrolled</span>}</td>
          <td className="px-4 py-2">{at?.section || <span className="text-slate-400">—</span>}</td>
          <td className="px-4 py-2 text-slate-600 dark:text-slate-300">{s.phone || '—'}</td><td className="px-4 py-2 text-slate-600 dark:text-slate-300">{s.email || '—'}</td>
        </tr>; })}</tbody></table></div>
        : <p className="p-6 text-center text-sm text-slate-500">{filtered ? 'No students match these filters.' : 'No students yet. Add one, or download the template and import an Excel sheet.'}</p>}
    </div>
    {adding && <AddStudentDialog structure={structure}
      defaults={{ batchId, programCode: degree?.program_code ?? '', departmentCode: department?.department_code ?? '', semesterId, sectionId }}
      onClose={() => setAdding(false)} onCreated={message => { setAdding(false); setNotice(message); setReload(v => v + 1); }} />}
  </section>;
}
