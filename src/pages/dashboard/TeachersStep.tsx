import { useEffect, useRef, useState, type FormEvent } from 'react';
import { collegeApi, collegeError } from '@/api/collegeApi';
import type { Structure } from './WizardAcademicStructure';
import { readWizardPick, saveWizardPick, type WizardPick } from './wizardSelection';

type Teacher = {
  staff_id: string; full_name: string; email: string; phone: string | null; gender: string | null;
  batch_label: string; program_code: string; department_code: string; semester_number: number; section_name: string;
};
const empty: Structure = { batch: [], degree: [], department: [], semester: [], section: [] };
const input = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950';

/** Master Wizard: add a teacher and place them in a batch → section (saved for the ERP). */
export default function TeachersStep({ revision }: { revision: number }) {
  const [structure, setStructure] = useState<Structure>(empty);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [link, setLink] = useState('');
  const [adding, setAdding] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    Promise.all([
      collegeApi.get<Structure>('master/structure', controller.signal),
      collegeApi.get<{ items: Teacher[] }>('master/structure/staff', controller.signal),
    ]).then(([s, t]) => { setStructure(s); setTeachers(t.items); })
      .catch(e => { if (!controller.signal.aborted) setError(collegeError(e)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision, reload]);

  if (loading) return <p role="status" className="p-6 text-center text-sm text-slate-500">Loading teachers…</p>;
  return <section className="mb-8 space-y-4" aria-label="Teachers">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h3 className="text-lg font-semibold">Teachers</h3><p className="text-sm text-slate-500">Add a teacher and place them in a batch, semester and section. The ERP gives them access to that section.</p></div>
      <button type="button" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white" onClick={() => { setNotice(''); setLink(''); setAdding(true); }}>+ Add teacher</button>
    </div>
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}
      {link && <span className="mt-1 block break-all">ERP login set-up link (share with the teacher): <button type="button" className="font-semibold underline" onClick={() => void navigator.clipboard?.writeText(link)}>Copy link</button></span>}</div>}
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
      {teachers.length ? <table className="w-full text-left text-sm"><thead><tr className="text-xs uppercase text-slate-500">
        {['Name', 'Phone', 'Gender', 'Batch', 'Degree', 'Department', 'Semester', 'Section'].map(h => <th key={h} className="px-4 py-2">{h}</th>)}</tr></thead>
        <tbody>{teachers.map(t => <tr key={`${t.staff_id}-${t.batch_label}-${t.semester_number}-${t.section_name}`} className="border-t border-slate-100 dark:border-slate-800">
          <td className="px-4 py-2"><span className="font-medium">{t.full_name}</span><span className="block text-xs text-slate-500">{t.email}</span></td>
          <td className="px-4 py-2">{t.phone || '—'}</td><td className="px-4 py-2">{t.gender || '—'}</td><td className="px-4 py-2">{t.batch_label}</td>
          <td className="px-4 py-2">{t.program_code}</td><td className="px-4 py-2">{t.department_code}</td><td className="px-4 py-2">Semester {t.semester_number}</td><td className="px-4 py-2">{t.section_name}</td>
        </tr>)}</tbody></table>
        : <p className="p-6 text-center text-sm text-slate-500">No teachers added yet.</p>}
    </div>
    {adding && <AddTeacherDialog structure={structure} onClose={() => setAdding(false)}
      onSaved={(message, url) => { setAdding(false); setNotice(message); setLink(url || ''); setReload(v => v + 1); }} />}
  </section>;
}

function AddTeacherDialog({ structure, onClose, onSaved }: { structure: Structure; onClose: () => void; onSaved: (message: string, url?: string | null) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pick, setPick] = useState<WizardPick>(() => {
    // Pre-fill from the last selection, keeping only records that still exist.
    const p = readWizardPick();
    const ok = (rows: { id: string }[], id: string) => rows.some(r => r.id === id);
    if (!ok(structure.batch, p.batchId)) return { batchId: '', degreeId: '', departmentId: '', semesterId: '', sectionId: '' };
    return { batchId: p.batchId, degreeId: ok(structure.degree, p.degreeId) ? p.degreeId : '', departmentId: ok(structure.department, p.departmentId) ? p.departmentId : '',
      semesterId: ok(structure.semester, p.semesterId) ? p.semesterId : '', sectionId: ok(structure.section, p.sectionId) ? p.sectionId : '' };
  });
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { ref.current?.showModal(); }, []);

  const degrees = structure.degree.filter(d => d.batch_id === pick.batchId);
  const departments = structure.department.filter(d => d.batch_degree_id === pick.degreeId);
  const semesters = structure.semester.filter(s => s.department_id === pick.departmentId && s.is_active).sort((a, b) => a.number - b.number);
  const sections = structure.section.filter(s => s.department_id === pick.departmentId).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const choose = (patch: Partial<WizardPick>) => setPick(p => {
    const next = { ...p, ...patch };
    if ('batchId' in patch) Object.assign(next, { degreeId: '', departmentId: '', semesterId: '', sectionId: '' });
    if ('degreeId' in patch) Object.assign(next, { departmentId: '', semesterId: '', sectionId: '' });
    if ('departmentId' in patch) Object.assign(next, { semesterId: '', sectionId: '' });
    return next;
  });

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    const digits = phone.replace(/\D/g, '');
    if (digits.length !== 10) { setError('Enter a 10 digit mobile number.'); return; }
    if (!pick.semesterId || !pick.sectionId) { setError('Choose the batch, degree, department, semester and section.'); return; }
    setBusy(true); setError('');
    try {
      const name = String(f.get('full_name')).trim();
      const r = await collegeApi.save<{ activation_url?: string | null }>('master/structure/staff', {
        full_name: name, email: String(f.get('email')).trim(), phone: `+91${digits}`,
        gender: f.get('gender') || null, semester_id: pick.semesterId, section_id: pick.sectionId,
      });
      saveWizardPick(pick);
      onSaved(`${name} added to Section ${sections.find(s => s.id === pick.sectionId)?.name ?? ''}.`, r.activation_url);
    } catch (err) { setError(collegeError(err)); } finally { setBusy(false); }
  }

  const select = (label: string, value: string, disabled: boolean, onChange: (v: string) => void, options: { value: string; label: string }[], placeholder: string) =>
    <label className="text-sm font-medium">{label}<select aria-label={label} className={input} value={value} disabled={disabled} required onChange={e => onChange(e.target.value)}>
      <option value="">{placeholder}</option>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;

  return <dialog ref={ref} aria-label="Add teacher" onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}
    className="m-auto max-h-[92dvh] w-[calc(100%-24px)] max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 backdrop:bg-black/60 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
    <form onSubmit={e => void save(e)} className="space-y-5 p-6">
      <div className="flex items-start justify-between"><div><h3 className="text-xl font-bold">Add teacher</h3><p className="text-sm text-slate-500">Class details are pre-filled from your last selection. Change them if needed.</p></div>
        <button type="button" aria-label="Close" className="text-2xl leading-none text-slate-500" onClick={onClose} disabled={busy}>×</button></div>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">Full name<input name="full_name" required maxLength={160} className={input} placeholder="Teacher name" /></label>
        <label className="text-sm font-medium">Email<input name="email" type="email" required className={input} placeholder="name@institution.edu" /></label>
        <label className="text-sm font-medium">Phone<div className="mt-1 flex"><span className="rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">+91</span>
          <input aria-label="Phone" inputMode="numeric" required className={`${input} mt-0 rounded-l-none`} value={phone} onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10 digit mobile" /></div></label>
        <label className="text-sm font-medium">Gender<select name="gender" aria-label="Gender" className={input} defaultValue=""><option value="">Not specified</option>{['Male', 'Female', 'Other', 'Prefer not to say'].map(g => <option key={g}>{g}</option>)}</select></label>
      </div>
      <fieldset className="grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-5 dark:border-slate-800"><legend className="px-1 text-sm font-semibold">Class</legend>
        {select('Batch year', pick.batchId, false, v => choose({ batchId: v }), structure.batch.filter(b => b.is_active).map(b => ({ value: b.id, label: b.label })), 'Choose batch')}
        {select('Degree', pick.degreeId, !pick.batchId, v => choose({ degreeId: v }), degrees.map(d => ({ value: d.id, label: d.program_code })), 'Choose degree')}
        {select('Department', pick.departmentId, !pick.degreeId, v => choose({ departmentId: v }), departments.map(d => ({ value: d.id, label: d.department_code })), 'Choose department')}
        {select('Semester', pick.semesterId, !pick.departmentId, v => choose({ semesterId: v }), semesters.map(s => ({ value: s.id, label: `Semester ${s.number}` })), 'Choose semester')}
        {select('Section', pick.sectionId, !pick.departmentId, v => choose({ sectionId: v }), sections.map(s => ({ value: s.id, label: s.name })), 'Choose section')}
      </fieldset>
      <div className="flex justify-end gap-3"><button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold" onClick={onClose} disabled={busy}>Cancel</button>
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={busy}>{busy ? 'Saving…' : 'Save teacher'}</button></div>
    </form>
  </dialog>;
}
