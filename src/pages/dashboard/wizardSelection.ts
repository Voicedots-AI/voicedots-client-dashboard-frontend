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
