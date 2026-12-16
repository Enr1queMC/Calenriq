import React, { useState } from 'react';
import { Plus, X, AlertCircle } from 'lucide-react';
import type { WorkEntry } from '../types';
import {
  formatDisplayDate,
  formatHoursLabel,
  getTodayISO,
  timeToMinutes,
} from '../utils/dateTime';
import { TimePicker12h } from './TimePicker12h';

interface WorkFormModalProps {
  initialDate: string;
  editingEntry: WorkEntry | null;
  apartments: string[];
  onAddApartment: (name: string) => void;
  onSave: (entryData: Omit<WorkEntry, 'id' | 'createdAt' | 'updatedAt'>, editingId?: string) => void;
  onClose: () => void;
}

export const WorkFormModal: React.FC<WorkFormModalProps> = ({
  initialDate,
  editingEntry,
  apartments,
  onAddApartment,
  onSave,
  onClose,
}) => {
  const [date, setDate] = useState(editingEntry?.date || initialDate || getTodayISO());
  const [apartment, setApartment] = useState(
    editingEntry?.apartment || apartments[0] || 'T2 402'
  );
  const [startTime, setStartTime] = useState(editingEntry?.startTime || '09:00');
  const [endTime, setEndTime] = useState(editingEntry?.endTime || '13:00');
  const [description, setDescription] = useState(editingEntry?.description || '');
  const [amountStr, setAmountStr] = useState(
    editingEntry ? String(editingEntry.amount) : '45'
  );

  const [showNewApt, setShowNewApt] = useState(false);
  const [newAptName, setNewAptName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime);
  const isTimeInvalid = endMin < startMin;
  const isTimeSame = endMin === startMin;

  const handleCreateApartment = () => {
    const cleaned = newAptName.trim();
    if (!cleaned) return;
    onAddApartment(cleaned);
    setApartment(cleaned);
    setNewAptName('');
    setShowNewApt(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!date) {
      setErrorMsg('Por favor selecciona una fecha.');
      return;
    }

    if (!apartment.trim()) {
      setErrorMsg('Por favor selecciona un apartamento.');
      return;
    }

    if (isTimeInvalid) {
      setErrorMsg('La hora de fin no puede ser anterior a la hora de inicio.');
      return;
    }

    if (isTimeSame) {
      setErrorMsg('La hora de fin debe ser posterior a la hora de inicio.');
      return;
    }

    if (amountStr.trim() === '') {
      setErrorMsg('El monto está vacío. Escribe cuánto cobraste (por ejemplo, 45).');
      return;
    }

    const parsedAmount = Number(amountStr);
    if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
      setErrorMsg('El monto debe ser un número válido.');
      return;
    }

    onSave(
      {
        date,
        apartment: apartment.trim(),
        startTime,
        endTime,
        description: description.trim(),
        amount: parsedAmount,
      },
      editingEntry?.id
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{editingEntry ? 'Editar trabajo' : 'Anotar trabajo'}</h2>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={26} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="work-form">
          {/* Fecha */}
          <div className="form-section">
            <label className="field-label" htmlFor="work-date">
              Fecha ({formatDisplayDate(date)})
            </label>
            <input
              id="work-date"
              type="date"
              className="large-input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          {/* Apartamento */}
          <div className="form-section">
            <label className="field-label">Apartamento</label>
            <div className="apt-chips">
              {apartments.map((apt) => (
                <button
                  key={apt}
                  type="button"
                  className={`apt-chip ${apartment === apt ? 'selected' : ''}`}
                  onClick={() => setApartment(apt)}
                >
                  {apt}
                </button>
              ))}
              <button
                type="button"
                className="apt-chip add-apt-btn"
                onClick={() => setShowNewApt((v) => !v)}
              >
                <Plus size={18} /> Nuevo
              </button>
            </div>

            {showNewApt && (
              <div className="new-apt-row">
                <input
                  type="text"
                  className="large-input"
                  placeholder="Ej. T3 205"
                  value={newAptName}
                  onChange={(e) => setNewAptName(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleCreateApartment}
                >
                  Agregar
                </button>
              </div>
            )}
          </div>

          {/* Horas */}
          <div className="form-section times-box">
            <TimePicker12h
              label="Hora de inicio"
              value={startTime}
              onChange={(val) => {
                setStartTime(val);
                setErrorMsg(null);
              }}
            />
            <TimePicker12h
              label="Hora de fin"
              value={endTime}
              onChange={(val) => {
                setEndTime(val);
                setErrorMsg(null);
              }}
            />

            <div className={`hours-badge ${isTimeInvalid || isTimeSame ? 'invalid' : ''}`}>
              {isTimeInvalid
                ? 'La hora de fin es anterior a la de inicio'
                : isTimeSame
                ? 'La hora de fin debe ser mayor a la de inicio'
                : `Tiempo trabajado: ${formatHoursLabel(startTime, endTime)}`}
            </div>
          </div>

          {/* Monto */}
          <div className="form-section">
            <label className="field-label" htmlFor="work-amount">
              Monto ($)
            </label>
            <div className="currency-input-wrap">
              <span className="currency-prefix">$</span>
              <input
                id="work-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                className={`large-input currency-input ${
                  amountStr.trim() === '' ? 'input-warning' : ''
                }`}
                value={amountStr}
                onChange={(e) => {
                  setAmountStr(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="45"
              />
            </div>
            {amountStr.trim() === '' && (
              <p className="warning-hint">
                <AlertCircle size={18} /> El monto está vacío. Ingresa un monto antes de guardar.
              </p>
            )}
          </div>

          {/* Descripción */}
          <div className="form-section">
            <label className="field-label" htmlFor="work-desc">
              Descripción (opcional)
            </label>
            <textarea
              id="work-desc"
              rows={2}
              className="large-input"
              placeholder="Ej. Limpieza general, cambio de sábanas..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {errorMsg && (
            <div className="error-banner" role="alert">
              <AlertCircle size={20} />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="form-actions">
            <button type="button" className="btn-cancel" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn-save">
              Guardar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
