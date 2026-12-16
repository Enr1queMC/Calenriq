import React, { useRef, useState } from 'react';
import { Download, Upload, X, CheckCircle2, AlertCircle } from 'lucide-react';

interface BackupModalProps {
  entryCount: number;
  onExportBackup: () => Promise<void>;
  onRestoreBackup: (jsonText: string) => Promise<void>;
  onClose: () => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({
  entryCount,
  onExportBackup,
  onRestoreBackup,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSaveBackup = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await onExportBackup();
      setMessage({
        type: 'ok',
        text: 'Copia de seguridad lista. Guárdala en WhatsApp, Google Drive o en tu teléfono.',
      });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo crear la copia de seguridad.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMessage(null);
    try {
      const text = await file.text();
      await onRestoreBackup(text);
      setMessage({
        type: 'ok',
        text: '¡Copia restaurada correctamente! Todos tus registros están de vuelta.',
      });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo leer el archivo seleccionado.',
      });
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Copia de seguridad</h2>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={26} />
          </button>
        </div>

        <p className="backup-info">
          Actualmente tienes <strong>{entryCount}</strong>{' '}
          {entryCount === 1 ? 'registro guardado' : 'registros guardados'} en este teléfono.
        </p>

        <div className="backup-actions">
          <button
            type="button"
            className="btn-primary-large"
            disabled={busy}
            onClick={handleSaveBackup}
          >
            <Download size={22} /> Guardar copia de seguridad
          </button>

          <button
            type="button"
            className="btn-secondary-large"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={22} /> Restaurar desde un archivo
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleFileSelected}
          />
        </div>

        {message && (
          <div
            className={message.type === 'ok' ? 'success-banner' : 'error-banner'}
            role="status"
          >
            {message.type === 'ok' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
            <span>{message.text}</span>
          </div>
        )}
      </div>
    </div>
  );
};
