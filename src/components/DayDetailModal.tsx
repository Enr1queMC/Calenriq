import React, { useState } from 'react';
import { Pencil, Plus, Trash2, X, Clock, DollarSign } from 'lucide-react';
import type { WorkEntry } from '../types';
import {
  formatCurrency,
  formatDisplayDate,
  formatHoursLabel,
  formatLongSpanishDate,
  formatTime12h,
} from '../utils/dateTime';

interface DayDetailModalProps {
  isoDate: string;
  entries: WorkEntry[];
  onAddNew: () => void;
  onEdit: (entry: WorkEntry) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export const DayDetailModal: React.FC<DayDetailModalProps> = ({
  isoDate,
  entries,
  onAddNew,
  onEdit,
  onDelete,
  onClose,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const dayTotal = entries.reduce((sum, e) => sum + e.amount, 0);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{formatDisplayDate(isoDate)}</h2>
            <p className="modal-subtitle">{formatLongSpanishDate(isoDate)}</p>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={26} />
          </button>
        </div>

        <div className="day-entries-list">
          {entries.length === 0 ? (
            <div className="empty-day-box">
              <p>No hay trabajos anotados en este día.</p>
            </div>
          ) : (
            entries.map((entry) => (
              <div key={entry.id} className="entry-card">
                <div className="entry-card-top">
                  <span className="entry-apt-pill">{entry.apartment}</span>
                  <span className="entry-amount">
                    <DollarSign size={18} />
                    {formatCurrency(entry.amount).replace('$', '')}
                  </span>
                </div>

                <div className="entry-time-row">
                  <Clock size={18} />
                  <span>
                    {formatTime12h(entry.startTime)} – {formatTime12h(entry.endTime)}
                  </span>
                  <span className="entry-hours-tag">
                    ({formatHoursLabel(entry.startTime, entry.endTime)})
                  </span>
                </div>

                {entry.description && (
                  <p className="entry-desc">{entry.description}</p>
                )}

                {confirmDeleteId === entry.id ? (
                  <div className="delete-confirm-box">
                    <p>¿Seguro que quieres eliminar este registro?</p>
                    <div className="delete-confirm-actions">
                      <button
                        type="button"
                        className="btn-cancel-sm"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        No, volver
                      </button>
                      <button
                        type="button"
                        className="btn-danger-sm"
                        onClick={() => {
                          onDelete(entry.id);
                          setConfirmDeleteId(null);
                        }}
                      >
                        Sí, eliminar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="entry-card-actions">
                    <button
                      type="button"
                      className="btn-edit-entry"
                      onClick={() => onEdit(entry)}
                    >
                      <Pencil size={18} /> Editar
                    </button>
                    <button
                      type="button"
                      className="btn-delete-entry"
                      onClick={() => setConfirmDeleteId(entry.id)}
                    >
                      <Trash2 size={18} /> Eliminar
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {entries.length > 0 && (
          <div className="day-total-bar">
            <span>Total del día:</span>
            <strong>{formatCurrency(dayTotal)}</strong>
          </div>
        )}

        <button type="button" className="btn-primary-large" onClick={onAddNew}>
          <Plus size={22} /> Agregar trabajo en este día
        </button>
      </div>
    </div>
  );
};
