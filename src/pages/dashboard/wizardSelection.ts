const keys = ['batchYear', 'batchDegree', 'batchDepartment', 'batchSemester'];

/** Changing a parent invalidates every descendant selection. */
export function selectAcademicParent(previous: URLSearchParams, key: string, value: string) {
  const next = new URLSearchParams(previous);
  const index = keys.indexOf(key);
  if (index < 0) throw new Error('Unknown academic selection');
  keys.slice(index).forEach(name => next.delete(name));
  if (value) next.set(key, value);
  return next;
}

export function academicStepRequirement(_step: number): [string, string] | null {
  // Parent selections are collected in add dialogs or the student import workbook.
  return null;
}

/** Last batch → section chosen in the Master Wizard, used to pre-fill the next form. */
export type WizardPick = { batchId: string; degreeId: string; departmentId: string; semesterId: string; sectionId: string };
const pickKey = 'masterWizardPick';
export const emptyPick: WizardPick = { batchId: '', degreeId: '', departmentId: '', semesterId: '', sectionId: '' };
export function readWizardPick(): WizardPick {
  try { return { ...emptyPick, ...JSON.parse(sessionStorage.getItem(pickKey) || '{}') }; } catch { return emptyPick; }
}
export function saveWizardPick(pick: WizardPick) {
  try { sessionStorage.setItem(pickKey, JSON.stringify(pick)); } catch { /* private mode: pre-fill is optional */ }
}
