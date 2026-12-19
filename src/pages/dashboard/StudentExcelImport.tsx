import { useRef, useState } from 'react';
import { readSheet } from 'read-excel-file/browser';
import writeXlsxFile from 'write-excel-file/browser';
import { collegeApi, collegeError, type CollegeStudent } from '@/api/collegeApi';

export type ImportTarget = {
  batchLabel: string; endYear: number; program: string; department: string;
  semesterId: string; semesterNumber: number; sectionId: string; sectionName: string;
};
const HEAD = ['Batch', 'Degree', 'Department', 'Semester', 'Section', 'Roll Number', 'Student Name', 'Phone', 'Email'];
const ROWS = 100;
const cell = (v: unknown) => (v == null ? '' : String(v).trim());

// Phone is the student's identity. 10 digits = +91; otherwise a full number with country code.
function phoneOf(raw: string) {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return digits.length >= 7 && digits.length <= 15 ? `+${digits}` : '';
}

export default function StudentExcelImport({ target, students, onDone }: { target: ImportTarget; students: CollegeStudent[]; onDone: (message: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);

  async function template() {
    const fixed = [target.batchLabel, target.program, target.department, `Semester ${target.semesterNumber}`, target.sectionName || '—'];
    const head = HEAD.map(value => ({ value, fontWeight: 'bold' as const }));
    const rows = Array.from({ length: ROWS }, () => [...fixed.map(value => ({ value, color: '#64748b' })), ...[0, 1, 2, 3].map(() => null)]);
    const name = `students-${target.program}-${target.department}-sem${target.semesterNumber}${target.sectionName ? `-${target.sectionName}` : ''}.xlsx`;
    await writeXlsxFile([head, ...rows] as never, { columns: HEAD.map((_, i) => ({ width: i < 5 ? 14 : 22 })) } as never).toFile(name);
  }

  async function run(file: File) {
    setBusy(true); setProblems([]);
    const issues: string[] = [];
    const ids: string[] = [];
    let created = 0;
    try {
      const sheet = await readSheet(file);
      const header = (sheet[0] ?? []).map(h => cell(h).toLowerCase());
      const col = (name: string) => header.indexOf(name.toLowerCase());
      const c = { roll: col('Roll Number'), name: col('Student Name'), phone: col('Phone'), email: col('Email') };
      if (c.name < 0 || c.phone < 0) throw new Error('This is not the template. Download the template and fill Student Name and Phone.');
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
        const key = `${phone}|${roll}`;
        if (seen.has(key)) { issues.push(`${line} (${name}): same phone and roll number repeated in the sheet`); continue; }
        seen.add(key);
        // Phone identifies the student; roll number only separates two students sharing one phone.
        const known = students.find(s => s.phone === phone && String(s.roll_number) === roll);
        if (known) { ids.push(known.id); continue; }
        try {
          const made = await collegeApi.save<{ student_id?: string }>('students', {
            full_name: name, roll_number: roll, email, phone, program: target.program, department_code: target.department,
            batch_label: target.batchLabel, graduation_year: target.endYear, date_of_birth: null, cgpa: null,
            status: 'active', gender: null, allow_student_photo_upload: false,
          });
          if (made?.student_id) { ids.push(made.student_id); created += 1; }
        } catch (e) { issues.push(`${line} (${name}): ${collegeError(e)}`); }
      }
      if (ids.length) await collegeApi.save('master/structure/enroll', { semester_id: target.semesterId, student_ids: ids, ...(target.sectionId ? { section_id: target.sectionId } : {}) });
      setProblems(issues);
      onDone(`${ids.length} student${ids.length === 1 ? '' : 's'} placed in ${target.program} ${target.department} · Semester ${target.semesterNumber}${target.sectionName ? ` · Section ${target.sectionName}` : ''} (${created} new)${issues.length ? `, ${issues.length} row${issues.length === 1 ? '' : 's'} skipped` : ''}.`);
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
