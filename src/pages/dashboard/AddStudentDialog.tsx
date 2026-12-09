import { useEffect, useRef, useState, type FormEvent } from 'react';
import { collegeApi, collegeError } from '@/api/collegeApi';
import type { Structure } from './WizardAcademicStructure';

type CatalogProgram = { code: string; display_name: string; departments: { code: string; display_name: string }[] };
export type AddStudentDefaults = { batchId: string; programCode: string; departmentCode: string; semesterId: string; sectionId: string };

const codes: [string, string][] = [['+91', 'India (+91)'], ['+1', 'USA / Canada (+1)'], ['+44', 'UK (+44)'], ['+971', 'UAE (+971)'], ['+65', 'Singapore (+65)'], ['+61', 'Australia (+61)']];
const field = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';
const label = 'text-sm font-medium text-slate-700 dark:text-slate-200';
const star = <span className="text-red-500"> *</span>;

export default function AddStudentDialog({ structure, defaults, onClose, onCreated }: {
  structure: Structure; defaults: AddStudentDefaults; onClose: () => void; onCreated: (message: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [programs, setPrograms] = useState<CatalogProgram[]>([]);
  const [program, setProgram] = useState(defaults.programCode);
  const [department, setDepartment] = useState(defaults.departmentCode);
  const [batchId, setBatchId] = useState(defaults.batchId);
  const [semesterId, setSemesterId] = useState(defaults.semesterId);
  const [sectionId, setSectionId] = useState(defaults.sectionId);
  const [graduationYear, setGraduationYear] = useState('');
  const [country, setCountry] = useState('+91');
  const [phone, setPhone] = useState('');
  const [allowPhoto, setAllowPhoto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => {
    const c = new AbortController();
    collegeApi.get<{ programs: CatalogProgram[] }>('academic-catalog', c.signal).then(r => { if (!c.signal.aborted) setPrograms(r.programs); }).catch(() => {});
    return () => c.abort();
  }, []);

  const offerings = structure.degree.filter(d => d.program_code === program);
  const batches = structure.batch.filter(b => b.is_active && offerings.some(d => d.batch_id === b.id));
  const batch = batches.find(b => b.id === batchId);
  const degreeIds = new Set(offerings.filter(d => d.batch_id === batchId).map(d => d.id));
  const dept = structure.department.find(d => degreeIds.has(d.batch_degree_id) && d.department_code === department);
  const semesters = structure.semester.filter(s => s.department_id === dept?.id && s.is_active).sort((a, b) => a.number - b.number);
  const sections = structure.section.filter(s => s.department_id === dept?.id).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const departments = programs.find(p => p.code === program)?.departments ?? [];
  const year = graduationYear || (batch ? String(batch.end_year) : '');

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    const digits = phone.replace(/\D/g, '');
    if (country === '+91' ? digits.length !== 10 : digits.length < 7 || digits.length > 15) { setError(country === '+91' ? 'Enter a 10 digit mobile number.' : 'Enter 7 to 15 digits.'); return; }
    if (!batch) { setError('Choose a batch year configured for this program.'); return; }
    if (semesterId && !semesters.some(s => s.id === semesterId)) { setError('Choose a semester of this batch and department.'); return; }
    setBusy(true); setError('');
    try {
      const created = await collegeApi.save<{ student_id?: string }>('students', {
        full_name: String(f.get('full_name')).trim(), roll_number: String(f.get('roll_number')).trim(), email: String(f.get('email')).trim(),
        phone: `${country}${digits}`, program, department_code: department, batch_label: batch.label,
        graduation_year: Number(year), date_of_birth: f.get('date_of_birth') || null,
        cgpa: String(f.get('cgpa') || '').trim() ? Number(f.get('cgpa')) : null,
        status: f.get('status'), gender: f.get('gender') || null, allow_student_photo_upload: allowPhoto,
      });
      if (semesterId) {
        if (!created?.student_id) throw new Error('Student was created but could not be enrolled. Enroll it from the list.');
        await collegeApi.save('master/structure/enroll', { semester_id: semesterId, student_ids: [created.student_id], ...(sectionId ? { section_id: sectionId } : {}) });
      }
      onCreated(`${String(f.get('full_name')).trim()} added${semesterId ? ' and enrolled' : ''}.`);
    } catch (err) { setError(err instanceof Error && !('response' in err) ? err.message : collegeError(err)); } finally { setBusy(false); }
  }

  return <dialog ref={ref} aria-label="Add student" onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}
    className="m-auto max-h-[92dvh] w-[calc(100%-24px)] max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 backdrop:bg-black/60 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
    <form onSubmit={e => void save(e)} className="space-y-5 p-6">
      <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
        <h2 className="text-2xl font-bold">Add student</h2>
        <button type="button" aria-label="Close" disabled={busy} onClick={onClose} className="rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700">✕</button>
      </div>
      <p className="text-sm text-slate-500">Fields marked <span className="text-red-500">*</span> are required.</p>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <div className="grid gap-4 md:grid-cols-3">
        <label className={label}>Full name{star}<input name="full_name" required maxLength={150} className={field} /></label>
        <label className={label}>Student ID / Roll number{star}<input name="roll_number" required maxLength={60} className={field} /></label>
        <label className={label}>Email{star}<input name="email" type="email" required className={field} /></label>
        <div className={label}>Phone{star}
          <div className="mt-1 flex gap-2">
            <select aria-label="Country code" value={country} onChange={e => setCountry(e.target.value)} className={`${field} mt-0 w-44 font-semibold`}>{codes.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            <input aria-label="Phone number" required inputMode="numeric" placeholder="Phone number" value={phone} onChange={e => setPhone(e.target.value.replace(/\D/g, ''))} className={`${field} mt-0`} />
          </div>
          <small className="font-normal text-slate-500">India (+91) is selected by default. Choose another country code if needed.</small>
        </div>
        <label className={label}>Program{star}<select required value={program} onChange={e => { setProgram(e.target.value); setDepartment(''); setBatchId(''); setSemesterId(''); setSectionId(''); }} className={field}>
          <option value="">Choose program</option>{programs.map(p => <option key={p.code} value={p.code}>{p.display_name}</option>)}</select></label>
        <label className={label}>Department{star}<select required value={department} onChange={e => { setDepartment(e.target.value); setSemesterId(''); setSectionId(''); }} className={field}>
          <option value="">Choose department</option>{departments.map(d => <option key={d.code} value={d.code}>{d.display_name}</option>)}</select>
          <small className="font-normal text-slate-500">Choose a department configured under this program.</small></label>
        <label className={label}>Batch year{star}<select required value={batchId} onChange={e => { setBatchId(e.target.value); setSemesterId(''); setSectionId(''); setGraduationYear(''); }} className={field}>
          <option value="">Choose batch year</option>{batches.map(b => <option key={b.id} value={b.id}>{b.entry_year}–{b.end_year}</option>)}</select></label>
        <label className={label}>Semester <small className="font-normal">(optional)</small><select value={semesterId} disabled={!dept} onChange={e => { setSemesterId(e.target.value); setSectionId(''); }} className={field}>
          <option value="">Choose semester</option>{semesters.map(s => <option key={s.id} value={s.id}>Semester {s.number}</option>)}</select></label>
        <label className={label}>Section <small className="font-normal">(optional)</small><select value={sectionId} disabled={!semesterId} onChange={e => setSectionId(e.target.value)} className={field}>
          <option value="">Not assigned</option>{sections.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label className={label}>Gender <small className="font-normal">(optional)</small><select name="gender" defaultValue="" className={field}>
          <option value="">Not recorded</option><option>Male</option><option>Female</option><option>Other</option><option>Prefer not to say</option></select></label>
        <label className={label}>Date of birth <small className="font-normal">(Optional)</small><input name="date_of_birth" type="date" max={new Date().toISOString().slice(0, 10)} className={field} /></label>
        <label className={label}>Graduation year{star}<input required type="number" min={2000} max={2100} value={year} onChange={e => setGraduationYear(e.target.value)} className={field} /></label>
        <label className={label}>CGPA <small className="font-normal">(optional)</small><input name="cgpa" type="number" step="0.01" min={0} max={10} className={field} /></label>
        <label className={label}>Status{star}<select name="status" defaultValue="active" className={field}><option value="active">Active</option><option value="inactive">Inactive</option><option value="placed">Placed</option></select></label>
      </div>
      <label className="flex gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"><input type="checkbox" checked={allowPhoto} onChange={e => setAllowPhoto(e.target.checked)} className="mt-1" />
        <span><strong className="block text-sm">Allow student to upload profile photo</strong><span className="text-sm text-slate-500">If enabled, the student can upload or capture their own profile photo from My Profile until a verified photo is saved.</span></span></label>
      <div className="flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
        <button type="button" disabled={busy} onClick={onClose} className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold dark:border-slate-700">Cancel</button>
        <button disabled={busy} className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Save student'}</button>
      </div>
    </form>
  </dialog>;
}
