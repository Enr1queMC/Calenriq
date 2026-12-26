import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarRange,
  Check,
  FileSpreadsheet,
  Pencil,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { ClientGroup, WorkEntry } from '../types';
import {
  formatCurrency,
  formatDisplayDate,
  MONTH_NAMES_TITLE,
} from '../utils/dateTime';
import type { ExportExcelOptions } from '../utils/excelExport';

interface ExportExcelModalProps {
  year: number;
  monthIndex: number;
  entries: WorkEntry[];
  apartments: string[];
  clients: ClientGroup[];
  exporting: boolean;
  onExport: (options?: ExportExcelOptions) => Promise<void>;
  onSaveClient: (name: string, apartments: string[]) => Promise<void>;
  onUpdateClient: (id: string, name: string, apartments: string[]) => Promise<void>;
  onDeleteClient: (id: string) => Promise<void>;
  onClose: () => void;
}

export const ExportExcelModal: React.FC<ExportExcelModalProps> = ({
  year,
  monthIndex,
  entries,
  apartments,
  clients,
  exporting,
  onExport,
  onSaveClient,
  onUpdateClient,
  onDeleteClient,
  onClose,
}) => {
  const monthTitle = MONTH_NAMES_TITLE[monthIndex];
  const mStr = String(monthIndex + 1).padStart(2, '0');
  const lastDayNum = new Date(year, monthIndex + 1, 0).getDate();
  const defaultStart = `${year}-${mStr}-01`;
  const defaultEnd = `${year}-${mStr}-${String(lastDayNum).padStart(2, '0')}`;

  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);

  const isRangeInvalid = !startDate || !endDate || endDate < startDate;
  const isCustomRange = startDate !== defaultStart || endDate !== defaultEnd;

  const rangeEntries = useMemo(() => {
    if (isRangeInvalid) return [];
    return entries.filter((e) => e.date >= startDate && e.date <= endDate);
  }, [entries, startDate, endDate, isRangeInvalid]);

  // Combinar apartamentos guardados con cualquier apartamento usado en los registros
  const allApartments = useMemo(() => {
    const set = new Set(apartments);
    for (const e of entries) {
      set.add(e.apartment);
    }
    return Array.from(set);
  }, [apartments, entries]);

  const [selectedApts, setSelectedApts] = useState<string[]>([]);
  const [newClientName, setNewClientName] = useState('');
  const [showSaveClient, setShowSaveClient] = useState(false);

  // Estado para editar un cliente existente
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [editClientName, setEditClientName] = useState('');
  const [editClientApts, setEditClientApts] = useState<string[]>([]);

  const fullStats = useMemo(() => {
    const total = rangeEntries.reduce((s, e) => s + e.amount, 0);
    return { count: rangeEntries.length, total };
  }, [rangeEntries]);

  const filteredStats = useMemo(() => {
    if (selectedApts.length === 0) return { count: 0, total: 0 };
    const set = new Set(selectedApts);
    let count = 0;
    let total = 0;
    for (const e of rangeEntries) {
      if (set.has(e.apartment)) {
        count += 1;
        total += e.amount;
      }
    }
    return { count, total };
  }, [rangeEntries, selectedApts]);

  const toggleApartment = (apt: string) => {
    setSelectedApts((prev) =>
      prev.includes(apt) ? prev.filter((a) => a !== apt) : [...prev, apt]
    );
  };

  const toggleEditClientApt = (apt: string) => {
    setEditClientApts((prev) =>
      prev.includes(apt) ? prev.filter((a) => a !== apt) : [...prev, apt]
    );
  };

  const startEditingClient = (client: ClientGroup) => {
    setEditingClientId(client.id);
    setEditClientName(client.name);
    setEditClientApts([...client.apartments]);
  };

  const handleSaveClientEdit = async () => {
    if (!editingClientId) return;
    const cleaned = editClientName.trim();
    if (!cleaned || editClientApts.length === 0) return;
    await onUpdateClient(editingClientId, cleaned, editClientApts);
    setEditingClientId(null);
  };

  const handleSaveClientGroup = async () => {
    const cleaned = newClientName.trim();
    if (!cleaned || selectedApts.length === 0) return;
    await onSaveClient(cleaned, selectedApts);
    setNewClientName('');
    setShowSaveClient(false);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>Exportar a Excel</h2>
            <p className="modal-subtitle">
              {isCustomRange
                ? `${formatDisplayDate(startDate)} al ${formatDisplayDate(endDate)}`
                : `${monthTitle} ${year}`}
            </p>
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

        {/* Rango de fechas */}
        <div className="date-range-box">
          <div className="date-range-header">
            <span className="section-heading">
              <CalendarRange size={18} /> Período a exportar
            </span>
            {isCustomRange && (
              <button
                type="button"
                className="btn-reset-range"
                onClick={() => {
                  setStartDate(defaultStart);
                  setEndDate(defaultEnd);
                }}
              >
                Todo el mes
              </button>
            )}
          </div>

          <div className="date-range-inputs">
            <div className="date-range-field">
              <label htmlFor="export-start">Desde ({formatDisplayDate(startDate)})</label>
              <input
                id="export-start"
                type="date"
                className="large-input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="date-range-field">
              <label htmlFor="export-end">Hasta ({formatDisplayDate(endDate)})</label>
              <input
                id="export-end"
                type="date"
                className="large-input"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          {isRangeInvalid && (
            <div className="error-banner" role="alert">
              <AlertCircle size={18} />
              <span>La fecha "Hasta" no puede ser anterior a "Desde".</span>
            </div>
          )}
        </div>

        {/* Opción 1: Todo el período */}
        <button
          type="button"
          className="btn-excel-full"
          disabled={exporting || isRangeInvalid}
          onClick={() => onExport({ startDate, endDate })}
        >
          <FileSpreadsheet size={22} />
          <div className="btn-excel-text">
            <span>{isCustomRange ? 'Exportar todo este período' : 'Exportar todo el mes'}</span>
            <small>
              {fullStats.count} {fullStats.count === 1 ? 'trabajo' : 'trabajos'} ·{' '}
              {formatCurrency(fullStats.total)}
            </small>
          </div>
        </button>

        {/* Opción 2: Clientes guardados */}
        {clients.length > 0 && (
          <div className="export-section">
            <h3 className="section-heading">
              <Users size={18} /> Por cliente guardado
            </h3>
            <div className="client-list">
              {clients.map((client) => {
                const set = new Set(client.apartments);
                const matching = rangeEntries.filter((e) => set.has(e.apartment));
                const total = matching.reduce((s, e) => s + e.amount, 0);
                const isEditing = editingClientId === client.id;

                return (
                  <div key={client.id} className="client-item-wrap">
                    <div className="client-card">
                      <button
                        type="button"
                        className="client-export-btn"
                        disabled={exporting || isRangeInvalid}
                        onClick={() =>
                          onExport({
                            apartments: client.apartments,
                            clientName: client.name,
                            startDate,
                            endDate,
                          })
                        }
                      >
                        <div className="client-info">
                          <strong>{client.name}</strong>
                          <span>{client.apartments.join(', ')}</span>
                          <small>
                            {matching.length}{' '}
                            {matching.length === 1 ? 'trabajo' : 'trabajos'} ·{' '}
                            {formatCurrency(total)}
                          </small>
                        </div>
                        <span className="client-go-badge">Enviar</span>
                      </button>

                      <button
                        type="button"
                        className="client-edit-btn"
                        aria-label={`Editar edificios de ${client.name}`}
                        onClick={() =>
                          isEditing
                            ? setEditingClientId(null)
                            : startEditingClient(client)
                        }
                      >
                        <Pencil size={18} />
                      </button>

                      <button
                        type="button"
                        className="client-del-btn"
                        aria-label={`Eliminar cliente ${client.name}`}
                        onClick={() => onDeleteClient(client.id)}
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>

                    {isEditing && (
                      <div className="client-edit-panel">
                        <label className="field-label">Nombre del cliente</label>
                        <input
                          type="text"
                          className="large-input"
                          value={editClientName}
                          onChange={(e) => setEditClientName(e.target.value)}
                        />
                        <label className="field-label" style={{ marginTop: 6 }}>
                          Edificios / apartamentos que le corresponden:
                        </label>
                        <div className="apt-chips">
                          {allApartments.map((apt) => {
                            const active = editClientApts.includes(apt);
                            return (
                              <button
                                key={apt}
                                type="button"
                                className={`apt-chip ${active ? 'selected' : ''}`}
                                onClick={() => toggleEditClientApt(apt)}
                              >
                                {active && <Check size={16} />}
                                {apt}
                              </button>
                            );
                          })}
                        </div>
                        <div className="delete-confirm-actions" style={{ marginTop: 8 }}>
                          <button
                            type="button"
                            className="btn-cancel-sm"
                            onClick={() => setEditingClientId(null)}
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            className="btn-save"
                            style={{ minHeight: 42, fontSize: 15 }}
                            disabled={
                              !editClientName.trim() || editClientApts.length === 0
                            }
                            onClick={handleSaveClientEdit}
                          >
                            Guardar cambios
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Opción 3: Elegir apartamentos manualmente */}
        <div className="export-section">
          <h3 className="section-heading">Elegir apartamentos para enviar</h3>
          <div className="apt-chips">
            {allApartments.map((apt) => {
              const active = selectedApts.includes(apt);
              return (
                <button
                  key={apt}
                  type="button"
                  className={`apt-chip ${active ? 'selected' : ''}`}
                  onClick={() => toggleApartment(apt)}
                >
                  {active && <Check size={16} />}
                  {apt}
                </button>
              );
            })}
          </div>

          {selectedApts.length > 0 && (
            <div className="selected-export-box">
              <div className="selected-stats-row">
                <span>
                  {filteredStats.count}{' '}
                  {filteredStats.count === 1 ? 'trabajo' : 'trabajos'}
                </span>
                <strong>Total: {formatCurrency(filteredStats.total)}</strong>
              </div>

              <button
                type="button"
                className="btn-excel-selected"
                disabled={exporting || isRangeInvalid}
                onClick={() =>
                  onExport({
                    apartments: selectedApts,
                    startDate,
                    endDate,
                  })
                }
              >
                <FileSpreadsheet size={20} />
                <span>
                  {exporting
                    ? 'Generando...'
                    : `Exportar seleccionados (${selectedApts.length})`}
                </span>
              </button>

              {!showSaveClient ? (
                <button
                  type="button"
                  className="btn-save-client-link"
                  onClick={() => setShowSaveClient(true)}
                >
                  <UserPlus size={18} /> Guardar esta selección como cliente
                </button>
              ) : (
                <div className="new-apt-row">
                  <input
                    type="text"
                    className="large-input"
                    placeholder="Nombre (ej. Santiago)"
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={handleSaveClientGroup}
                  >
                    Guardar
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
