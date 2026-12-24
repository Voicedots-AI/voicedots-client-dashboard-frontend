import { useRef, useState } from 'react';
import { readSheet } from 'read-excel-file/browser';
import writeXlsxFile from 'write-excel-file/browser';
import { collegeApi, collegeError, type CollegeStudent } from '@/api/collegeApi';
import type { Structure } from './WizardAcademicStructure';

/** Values pre-filled into the template when the wizard filters are already chosen. Any of them may be blank. */
export type ImportDefaults = { batchLabel?: string; program?: string; department?: string; semesterNumber?: number; sectionName?: string };
const HEAD = ['Batch', 'Degree', 'Department', 'Semester', 'Section', 'Roll Number', 'Student Name', 'Phone', 'Email'];
const ROWS = 100;
const cell = (v: unknown) => (v == null ? '' : String(v).trim());
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// Phone is the student's identity. 10 digits = +91; otherwise a full number with country code.
function phoneOf(raw: string) {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return digits.length >= 7 && digits.length <= 15 ? `+${digits}` : '';
}

/** Find the batch → degree → department → semester → section a sheet row names. */
function placeOf(structure: Structure, batchLabel: string, program: string, department: string, semester: string, section: string) {
  const batch = structure.batch.find(b => same(b.label, batchLabel) || same(`${b.entry_year}-${b.end_year}`, batchLabel));
  if (!batch) return { error: `batch "${batchLabel || 'blank'}" is not set up in the Master Wizard` };
  const degree = structure.degree.find(d => d.batch_id === batch.id && same(d.program_code, program));
  if (!degree) return { error: `degree "${program || 'blank'}" is not set up for batch ${batch.label}` };
  const dept = structure.department.find(d => d.batch_degree_id === degree.id && same(d.department_code, department));
  if (!dept) return { error: `department "${department || 'blank'}" is not set up for ${batch.label} ${degree.program_code}` };
  const number = Number(semester.replace(/\D/g, ''));
  const sem = number ? structure.semester.find(s => s.department_id === dept.id && s.number === number && s.is_active) : undefined;
  if (semester && !sem) return { error: `Semester ${number || semester} is not an active semester of ${degree.program_code} ${dept.department_code}` };
  const sec = section && section !== '—' ? structure.section.find(s => s.department_id === dept.id && same(s.name, section)) : undefined;
  if (section && section !== '—' && !sec) return { error: `section "${section}" is not set up for ${dept.department_code}` };
  return { batch, degree, dept, sem, sec };
}

export default function StudentExcelImport({ structure, defaults = {}, students, onDone }: {
  structure: Structure; defaults?: ImportDefaults; students: CollegeStudent[]; onDone: (message: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);

  async function template() {
    const fixed = [defaults.batchLabel, defaults.program, defaults.department, defaults.semesterNumber ? `Semester ${defaults.semesterNumber}` : '', defaults.sectionName]
      .map(value => (value ? { value, color: '#64748b' } : null));
    const head = HEAD.map(value => ({ value, fontWeight: 'bold' as const }));
    const rows = Array.from({ length: ROWS }, () => [...fixed, null, null, null, null]);
    const parts = [defaults.program, defaults.department, defaults.semesterNumber ? `sem${defaults.semesterNumber}` : '', defaults.sectionName].filter(Boolean);
    const name = `students${parts.length ? `-${parts.join('-')}` : '-template'}.xlsx`;
    await writeXlsxFile([head, ...rows] as never, { columns: HEAD.map((_, i) => ({ width: i < 5 ? 14 : 22 })) } as never).toFile(name);
  }

  async function run(file: File) {
    setBusy(true); setProblems([]);
    const issues: string[] = [];
    const groups = new Map<string, { semesterId: string; sectionId: string; ids: string[] }>();
    let created = 0, placed = 0, saved = 0;
    try {
      const sheet = await readSheet(file);
      const header = (sheet[0] ?? []).map(h => cell(h).toLowerCase());
      const col = (name: string) => header.indexOf(name.toLowerCase());
      const c = { batch: col('Batch'), degree: col('Degree'), dept: col('Department'), sem: col('Semester'), sec: col('Section'),
        roll: col('Roll Number'), name: col('Student Name'), phone: col('Phone'), email: col('Email') };
      if (c.name < 0 || c.phone < 0) throw new Error('This is not the template. Download the template and fill Student Name and Phone.');
      const pick = (row: unknown[], index: number, fallback = '') => (index >= 0 && cell(row[index])) || fallback;
      const seen = new Set<string>();
      let serial = 0;
      for (let i = 1; i < sheet.length; i++) {
        const row = sheet[i];
        const name = cell(row[c.name]);
        if (!name && !cell(row[c.phone])) continue; // empty template row
        serial += 1;
        const line = `Row ${i + 1}`;
        const phone = phoneOf(cell(row[c.phone]));
        const roll = (c.roll >= 0 && cell(row[c.roll])) || String(serial); // college's roll number, else 1, 2, 3…
        const email = c.email >= 0 ? cell(row[c.email]) : '';
        if (!name) { issues.push(`${line}: name is missing`); continue; }
        if (!phone) { issues.push(`${line} (${name}): phone must be 10 digits`); continue; }
        if (!/^\S+@\S+\.\S+$/.test(email)) { issues.push(`${line} (${name}): email is missing or wrong`); continue; }
        const place = placeOf(structure, pick(row, c.batch, defaults.batchLabel), pick(row, c.degree, defaults.program), pick(row, c.dept, defaults.department),
          pick(row, c.sem, defaults.semesterNumber ? String(defaults.semesterNumber) : ''), pick(row, c.sec, defaults.sectionName));
        if ('error' in place) { issues.push(`${line} (${name}): ${place.error}`); continue; }
        const key = `${phone}|${roll}`;
        if (seen.has(key)) { issues.push(`${line} (${name}): same phone and roll number repeated in the sheet`); continue; }
        seen.add(key);
        // Phone identifies the student; roll number only separates two students sharing one phone.
        let id = students.find(s => s.phone === phone && String(s.roll_number) === roll)?.id;
        if (!id) {
          try {
            const made = await collegeApi.save<{ student_id?: string }>('students', {
              full_name: name, roll_number: roll, email, phone, program: place.degree.program_code, department_code: place.dept.department_code,
              batch_label: place.batch.label, graduation_year: place.batch.end_year, date_of_birth: null, cgpa: null,
              status: 'active', gender: null, allow_student_photo_upload: false,
            });
            id = made?.student_id;
            if (id) created += 1;
          } catch (e) { issues.push(`${line} (${name}): ${collegeError(e)}`); continue; }
        }
        if (!id) continue;
        saved += 1;
        if (place.sem) {
          const group = `${place.sem.id}|${place.sec?.id ?? ''}`;
          if (!groups.has(group)) groups.set(group, { semesterId: place.sem.id, sectionId: place.sec?.id ?? '', ids: [] });
          groups.get(group)!.ids.push(id);
        }
      }
      for (const g of groups.values()) {
        try {
          await collegeApi.save('master/structure/enroll', { semester_id: g.semesterId, student_ids: g.ids, ...(g.sectionId ? { section_id: g.sectionId } : {}) });
          placed += g.ids.length;
        } catch (e) { issues.push(`${g.ids.length} student${g.ids.length === 1 ? '' : 's'} could not be placed in their semester: ${collegeError(e)}`); }
      }
      setProblems(issues);
      onDone(`${saved} student${saved === 1 ? '' : 's'} imported (${created} new, ${placed} placed in a semester)${issues.length ? `, ${issues.length} row${issues.length === 1 ? '' : 's'} skipped` : ''}.`);
    } catch (e) { setProblems([e instanceof Error && !('response' in e) ? e.message : collegeError(e)]); }
    finally { setBusy(false); if (input.current) input.current.value = ''; }
  }

  return <>
    <button type="button" className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold" onClick={() => void template()}>Download template</button>
    <button type="button" className="rounded-lg border border-indigo-600 px-3 py-1.5 font-semibold text-indigo-700 disabled:opacity-50 dark:text-indigo-300" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Importing…' : 'Import from Excel'}</button>
    <input ref={input} type="file" accept=".xlsx" hidden aria-label="Excel file with students" onChange={e => { const f = e.target.files?.[0]; if (f) void run(f); }} />
    {problems.length > 0 && <div role="alert" className="fixed bottom-4 right-4 z-50 max-h-64 w-96 overflow-auto rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 shadow-lg">
      <button type="button" className="float-right font-bold" aria-label="Close" onClick={() => setProblems([])}>×</button>
      <b>Please fix these rows and import again:</b><ul className="mt-1 list-disc pl-4">{problems.slice(0, 50).map(p => <li key={p}>{p}</li>)}</ul></div>}
  </>;
}
