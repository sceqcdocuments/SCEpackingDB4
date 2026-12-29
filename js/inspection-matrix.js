/* Southern Coast Exports (Pvt) Ltd - Mandatory Packing Material Inspection Matrix & Rules */
(function () {
  'use strict';

  const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F'];

  /**
   * Exact 9-Criteria Compliance Matrix per specification.
   */
  const CRITERIA = [
    { id: 1, name: 'Transportation of goods', active: ['A', 'B', 'C'] },
    { id: 2, name: 'Packing / storage condition', active: ['A', 'B', 'C', 'D'] },
    { id: 3, name: 'Physical measures', active: ['A', 'B', 'C', 'D', 'E', 'F'] },
    { id: 4, name: 'Cleanliness of received goods', active: ['A', 'B'] },
    { id: 5, name: 'Manufacturer details available', active: ['A', 'B', 'C', 'D', 'E'] },
    { id: 6, name: 'No any unapproved materials including allergens', active: ['A'] },
    { id: 7, name: 'COA available for each receipt', active: ['A'] },
    { id: 8, name: 'No any pest attacks/ contamination', active: ['A'] },
    { id: 9, name: 'Invoice received & tally the order', active: ['A'] }
  ];

  function normCat(category) {
    return String(category || '').trim().toLowerCase();
  }

  /**
   * Sample Size auto-fill rules based on category.
   * - 1/50: Corrugated Cartons, Styrofoam (Poly) boxes, Foil bags, foil Sheets
   * - 1/10: Vacuum bags, Inner Polythene(HDPE bags), Green paper, Gel Ice, Dip-mat sheet(White paper)
   */
  function getDefaultSampleSize(category) {
    const c = normCat(category);
    if (
      c === 'corrugated cartons' ||
      c === 'styrofoam (poly) boxes' ||
      c === 'foil bags' ||
      c === 'foil sheets'
    ) {
      return '1/50';
    }
    if (
      c === 'vacuum bags' ||
      c === 'inner polythene(hdpe bags)' ||
      c === 'green paper' ||
      c === 'gel ice' ||
      c === 'dip-mat sheet(white paper)'
    ) {
      return '1/10';
    }
    return '';
  }

  /**
   * Criteria 3 (Physical measures) YES columns when clicking quick-fill "checked" button.
   */
  function getCriteria3CheckedColumns(category) {
    const c = normCat(category);
    if (c === 'corrugated cartons') return ['A', 'D'];
    if (c === 'styrofoam (poly) boxes') return ['D'];
    if (c === 'foil bags' || c === 'foil sheets') return ['E', 'F'];
    if (c === 'vacuum bags' || c === 'inner polythene(hdpe bags)') return ['B', 'F'];
    if (c === 'green paper' || c === 'dip-mat sheet(white paper)') return ['B', 'E', 'F'];
    if (c === 'gel ice') return ['C'];
    return [];
  }

  /**
   * Create a blank inspection matrix object:
   * { [criteriaId]: { checks: { A: '', B: '', ... }, comment: '' } }
   */
  function createEmptyMatrix() {
    const matrix = {};
    for (const row of CRITERIA) {
      const checks = {};
      for (const col of row.active) {
        checks[col] = '';
      }
      matrix[row.id] = { checks, comment: '' };
    }
    return matrix;
  }

  /**
   * Build the matrix produced when clicking the "checked" quick-fill button.
   * - Criteria 1, 2, 4, 5, 6, 7, 8, 9: mark YES for ALL active requirements.
   * - Criteria 3 (Physical measures): mark YES only for category-specific requirements.
   *   (Other active cells in Criteria 3 remain unchanged or cleared to ''.)
   */
  function applyCheckedQuickFill(currentMatrix, category) {
    const next = {};
    const c3Cols = getCriteria3CheckedColumns(category);

    for (const row of CRITERIA) {
      const existingRow = currentMatrix && currentMatrix[row.id] ? currentMatrix[row.id] : { checks: {}, comment: '' };
      const checks = {};
      for (const col of row.active) {
        if (row.id === 3) {
          checks[col] = c3Cols.includes(col) ? 'YES' : '';
        } else {
          checks[col] = 'YES';
        }
      }
      next[row.id] = { checks, comment: existingRow.comment || '' };
    }
    return next;
  }

  /**
   * Validate whether an inspection matrix has at least one selection completed,
   * and check for any missing required active criteria (optional strictness).
   * Here we require that Criteria 1,2,4,5,6,7,8,9 active cells are filled AND
   * Criteria 3 has at least one requirement marked (so quick-fill "checked" passes immediately!).
   */
  function validateMatrix(matrix, category) {
    if (!matrix) return { valid: false, message: 'Inspection checklist is empty.' };
    const missing = [];
    for (const row of CRITERIA) {
      const rowData = matrix[row.id];
      const checks = rowData && rowData.checks ? rowData.checks : {};
      if (row.id === 3) {
        const expected = getCriteria3CheckedColumns(category);
        if (expected.length > 0) {
          const hasAny = expected.some((col) => !!checks[col]);
          const hasAnyOther = row.active.some((col) => !!checks[col]);
          if (!hasAny && !hasAnyOther) {
            missing.push(`#${row.id} ${row.name}`);
          }
        } else {
          const hasAny = row.active.some((col) => !!checks[col]);
          if (!hasAny) missing.push(`#${row.id} ${row.name}`);
        }
      } else {
        const missingCols = row.active.filter((col) => !checks[col]);
        if (missingCols.length > 0) {
          missing.push(`#${row.id} (${missingCols.join(', ')})`);
        }
      }
    }
    if (missing.length > 0) {
      return {
        valid: false,
        message: `Please complete inspection requirements for: ${missing.slice(0, 4).join('; ')}${missing.length > 4 ? ` (+${missing.length - 4} more)` : ''}. You can use the "checked" button to quick-fill.`
      };
    }
    return { valid: true, message: '' };
  }

  /**
   * Summarize overall status of an inspection (Pass / Issues Found / N/A Only).
   */
  function summarizeMatrix(matrix) {
    let yes = 0;
    let no = 0;
    let na = 0;
    if (!matrix) return { yes, no, na, status: 'PENDING' };
    for (const row of CRITERIA) {
      const checks = (matrix[row.id] && matrix[row.id].checks) || {};
      for (const col of row.active) {
        const val = checks[col];
        if (val === 'YES') yes++;
        else if (val === 'NO') no++;
        else if (val === 'N/A') na++;
      }
    }
    const status = no > 0 ? 'FAIL / HOLD' : yes > 0 ? 'PASS' : na > 0 ? 'N/A' : 'PENDING';
    return { yes, no, na, status };
  }

  window.InspectionRules = {
    COLUMNS,
    CRITERIA,
    getDefaultSampleSize,
    getCriteria3CheckedColumns,
    createEmptyMatrix,
    applyCheckedQuickFill,
    validateMatrix,
    summarizeMatrix
  };
})();
