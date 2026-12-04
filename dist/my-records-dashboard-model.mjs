// Aggregates live regulatory deadlines (.ics) and builds a unified, strictly English,
// zero-PII NERC Forum / SERC Hearing Evidence Pack from local PowerLens records.
import {
  caseLabel, complaintDeadlineEvents, escalationTimeline, loadCases, localDate, recordText as complaintRecordText,
} from './complaint-record-model.mjs';
import {evaluateMapReimbursement, evaluateMeterPath, loadMeterTracker} from './get-a-meter-model.mjs';
import {complianceTriggers, loadDiary, recordText as diaryRecordText, review as reviewDiary} from './supply-diary-model.mjs';
import {kwh, loadReceiptLog, naira, price, summarizeReceiptLog} from './receipt-check-model.mjs';
import {capMonth, consumedMonth, energy, loadHomeFeeder} from './feeder-finder-model.mjs';

export function collectActiveDeadlines(storage, today = localDate(), {origin = ''} = {}) {
  const alerts = [];
  const calendarEvents = [];
  if (!storage) return {alerts, calendarEvents};

  // 1. Complaint cases: 15-working-day CCU and 30-day Forum escalation windows.
  try {
    const cases = loadCases(storage);
    for (const item of cases) {
      const tl = escalationTimeline(item.record, today);
      if (tl.status === 'ready' || tl.status === 'extended' || tl.status === 'waiting') {
        alerts.push({
          id: 'complaint-' + item.id,
          severity: tl.status === 'waiting' ? 'info' : 'urgent',
          tool: 'Complaint Record',
          title: caseLabel(item.record, 'Saved complaint') + (tl.status === 'ready' ? ' — ready to escalate' : tl.status === 'extended' ? ' — 15-day window passed' : ' — active countdown'),
          detail: tl.summary,
          href: '/complaint-record.html',
        });
        calendarEvents.push(...complaintDeadlineEvents(item.record, today, {origin}));
      }
    }
  } catch {}

  // 2. MAP Meter 10-working-day installation countdown.
  try {
    const meter = loadMeterTracker(storage);
    if (meter && meter.paymentDate && meter.channel !== 'maf') {
      const res = evaluateMeterPath(meter, today);
      if (res?.timeline) {
        const overdue = res.timeline.workingElapsed > 10;
        alerts.push({
          id: 'map-meter-' + res.timeline.paymentDate,
          severity: overdue ? 'urgent' : 'info',
          tool: 'Get a Meter (MAP)',
          title: overdue ? 'MAP 10-working-day installation deadline passed' : 'MAP 10-working-day installation countdown',
          detail: 'Paid ' + res.timeline.paymentDate + ' · Due by ' + res.timeline.dueDate + ' (' + res.timeline.workingElapsed + ' working days elapsed).',
          href: '/get-a-meter.html',
        });
        calendarEvents.push({
          uid: 'map-10-day-' + res.timeline.paymentDate,
          date: res.timeline.dueDate,
          summary: 'MAP Meter 10-Working-Day Deadline' + (res.supplierInfo ? ' (' + res.supplierInfo.label + ')' : ''),
          description: 'Paid for MAP meter on ' + res.timeline.paymentDate + '. Under NERC MAP Regulations, installation is due within 10 working days.',
          url: (origin || '') + '/get-a-meter.html',
        });
      }
    }
  } catch {}

  // 3. Supply Diary: Band A 7-day downgrade or NERC/2023/003 monthly 90% alerts.
  try {
    const diary = loadDiary(storage);
    if (diary?.entries?.length) {
      const rev = reviewDiary(diary);
      const triggers = complianceTriggers(rev);
      if (triggers.bandADowngrade?.triggered) {
        alerts.push({
          id: 'diary-band-a',
          severity: 'urgent',
          tool: 'Supply Diary',
          title: triggers.bandADowngrade.headline,
          detail: triggers.bandADowngrade.detail,
          href: '/supply-diary.html',
        });
      }
      const missedMonth = triggers.monthlyCompliance.find(m => m.status === 'below-90');
      if (missedMonth) {
        alerts.push({
          id: 'diary-month-' + missedMonth.month,
          severity: 'urgent',
          tool: 'Supply Diary',
          title: 'Monthly supply below 90% NERC/2023/003 threshold (' + missedMonth.month + ')',
          detail: 'Logged average ' + missedMonth.average.toFixed(1) + ' h/day (' + missedMonth.pctOfMinimum.toFixed(1) + '% of Band ' + rev.band + ' minimum across ' + missedMonth.counted + ' full days).',
          href: '/supply-diary.html',
        });
      }
    }
  } catch {}

  // 4. Prepaid Receipt Log: rate jump or new recovery alerts.
  try {
    const receipts = loadReceiptLog(storage);
    if (receipts.length) {
      const sum = summarizeReceiptLog(receipts);
      if (sum.alerts.length) {
        alerts.push({
          id: 'receipt-drift',
          severity: 'warn',
          tool: 'Prepaid Receipt Log',
          title: sum.alerts.length + ' prepaid rate or deduction change' + (sum.alerts.length === 1 ? '' : 's') + ' flagged',
          detail: sum.alerts[0].message,
          href: '/receipt-check.html',
        });
      }
    }
  } catch {}

  return {alerts, calendarEvents};
}

export function buildHearingEvidencePack(storage, today = localDate()) {
  if (!storage) return {text: '', sectionsCount: 0};
  const sections = [];

  try {
    const pin = loadHomeFeeder(storage);
    if (pin?.feeder) {
      const lines = [
        '1. PINNED FEEDER & NERC MONTHLY ENERGY CAP',
        'Feeder: ' + pin.feeder,
        'Distributor: ' + (pin.supplierLabel || pin.supplier || 'Unspecified'),
        'Business unit: ' + (pin.unit || 'Unspecified') + ' · State: ' + (pin.stateLabel || pin.state || 'Unspecified'),
      ];
      if (Array.isArray(pin.caps) && pin.caps.length) {
        lines.push('NERC ' + capMonth + ' cap (energy consumed ' + consumedMonth + '): ' + pin.caps.map(energy).join(' / ') + (pin.page ? ' (PDF p.' + pin.page + ')' : ''));
      }
      sections.push(lines.join('\n'));
    }
  } catch {}

  try {
    const cases = loadCases(storage);
    if (cases.length) {
      const lines = ['2. COMPLAINT CASE RECORD & CONTACT LOG (' + cases.length + (cases.length === 1 ? ' CASE)' : ' CASES)')];
      cases.forEach((item, idx) => {
        const tl = escalationTimeline(item.record, today);
        lines.push('', '--- Case ' + (idx + 1) + ': ' + caseLabel(item.record, 'Electricity complaint') + ' ---');
        lines.push('Escalation status: ' + tl.summary);
        lines.push(complaintRecordText(item.record));
      });
      sections.push(lines.join('\n'));
    }
  } catch {}

  try {
    const diary = loadDiary(storage);
    if (diary?.entries?.length) {
      const rev = reviewDiary(diary);
      const triggers = complianceTriggers(rev);
      const lines = ['3. SELF-LOGGED SUPPLY-HOURS DIARY'];
      if (triggers.bandADowngrade) lines.push('Band A 7-day check: ' + triggers.bandADowngrade.headline + ' — ' + triggers.bandADowngrade.detail);
      for (const m of triggers.monthlyCompliance) {
        lines.push('Monthly NERC/2023/003 check (' + m.month + '): ' + m.average.toFixed(1) + ' h/day (' + m.pctOfMinimum.toFixed(1) + '% of minimum across ' + m.counted + ' full days)');
      }
      lines.push('', diaryRecordText(diary));
      sections.push(lines.join('\n'));
    }
  } catch {}

  try {
    const meter = loadMeterTracker(storage);
    if (meter && (meter.paymentDate || meter.reimburse?.paidAmount)) {
      const lines = ['4. METER INSTALLATION & MAP REIMBURSEMENT TRACKER'];
      if (meter.paymentDate) {
        const res = evaluateMeterPath(meter, today);
        lines.push('Channel: ' + (meter.channel || 'map').toUpperCase() + ' · Payment date: ' + meter.paymentDate);
        if (res?.verdict) lines.push('Status: ' + res.verdict);
        if (res?.timeline) lines.push('10-working-day due date: ' + res.timeline.dueDate + ' (' + res.timeline.workingElapsed + ' working days elapsed)');
      }
      if (meter.reimburse?.paidAmount) {
        const reimb = evaluateMapReimbursement({...meter.reimburse, supplier: meter.supplier});
        if (reimb) {
          lines.push('MAP energy-credit recovery: ' + naira(reimb.recoveredNaira) + ' of ' + naira(reimb.paidAmount) + ' (' + reimb.percentRecovered + '%) · Remaining balance: ' + naira(reimb.remainingNaira));
          if (reimb.followUpQuestion) lines.push('Follow-up request: ' + reimb.followUpQuestion);
        }
      }
      sections.push(lines.join('\n'));
    }
  } catch {}

  try {
    const receipts = loadReceiptLog(storage);
    if (receipts.length) {
      const sum = summarizeReceiptLog(receipts);
      const lines = [
        '5. PREPAID RECEIPT LOG (' + sum.count + (sum.count === 1 ? ' PURCHASE)' : ' PURCHASES)'),
        'Total paid: ' + naira(sum.totalPaid) + ' · Total credited: ' + kwh(sum.totalUnits)
        + (sum.avgEffectiveRate !== null ? ' · Avg effective cost: ' + price(sum.avgEffectiveRate) : ''),
      ];
      if (sum.totalRecovery > 0) lines.push('Total debt/recovery deductions recorded: ' + naira(sum.totalRecovery));
      for (const a of sum.alerts) lines.push('Alert: ' + a.message);
      lines.push('');
      for (const r of [...receipts].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')))) {
        lines.push(
          r.date + ' | ' + (r.supplierName || r.place || 'Supplier') + (r.band ? ' Band ' + r.band : '')
          + ' | Paid ' + naira(r.paid) + ' | Units ' + kwh(r.units)
          + (r.effectiveRate !== null ? ' | Eff. ' + price(r.effectiveRate) : '')
          + (r.recovery ? ' | Recovery ' + naira(r.recovery) : '')
        );
      }
      sections.push(lines.join('\n'));
    }
  } catch {}

  if (!sections.length) return {text: '', sectionsCount: 0};

  const header = [
    'POWERLENS NIGERIA — COMBINED ELECTRICITY HEARING EVIDENCE PACK',
    'Compiled locally on device: ' + today,
    'PRIVACY REMINDER: This pack contains no meter numbers, tokens, names, addresses or phone numbers.',
    'Fill in your personal account details offline before filing with your DisCo CCU, NERC Forum Office or State Electricity Regulatory Commission.',
    '====================================================================',
    '',
  ].join('\n');

  return {
    text: header + sections.join('\n\n--------------------------------------------------------------------\n\n') + '\n',
    sectionsCount: sections.length,
  };
}
