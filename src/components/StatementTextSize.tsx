/**
 * Statements use the standard size; the only text size control is in the left menu (it
 * changes the whole app). Kept as a small hook so the statement views stay unchanged.
 */
export type StatementTextSizeView = 'fs_view' | 'upload_review';

/** The zoom factor for the statement paper in this view (always 1 = standard). */
export function useStatementTextSize(_view: StatementTextSizeView): [number, (zoom: number) => void] {
  return [1, () => {}];
}

/** No separate statement text size any more. */
export function StatementTextSizeControl(_props: { view: StatementTextSizeView }) {
  return null;
}
