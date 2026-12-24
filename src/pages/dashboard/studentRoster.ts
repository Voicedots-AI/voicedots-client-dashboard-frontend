import { collegeApi, type CollegeStudent } from '@/api/collegeApi';
import type { Structure } from './WizardAcademicStructure';

const PAGE = 100;

/** Every student of the institution, read page by page. */
export async function loadAllStudents(signal?: AbortSignal) {
  const rows: CollegeStudent[] = [];
  for (let offset = 0; offset < 10000; offset += PAGE) {
    const page = await collegeApi.get<{ items: CollegeStudent[] }>(`students?limit=${PAGE}&offset=${offset}`, signal);
    rows.push(...page.items);
    if (page.items.length < PAGE) break;
  }
  return rows;
}

/** Student id → the semester and section they are currently placed in. */
export function currentPlacement(structure: Structure) {
  const semesters = new Map(structure.semester.map(s => [s.id, s.number]));
  const sections = new Map(structure.section.map(s => [s.id, s.name]));
  return new Map((structure.enrollment ?? []).map(e => [e.student_id, {
    semester: semesters.get(e.semester_id), section: e.section_id ? sections.get(e.section_id) : undefined,
  }]));
}
