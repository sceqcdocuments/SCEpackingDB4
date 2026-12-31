/* Southern Coast Exports (Pvt) Ltd - A4 Print Engine (PO, GRN, Inspection, Issue Note) */
(function () {
  'use strict';

  let currentOrientation = 'portrait';

  function setPageOrientation(orientation) {
    currentOrientation = orientation === 'landscape' ? 'landscape' : 'portrait';
    const styleEl = document.getElementById('dynamic-page-style');
    if (styleEl) {
      styleEl.textContent = `@media print { @page { size: A4 ${currentOrientation}; margin: ${currentOrientation === 'landscape' ? '6mm' : '8mm'}; } }`;
    }
    const sheet = document.querySelector('#print-preview-body .a4-sheet');
    if (sheet) {
      sheet.classList.remove('portrait', 'landscape');
      sheet.classList.add(currentOrientation);
    }
    const meta = document.getElementById('print-modal-meta');
    if (meta) {
      meta.textContent = `A4 ${currentOrientation.charAt(0).toUpperCase() + currentOrientation.slice(1)} Layout`;
    }
  }

  function openPrintModal(title, htmlContent, orientation = 'portrait') {
    const modal = document.getElementById('print-modal');
    const titleEl = document.getElementById('print-modal-title');
    const bodyEl = document.getElementById('print-preview-body');
    if (!modal || !bodyEl) return;

    titleEl.textContent = title;
    bodyEl.innerHTML = `<div class="a4-sheet ${orientation}">${htmlContent}</div>`;
    setPageOrientation(orientation);
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closePrintModal() {
    const modal = document.getElementById('print-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    document.body.style.overflow = '';
  }

  function bindToolbar() {
    const closeBtn = document.getElementById('print-close-btn');
    const printBtn = document.getElementById('print-execute-btn');
    const orientBtn = document.getElementById('print-orientation-btn');
    if (closeBtn) closeBtn.addEventListener('click', closePrintModal);
    if (printBtn) printBtn.addEventListener('click', () => window.print());
    if (orientBtn) {
      orientBtn.addEventListener('click', () => {
        setPageOrientation(currentOrientation === 'portrait' ? 'landscape' : 'portrait');
      });
    }
  }

  function renderDocControlTable(meta) {
    const e = window.Utils.esc;
    return `
      <table class="a4-doc-control" style="width:230px; flex-shrink:0;">
        <tbody>
          <tr><th style="width:48%;">Document Ref</th><td>${e(meta.documentRef || '')}</td></tr>
          <tr><th>ISSUE NO.</th><td>${e(meta.issueNo || '')}</td></tr>
          <tr><th>ISSUED DATE</th><td>${e(meta.issuedDate || '')}</td></tr>
          <tr><th>REVISION NO.</th><td>${e(meta.revisionNo || '')}</td></tr>
          <tr><th>REVISED DATE</th><td>${e(meta.revisedDate || '')}</td></tr>
          <tr><th>APPROVED BY</th><td>${e(meta.approvedBy || '')}</td></tr>
        </tbody>
      </table>
    `;
  }

  /**
   * 1. Purchase Order (A4 Portrait)
   * Exact header per spec:
   *  - Logo top left in front of company name
   *  - Row 1: SOUTHERN COAST EXPORT PVT LTD
   *  - Row 2: No.173/D/4/1, Gonawila Road/ Kimbulapitiya
   *  - Row 3: Purchase order
   */
  async function printPO(po) {
    const e = window.Utils.esc;
    const fmt = window.Utils.formatMoney;
    const fnum = window.Utils.formatNum;
    const items = Array.isArray(po.items) ? po.items : [];
    const grandTotal = items.reduce((sum, it) => sum + window.Utils.toNum(it.lineTotal), 0);

    const rowsHtml = items
      .map(
        (it, idx) => `
          <tr>
            <td style="text-align:center; width:36px;">${idx + 1}</td>
            <td>${e(it.itemName)}</td>
            <td>${e(it.category || '')}</td>
            <td style="text-align:right; width:75px;">${fnum(it.qty)}</td>
            <td style="text-align:right; width:95px;">${fmt(it.unitPrice)}</td>
            <td style="text-align:right; width:105px;">${fmt(it.lineTotal)}</td>
          </tr>`
      )
      .join('');

    // Resolve contact info: saved on PO -> fallback to current logged-in user's profile
    const sess = window.Auth.getSession() || {};
    let contact = po.preparedContact || null;
    if (!contact) {
      const u = sess.id ? await window.db.users.get(sess.id) : null;
      contact = {
        fullName: po.preparedBy || (u ? u.fullName : sess.fullName) || '',
        username: (u ? u.username : sess.username) || '',
        role: (u ? u.role : sess.role) || '',
        mobile: (u ? u.mobile : sess.mobile) || '',
        telephone: (u ? u.telephone : sess.telephone) || '',
        email: (u ? u.email : sess.email) || ''
      };
    }

    const html = `
      <div style="display:flex; align-items:center; gap:14px; border-bottom:2px solid #0b3c4d; padding-bottom:10px; margin-bottom:14px;">
        <img src="assets/logo.jpg" alt="Southern Coast Logo" class="a4-logo">
        <div style="flex:1;">
          <div style="font-size:19px; font-weight:800; letter-spacing:0.02em; color:#0b3c4d;">SOUTHERN COAST EXPORT PVT LTD</div>
          <div style="font-size:12px; color:#334155; margin-top:2px;">No.173/D/4/1, Gonawila Road/ Kimbulapitiya</div>
          <div style="font-size:14px; font-weight:700; color:#0e6f8c; margin-top:4px; text-transform:uppercase;">Purchase order</div>
        </div>
      </div>

      <table style="margin-bottom:14px;">
        <tbody>
          <tr>
            <th style="width:18%;">Supplier Name</th>
            <td style="width:34%; font-weight:700;">${e(po.supplierName)}</td>
            <th style="width:20%;">PO Number</th>
            <td style="width:28%; font-weight:700;">${e(po.poNumber)}</td>
          </tr>
          <tr>
            <th>Supplier Address</th>
            <td>${e(po.supplierAddress || '—')}</td>
            <th>PO Date</th>
            <td>${e(window.Utils.formatDate(po.date))}</td>
          </tr>
          <tr>
            <th>Date of Delivery</th>
            <td style="font-weight:700;">${po.deliveryDate ? e(window.Utils.formatDate(po.deliveryDate)) : '—'}</td>
            <th>Prepared By</th>
            <td>${e(po.preparedBy || '')}</td>
          </tr>
          ${po.notes ? `<tr><th>Notes</th><td colspan="3">${e(po.notes)}</td></tr>` : ''}
        </tbody>
      </table>

      <table style="margin-bottom:10px;">
        <thead>
          <tr>
            <th style="text-align:center; width:36px;">#</th>
            <th>Item</th>
            <th>Category</th>
            <th style="text-align:right; width:75px;">Order Qty</th>
            <th style="text-align:right; width:95px;">Unit Price</th>
            <th style="text-align:right; width:105px;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="6" style="text-align:center; padding:12px;">No items</td></tr>'}
        </tbody>
        <tfoot>
          <tr>
            <th colspan="5" style="text-align:right; font-size:12px;">GRAND TOTAL</th>
            <th style="text-align:right; font-size:12px;">${fmt(grandTotal)}</th>
          </tr>
        </tfoot>
      </table>

      <div class="a4-avoid-break" style="margin-top:36px; display:flex; justify-content:space-between; gap:40px;">
        <div style="width:240px;">
          <div style="font-size:11px; margin-bottom:2px;"><strong>Prepared by:</strong> ${e(po.preparedBy || '')}</div>
          <div class="a4-sign-line" style="margin-top:34px;">Prepared by (${e(po.preparedBy || 'Signature')})</div>
        </div>
        <div style="width:220px;">
          <div style="font-size:11px; margin-bottom:2px;">&nbsp;</div>
          <div class="a4-sign-line" style="margin-top:34px;">Authorized Signature</div>
        </div>
      </div>

      <!-- Contact Information (Logged/Prepared Person Credentials & Contact Details) -->
      <div class="a4-avoid-break" style="margin-top:28px; border-top:2px solid #0b3c4d; padding-top:8px;">
        <div style="font-size:10.5px; font-weight:800; text-transform:uppercase; color:#0b3c4d; margin-bottom:4px;">Contact Information</div>
        <table class="a4-doc-control" style="width:100%;">
          <tbody>
            <tr>
              <th style="width:18%;">Contact Person</th>
              <td style="width:32%; font-weight:700;">${e(contact.fullName || po.preparedBy || '—')}</td>
              <th style="width:18%;">User ID / Role</th>
              <td style="width:32%;">${e(contact.username || '—')}${contact.role ? ` (${e(contact.role)})` : ''}</td>
            </tr>
            <tr>
              <th>Mobile Number</th>
              <td>${e(contact.mobile || '—')}</td>
              <th>Telephone</th>
              <td>${e(contact.telephone || '—')}</td>
            </tr>
            <tr>
              <th>Email</th>
              <td colspan="3">${e(contact.email || '—')}</td>
            </tr>
          </tbody>
        </table>
      </div>
    `;

    openPrintModal(`Purchase Order — ${po.poNumber}`, html, 'portrait');
  }

  /**
   * 2. Goods Received Note (A4 Portrait)
   * Header: Logo + Southern Coast Exports (Pvt) Ltd + No.173/D/4/1, Gonawila road, Kimbulapitiya
   * Document Control from Settings ('grn')
   * Bottom signatures: Goods Delivered By & Good Received by
   */
  async function printGRN(grn, grnItems) {
    const e = window.Utils.esc;
    const fnum = window.Utils.formatNum;
    const meta = await window.DBHelper.getDocSettings('grn');
    const items = Array.isArray(grnItems) ? grnItems : await window.db.grnItems.where('grnId').equals(grn.id).toArray();

    const rowsHtml = items
      .map(
        (it, idx) => `
          <tr>
            <td style="text-align:center; width:34px;">${idx + 1}</td>
            <td>${e(it.itemName)}</td>
            <td>${e(it.category || '')}</td>
            <td style="font-weight:700;">${e(it.lotNumber || '—')}</td>
            <td style="text-align:right;">${fnum(it.receivedQty)}</td>
            <td style="text-align:center; font-weight:700; color:#166534;">${it.inspectionSaved ? 'Completed' : 'Pending'}</td>
          </tr>`
      )
      .join('');

    const html = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; border-bottom:2px solid #0b3c4d; padding-bottom:10px; margin-bottom:14px;">
        <div style="display:flex; align-items:center; gap:12px; flex:1;">
          <img src="assets/logo.jpg" alt="Southern Coast Logo" class="a4-logo">
          <div>
            <div style="font-size:17px; font-weight:800; color:#0b3c4d;">Southern Coast Exports (Pvt) Ltd</div>
            <div style="font-size:11.5px; color:#334155; margin-top:2px;">No.173/D/4/1, Gonawila road, Kimbulapitiya</div>
            <div style="font-size:14px; font-weight:700; color:#0e6f8c; margin-top:5px; text-transform:uppercase;">Goods Received Note (GRN)</div>
          </div>
        </div>
        ${renderDocControlTable(meta)}
      </div>

      <table style="margin-bottom:14px;">
        <tbody>
          <tr>
            <th style="width:20%;">GRN Number</th>
            <td style="width:30%; font-weight:800; font-size:12px;">${e(grn.grnNumber)}</td>
            <th style="width:20%;">Receiving Date</th>
            <td style="width:30%;">${e(window.Utils.formatDate(grn.receivingDate))}</td>
          </tr>
          <tr>
            <th>Supplier Name</th>
            <td style="font-weight:700;">${e(grn.supplierName)}</td>
            <th>PO Number</th>
            <td>${e(grn.poNumber || '—')}</td>
          </tr>
          <tr>
            <th>Invoice / Delivery Note</th>
            <td colspan="3">${e(grn.invoiceNo || '—')}</td>
          </tr>
        </tbody>
      </table>

      <table style="margin-bottom:12px;">
        <thead>
          <tr>
            <th style="text-align:center; width:34px;">#</th>
            <th>Item</th>
            <th>Category</th>
            <th>Lot Number</th>
            <th style="text-align:right; width:100px;">Received Qty</th>
            <th style="text-align:center; width:90px;">Inspection</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="6" style="text-align:center; padding:12px;">No items</td></tr>'}
        </tbody>
      </table>

      <div style="font-size:10.5px; color:#334155; margin-top:10px;">
        Note: Mandatory Packing Material Inspection completed for all received items prior to saving/printing this GRN.
      </div>

      <div class="a4-avoid-break" style="margin-top:48px; display:flex; justify-content:space-between; gap:50px;">
        <div style="flex:1;">
          <div class="a4-sign-line">Goods Delivered By</div>
        </div>
        <div style="flex:1;">
          <div class="a4-sign-line">Good Received by</div>
        </div>
      </div>
    `;

    openPrintModal(`GRN — ${grn.grnNumber}`, html, 'portrait');
  }

  /**
   * 3. Packing Material Inspection Report (A4 Landscape recommended for A-F matrix!)
   * Header: Logo + Southern Coast Exports (Pvt) Ltd + No.173/D/4/1, Gonawila road, Kimbulapitiya
   * Title: Packing Material Inspection Report
   * Footer: Editable Document Control from Settings ('inspection')
   * Signatures: Checked by & Verified by
   */
  async function printInspection(inspection) {
    const e = window.Utils.esc;
    const fnum = window.Utils.formatNum;
    const meta = await window.DBHelper.getDocSettings('inspection');
    const rules = window.InspectionRules;
    const matrix = inspection.matrix || {};

    function renderCheckCell(val) {
      const box = (label) => {
        const mark = val === label ? '✓' : '';
        return `<div style="white-space:nowrap; font-size:9px; line-height:1.3;"><span class="a4-print-check">${mark}</span>${label}</div>`;
      };
      return box('YES') + box('NO') + box('N/A');
    }

    const bodyRows = rules.CRITERIA.map((row) => {
      const rData = matrix[row.id] || { checks: {}, comment: '' };
      const checks = rData.checks || {};
      const colCells = rules.COLUMNS.map((col) => {
        if (!row.active.includes(col)) {
          return `<td class="insp-cell-blank-print" style="background:#e5e7eb; text-align:center; color:#94a3b8;">&nbsp;</td>`;
        }
        return `<td style="padding:3px 5px; width:56px;">${renderCheckCell(checks[col] || '')}</td>`;
      }).join('');
      return `
        <tr>
          <td style="text-align:center; width:26px; font-weight:700;">${row.id}</td>
          <td style="width:220px; font-weight:600; font-size:10.5px;">${e(row.name)}</td>
          ${colCells}
          <td style="min-width:120px; font-size:10px;">${e(rData.comment || '')}</td>
        </tr>`;
    }).join('');

    const html = `
      <div style="display:flex; align-items:center; gap:14px; border-bottom:2px solid #0b3c4d; padding-bottom:8px; margin-bottom:10px;">
        <img src="assets/logo.jpg" alt="Southern Coast Logo" class="a4-logo">
        <div style="flex:1;">
          <div style="font-size:18px; font-weight:800; color:#0b3c4d;">Southern Coast Exports (Pvt) Ltd</div>
          <div style="font-size:11.5px; color:#334155; margin-top:1px;">No.173/D/4/1, Gonawila road, Kimbulapitiya</div>
          <div style="font-size:14px; font-weight:700; color:#0e6f8c; margin-top:4px; text-transform:uppercase;">Packing Material Inspection Report</div>
        </div>
      </div>

      <table style="margin-bottom:10px;">
        <tbody>
          <tr>
            <th style="width:14%;">Date</th>
            <td style="width:19%;">${e(window.Utils.formatDate(inspection.date))}</td>
            <th style="width:14%;">GRN Number</th>
            <td style="width:20%; font-weight:700;">${e(inspection.grnNumber)}</td>
            <th style="width:13%;">Time</th>
            <td style="width:20%;">${e(inspection.time || '')}</td>
          </tr>
          <tr>
            <th>Material Received</th>
            <td colspan="2" style="font-weight:700;">${e(inspection.materialReceived)} ${inspection.category ? `<span style="font-weight:400; color:#475569;">(${e(inspection.category)})</span>` : ''}</td>
            <th>Quantity Received</th>
            <td>${fnum(inspection.quantityReceived)}</td>
            <td><strong>Sample Size:</strong> ${e(inspection.sampleSize || '—')}</td>
          </tr>
        </tbody>
      </table>

      <table style="margin-bottom:12px;">
        <thead>
          <tr>
            <th style="text-align:center; width:26px;">#</th>
            <th>Criteria</th>
            <th style="text-align:center; width:56px;">A</th>
            <th style="text-align:center; width:56px;">B</th>
            <th style="text-align:center; width:56px;">C</th>
            <th style="text-align:center; width:56px;">D</th>
            <th style="text-align:center; width:56px;">E</th>
            <th style="text-align:center; width:56px;">F</th>
            <th>Comment</th>
          </tr>
        </thead>
        <tbody>
          ${bodyRows}
        </tbody>
      </table>

      <div class="a4-avoid-break" style="margin-top:26px; display:flex; justify-content:space-between; gap:60px; margin-bottom:18px;">
        <div style="flex:1;">
          <div style="font-size:10.5px; margin-bottom:2px;"><strong>Inspector:</strong> ${e(inspection.checkedBy || '')}</div>
          <div class="a4-sign-line" style="margin-top:28px;">Checked by</div>
        </div>
        <div style="flex:1;">
          <div style="font-size:10.5px; margin-bottom:2px;">&nbsp;</div>
          <div class="a4-sign-line" style="margin-top:28px;">Verified by</div>
        </div>
      </div>

      <!-- Mandatory Editable Footer Document Control -->
      <div class="a4-avoid-break" style="border-top:2px solid #0b3c4d; padding-top:6px;">
        <table class="a4-doc-control" style="width:100%;">
          <tbody>
            <tr>
              <th>DOCUMENT REF</th>
              <td>${e(meta.documentRef || '')}</td>
              <th>ISSUE NO</th>
              <td>${e(meta.issueNo || '')}</td>
              <th>ISSUED DATE</th>
              <td>${e(meta.issuedDate || '')}</td>
            </tr>
            <tr>
              <th>REVISION NO</th>
              <td>${e(meta.revisionNo || '')}</td>
              <th>REVISED DATE</th>
              <td>${e(meta.revisedDate || '')}</td>
              <th>APPROVED BY</th>
              <td>${e(meta.approvedBy || '')}</td>
            </tr>
          </tbody>
        </table>
      </div>
    `;

    openPrintModal(`Inspection Report — ${inspection.grnNumber} (${inspection.materialReceived})`, html, 'landscape');
  }

  /**
   * 4. Shipment Issue Note (A4 Portrait)
   */
  async function printIssueNote(issue, issueItems) {
    const e = window.Utils.esc;
    const fnum = window.Utils.formatNum;
    const meta = await window.DBHelper.getDocSettings('issue');
    const items = Array.isArray(issueItems) ? issueItems : await window.db.issueItems.where('issueId').equals(issue.id).toArray();

    // Load GRN numbers + suppliers for traceability
    const grns = await window.db.grns.toArray();
    const grnMap = new Map(grns.map((g) => [g.id, g]));

    const rowsHtml = items
      .map((it, idx) => {
        const grn = grnMap.get(it.grnId);
        return `
          <tr>
            <td style="text-align:center; width:34px;">${idx + 1}</td>
            <td>${e(it.itemName)}</td>
            <td>${e(it.category || '')}</td>
            <td style="font-weight:700;">${grn ? e(grn.grnNumber) : '—'}</td>
            <td>${e(it.lotNumber || '—')}</td>
            <td>${grn ? e(grn.supplierName) : '—'}</td>
            <td style="text-align:right; font-weight:700;">${fnum(it.issuedQty)}</td>
            <td style="text-align:right; font-weight:700;">${fnum(it.additionalQty || 0)}</td>
          </tr>`;
      })
      .join('');

    const html = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; border-bottom:2px solid #0b3c4d; padding-bottom:10px; margin-bottom:14px;">
        <div style="display:flex; align-items:center; gap:12px; flex:1;">
          <img src="assets/logo.jpg" alt="Southern Coast Logo" class="a4-logo">
          <div>
            <div style="font-size:17px; font-weight:800; color:#0b3c4d;">Southern Coast Exports (Pvt) Ltd</div>
            <div style="font-size:11.5px; color:#334155; margin-top:2px;">No.173/D/4/1, Gonawila road, Kimbulapitiya</div>
            <div style="font-size:14px; font-weight:700; color:#0e6f8c; margin-top:5px; text-transform:uppercase;">Shipment Issue Note</div>
          </div>
        </div>
        ${renderDocControlTable(meta)}
      </div>

      <table style="margin-bottom:14px;">
        <tbody>
          <tr>
            <th style="width:20%;">Issued Date</th>
            <td style="width:30%;">${e(window.Utils.formatDate(issue.issuedDate))}</td>
            <th style="width:20%;">Invoice Number</th>
            <td style="width:30%; font-weight:700;">${e(issue.invoiceNumber || '—')}</td>
          </tr>
          <tr>
            <th>Shipment Name</th>
            <td colspan="3" style="font-weight:700;">${e(issue.shipmentName)}</td>
          </tr>
          <tr>
            <th>Requested By</th>
            <td>${e(issue.requestedBy || '—')}</td>
            <th>Material Issued By</th>
            <td>${e(issue.issuedBy || '—')}</td>
          </tr>
        </tbody>
      </table>

      <table style="margin-bottom:12px;">
        <thead>
          <tr>
            <th style="text-align:center; width:34px;">#</th>
            <th>Item</th>
            <th>Category</th>
            <th>GRN No.</th>
            <th>Lot No.</th>
            <th>Supplier</th>
            <th style="text-align:right; width:85px;">Issued Qty</th>
            <th style="text-align:right; width:85px;">Additional Qty</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="8" style="text-align:center; padding:12px;">No items</td></tr>'}
        </tbody>
      </table>

      <div class="a4-avoid-break" style="margin-top:48px; display:flex; justify-content:space-between; gap:50px;">
        <div style="flex:1;">
          <div style="font-size:10.5px; text-align:center;">${e(issue.requestedBy || '')}</div>
          <div class="a4-sign-line" style="margin-top:26px;">Requested By</div>
        </div>
        <div style="flex:1;">
          <div style="font-size:10.5px; text-align:center;">${e(issue.issuedBy || '')}</div>
          <div class="a4-sign-line" style="margin-top:26px;">Material Issued By</div>
        </div>
      </div>
    `;

    openPrintModal(`Shipment Issue Note — ${issue.shipmentName}`, html, 'portrait');
  }

  /**
   * 5. Selected Shipment Packing Material Traceback Summary (A4 Landscape)
   * Strictly prints ONLY the selected shipment's traceback summary.
   */
  async function printTracebackSummary(issue, lines, grnsMap, inspectionsLookupFn, adjustments = []) {
    const e = window.Utils.esc;
    const fnum = window.Utils.formatNum;

    const calcAdj = (ii) => {
      let returned = 0;
      let damaged = 0;
      for (const a of adjustments) {
        const matchLine = a.issueItemId
          ? a.issueItemId === ii.id
          : a.grnId === ii.grnId && a.lotNumber === ii.lotNumber && a.itemName === ii.itemName;
        if (matchLine) {
          if (a.type === 'Returned') returned += window.Utils.toNum(a.qty);
          if (a.type === 'Damaged') damaged += window.Utils.toNum(a.qty);
        }
      }
      return { returned: +returned.toFixed(3), damaged: +damaged.toFixed(3) };
    };

    const rowsHtml = (lines || [])
      .map((ii, idx) => {
        const grn = grnsMap.get(ii.grnId);
        const ins = typeof inspectionsLookupFn === 'function' ? inspectionsLookupFn(ii) : null;
        const { returned, damaged } = calcAdj(ii);
        const net = Math.max(0, +(window.Utils.toNum(ii.issuedQty) - returned - damaged).toFixed(3));
        const inspSummary = ins ? window.InspectionRules.summarizeMatrix(ins.matrix).status : 'NO RECORD';
        return `
          <tr>
            <td style="text-align:center; width:28px;">${idx + 1}</td>
            <td style="font-weight:700;">${e(ii.itemName)}</td>
            <td>${e(ii.category || '—')}</td>
            <td style="font-weight:700;">${grn ? e(grn.grnNumber) : '—'}</td>
            <td>${e(ii.lotNumber || '—')}</td>
            <td>${grn ? e(grn.supplierName) : '—'}</td>
            <td style="text-align:right; font-weight:700;">${fnum(ii.issuedQty)}</td>
            <td style="text-align:right;">${fnum(returned)}</td>
            <td style="text-align:right;">${fnum(damaged)}</td>
            <td style="text-align:right; font-weight:800;">${fnum(net)}</td>
            <td style="text-align:center; font-size:10px; font-weight:700;">${e(inspSummary)}${ins && ins.sampleSize ? ` (${e(ins.sampleSize)})` : ''}</td>
          </tr>`;
      })
      .join('');

    const adjSection =
      adjustments && adjustments.length
        ? `
      <div class="a4-avoid-break" style="margin-top:12px;">
        <div style="font-size:11px; font-weight:700; color:#0b3c4d; margin-bottom:4px; text-transform:uppercase;">Post-Issue Return / Damage Log</div>
        <table>
          <thead>
            <tr>
              <th style="width:90px;">Date</th>
              <th style="width:80px;">Type</th>
              <th>Item</th>
              <th style="width:100px;">Lot No.</th>
              <th style="text-align:right; width:75px;">Qty</th>
              <th>Reason / Comment</th>
              <th style="width:110px;">Recorded By</th>
            </tr>
          </thead>
          <tbody>
            ${adjustments
              .map(
                (a) => `
              <tr>
                <td>${e(window.Utils.formatDate(a.date))}</td>
                <td style="font-weight:700;">${e(a.type)}</td>
                <td>${e(a.itemName)}</td>
                <td>${e(a.lotNumber || '—')}</td>
                <td style="text-align:right; font-weight:700;">${fnum(a.qty)}</td>
                <td>${e(a.reason || '—')}</td>
                <td>${e(a.recordedBy || '—')}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>`
        : '';

    const html = `
      <div style="display:flex; align-items:center; gap:14px; border-bottom:2px solid #0b3c4d; padding-bottom:10px; margin-bottom:12px;">
        <img src="assets/logo.jpg" alt="Southern Coast Logo" class="a4-logo">
        <div style="flex:1;">
          <div style="font-size:18px; font-weight:800; color:#0b3c4d;">Southern Coast Exports (Pvt) Ltd</div>
          <div style="font-size:11.5px; color:#334155; margin-top:2px;">No.173/D/4/1, Gonawila road, Kimbulapitiya</div>
          <div style="font-size:14px; font-weight:700; color:#0e6f8c; margin-top:4px; text-transform:uppercase;">Shipment Packing Material Traceback Summary</div>
        </div>
        <div style="text-align:right; font-size:10px; color:#475569;">
          <div><strong>Printed:</strong> ${e(window.Utils.formatDate(window.Utils.todayISO()))} ${e(window.Utils.nowTime())}</div>
          <div><strong>By:</strong> ${e(window.Auth.getDisplayName() || '—')}</div>
        </div>
      </div>

      <table style="margin-bottom:12px;">
        <tbody>
          <tr>
            <th style="width:16%;">Shipment Name</th>
            <td style="width:34%; font-weight:800; font-size:12px;">${e(issue.shipmentName)}</td>
            <th style="width:18%;">Invoice Number</th>
            <td style="width:32%; font-weight:700;">${e(issue.invoiceNumber || '—')}</td>
          </tr>
          <tr>
            <th>Issued Date</th>
            <td>${e(window.Utils.formatDate(issue.issuedDate))}</td>
            <th>Requested By / Issued By</th>
            <td>${e(issue.requestedBy || '—')} / ${e(issue.issuedBy || '—')}</td>
          </tr>
        </tbody>
      </table>

      <table style="margin-bottom:10px;">
        <thead>
          <tr>
            <th style="text-align:center; width:28px;">#</th>
            <th>Item</th>
            <th>Category</th>
            <th>GRN No.</th>
            <th>Lot No.</th>
            <th>Supplier</th>
            <th style="text-align:right; width:65px;">Issued</th>
            <th style="text-align:right; width:68px;">Returned</th>
            <th style="text-align:right; width:68px;">Damaged</th>
            <th style="text-align:right; width:68px;">Net Used</th>
            <th style="text-align:center; width:105px;">Inspection</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="11" style="text-align:center; padding:12px;">No packing materials issued to this shipment.</td></tr>'}
        </tbody>
      </table>

      ${adjSection}

      <div class="a4-avoid-break" style="margin-top:36px; display:flex; justify-content:space-between; gap:60px;">
        <div style="flex:1;">
          <div style="font-size:10.5px; text-align:center;">${e(window.Auth.getDisplayName() || '')}</div>
          <div class="a4-sign-line" style="margin-top:26px;">Prepared By</div>
        </div>
        <div style="flex:1;">
          <div style="font-size:10.5px;">&nbsp;</div>
          <div class="a4-sign-line" style="margin-top:26px;">Verified By (QA)</div>
        </div>
      </div>
    `;

    openPrintModal(`Traceback Summary — ${issue.shipmentName}`, html, 'landscape');
  }

  document.addEventListener('DOMContentLoaded', bindToolbar);

  window.PrintEngine = {
    openPrintModal,
    closePrintModal,
    printPO,
    printGRN,
    printInspection,
    printIssueNote,
    printTracebackSummary
  };
})();
