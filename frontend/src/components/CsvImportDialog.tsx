'use client';
import { useState } from 'react';
import { usePreferences } from '@/context/PreferencesContext';
import { api, ApiError } from '@/lib/api';
import type { ImportResult } from '@/lib/types';
import { Modal } from './Modal';
import { useToast } from './Toast';

export function CsvImportDialog({ open, onClose, endpoint, template, templateName, onDone }: {
  open: boolean; onClose: () => void; endpoint: string; template: string; templateName: string; onDone: () => void;
}) {
  const { t } = usePreferences();
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => { setFile(null); setResult(null); setBusy(false); };
  const close = () => { reset(); onClose(); };

  const send = async (dryRun: boolean) => {
    if (!file) return;
    setBusy(true);
    const form = new FormData();
    form.append('file', file);
    try {
      const res = await api.post<ImportResult>(`${endpoint}?dryRun=${dryRun}`, form);
      if (dryRun) setResult(res);
      else { toast.success(`${t('saved')} (${res.created})`); onDone(); close(); }
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Import failed');
    } finally {
      setBusy(false);
    }
  };

  const downloadTemplate = () => {
    // BOM (\uFEFF) makes Excel open the Arabic text correctly
    const url = URL.createObjectURL(new Blob(['\uFEFF' + template], { type: 'text/csv;charset=utf-8' }));
    Object.assign(document.createElement('a'), { href: url, download: templateName }).click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal open={open} title={t('bulkImport')} onClose={close} wide footer={<>
      <button className="btn btn-ghost" onClick={close}>{t('cancel')}</button>
      {!result
        ? <button className="btn btn-primary" disabled={!file || busy} onClick={() => send(true)}>{busy ? '…' : t('next')}</button>
        : <button className="btn btn-primary" disabled={!result.valid || busy} onClick={() => send(false)}>{busy ? '…' : `${t('importNow')} (${result.valid})`}</button>}
    </>}>
      {!result ? (
        <div className="stack">
          <p className="muted">{t('importHint')}</p>
          <input type="file" accept=".csv,text/csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <button className="btn btn-ghost btn-sm" type="button" onClick={downloadTemplate}>{t('downloadTemplate')}</button>
        </div>
      ) : (
        <div className="stack">
          <div className="grid-3">
            <div className="stat-card tone-success"><span className="stat-label">{t('validRows')}</span><span className="stat-value">{result.valid}</span></div>
            <div className="stat-card tone-danger"><span className="stat-label">{t('invalidRows')}</span><span className="stat-value">{result.invalid.length}</span></div>
            <div className="stat-card tone-warning"><span className="stat-label">{t('duplicates')}</span><span className="stat-value">{result.duplicateRows?.length ?? 0}</span></div>
          </div>
          {result.invalid.length > 0 && (
            <div className="error-list">
              {result.invalid.map((r) => <div key={r.row}><strong>{t('row')} {r.row}:</strong> {r.errors.join(' · ')}</div>)}
            </div>
          )}
          {result.preview?.length ? (
            <pre className="preview">{JSON.stringify(result.preview.slice(0, 5), null, 2)}</pre>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
