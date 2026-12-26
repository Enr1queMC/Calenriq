import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, Clock, Coins, Trash2, X } from 'lucide-react';
import type { PaymentStatus, SentHistoryItem } from '../types';
import { formatCurrency, formatDisplayDate, toISODate } from '../utils/dateTime';

interface HistoryModalProps {
  history: SentHistoryItem[];
  onUpdatePayment: (
    id: string,
    status: PaymentStatus,
    paidAmount: number,
    paidApartments: string[],
    note: string
  ) => Promise<void>;
  onDeleteHistoryItem: (id: string) => Promise<void>;
  onClose: () => void;
}

export const HistoryModal: React.FC<HistoryModalProps> = ({
  history,
  onUpdatePayment,
  onDeleteHistoryItem,
  onClose,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [partialAmountStr, setPartialAmountStr] = useState('');
  const [partialApts, setPartialApts] = useState<string[]>([]);
  const [partialNote, setPartialNote] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const summary = useMemo(() => {
    let collected = 0;
    let pending = 0;
    for (const item of history) {
      const paid =
        item.paymentStatus === 'pagado'
          ? item.totalAmount
          : item.paymentStatus === 'parcial'
          ? Math.min(item.paidAmount, item.totalAmount)
          : 0;
      collected += paid;
      pending += Math.max(0, item.totalAmount - paid);
    }
    return { collected, pending };
  }, [history]);

  const openPartialEditor = (item: SentHistoryItem) => {
    setEditingId(item.id);
    setPartialApts(item.paidApartments || []);
    setPartialAmountStr(
      item.paidAmount > 0 ? String(item.paidAmount) : ''
    );
    setPartialNote(item.note || '');
  };

  const togglePartialApartment = (
    item: SentHistoryItem,
    aptName: string
  ) => {
    const next = partialApts.includes(aptName)
      ? partialApts.filter((a) => a !== aptName)
      : [...partialApts, aptName];
    setPartialApts(next);

    // Calcular monto automático según los edificios/apartamentos marcados
    if (item.apartmentBreakdown && item.apartmentBreakdown.length > 0) {
      const sum = item.apartmentBreakdown
        .filter((b) => next.includes(b.apartment))
        .reduce((s, b) => s + b.amount, 0);
      setPartialAmountStr(sum > 0 ? String(sum) : '');
    }
  };

  const handleSavePartial = async (item: SentHistoryItem) => {
    const num = Number(partialAmountStr);
    const safePaid = Number.isNaN(num) || num < 0 ? 0 : num;
    const status: PaymentStatus =
      safePaid <= 0 && partialApts.length === 0
        ? 'pendiente'
        : safePaid >= item.totalAmount && item.totalAmount > 0
        ? 'pagado'
        : 'parcial';

    await onUpdatePayment(
      item.id,
      status,
      status === 'pagado' ? item.totalAmount : safePaid,
      partialApts,
      partialNote.trim()
    );
    setEditingId(null);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>Historial de envíos</h2>
            <p className="modal-subtitle">
              Control de cobros por cliente y edificio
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

        <div className="history-summary-grid">
          <div className="history-stat-box pending">
            <span>Por cobrar</span>
            <strong>{formatCurrency(summary.pending)}</strong>
          </div>
          <div className="history-stat-box paid">
            <span>Cobrado</span>
            <strong>{formatCurrency(summary.collected)}</strong>
          </div>
        </div>

        <div className="history-list">
          {history.length === 0 ? (
            <div className="empty-day-box">
              <p>
                Todavía no has enviado ningún Excel. Cada vez que exportes un
                reporte aparecerá aquí para que lleves el control de pagos.
              </p>
            </div>
          ) : (
            history.map((item) => {
              const sentDateStr = formatDisplayDate(toISODate(new Date(item.sentAt)));
              const isPartialOpen = editingId === item.id;
              const remaining = Math.max(0, item.totalAmount - item.paidAmount);

              return (
                <div key={item.id} className="history-card">
                  <div className="history-card-top">
                    <div>
                      <strong className="history-recipient">
                        {item.recipientName}
                      </strong>
                      <div className="history-meta">
                        Enviado el {sentDateStr} · Del{' '}
                        {formatDisplayDate(item.startDate)} al{' '}
                        {formatDisplayDate(item.endDate)}
                      </div>
                    </div>
                    <span className={`status-badge ${item.paymentStatus}`}>
                      {item.paymentStatus === 'pagado' && (
                        <>
                          <CheckCircle2 size={15} /> Pagado
                        </>
                      )}
                      {item.paymentStatus === 'parcial' && (
                        <>
                          <Coins size={15} /> Parcial
                        </>
                      )}
                      {item.paymentStatus === 'pendiente' && (
                        <>
                          <Clock size={15} /> No pagado
                        </>
                      )}
                    </span>
                  </div>

                  {item.apartments.length > 0 && (
                    <div className="history-apts">
                      Edificios/Aptos: {item.apartments.join(', ')}
                    </div>
                  )}

                  <div className="history-money-row">
                    <span>
                      Total enviado:{' '}
                      <strong>{formatCurrency(item.totalAmount)}</strong>
                    </span>
                    {item.paymentStatus === 'parcial' && (
                      <span className="history-partial-info">
                        Pagado: <strong>{formatCurrency(item.paidAmount)}</strong>{' '}
                        · Falta: <strong>{formatCurrency(remaining)}</strong>
                      </span>
                    )}
                  </div>

                  {item.paidApartments &&
                    item.paidApartments.length > 0 &&
                    item.paymentStatus === 'parcial' && (
                      <div className="history-paid-apts">
                        Pagaron: {item.paidApartments.join(', ')}
                      </div>
                    )}

                  {item.note && <p className="entry-desc">{item.note}</p>}

                  {/* Botones rápidos de estado */}
                  <div className="payment-btn-row">
                    <button
                      type="button"
                      className={`pay-status-btn paid ${
                        item.paymentStatus === 'pagado' ? 'active' : ''
                      }`}
                      onClick={() =>
                        onUpdatePayment(
                          item.id,
                          'pagado',
                          item.totalAmount,
                          item.apartments,
                          item.note
                        )
                      }
                    >
                      Pagado
                    </button>
                    <button
                      type="button"
                      className={`pay-status-btn partial ${
                        item.paymentStatus === 'parcial' || isPartialOpen
                          ? 'active'
                          : ''
                      }`}
                      onClick={() =>
                        isPartialOpen
                          ? setEditingId(null)
                          : openPartialEditor(item)
                      }
                    >
                      Parcial / Edificio
                    </button>
                    <button
                      type="button"
                      className={`pay-status-btn pending ${
                        item.paymentStatus === 'pendiente' ? 'active' : ''
                      }`}
                      onClick={() =>
                        onUpdatePayment(item.id, 'pendiente', 0, [], item.note)
                      }
                    >
                      No pagado
                    </button>
                    <button
                      type="button"
                      className="history-del-icon"
                      aria-label="Eliminar del historial"
                      onClick={() => setConfirmDeleteId(item.id)}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>

                  {confirmDeleteId === item.id && (
                    <div className="delete-confirm-box">
                      <p>¿Eliminar este envío del historial?</p>
                      <div className="delete-confirm-actions">
                        <button
                          type="button"
                          className="btn-cancel-sm"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          No
                        </button>
                        <button
                          type="button"
                          className="btn-danger-sm"
                          onClick={() => {
                            onDeleteHistoryItem(item.id);
                            setConfirmDeleteId(null);
                          }}
                        >
                          Sí, eliminar
                        </button>
                      </div>
                    </div>
                  )}

                  {isPartialOpen && (
                    <div className="partial-editor-box">
                      {item.apartmentBreakdown &&
                        item.apartmentBreakdown.length > 0 && (
                          <>
                            <label className="field-label">
                              ¿Qué edificio/apartamento pagó?
                            </label>
                            <div className="apt-chips">
                              {item.apartmentBreakdown.map((b) => {
                                const active = partialApts.includes(b.apartment);
                                return (
                                  <button
                                    key={b.apartment}
                                    type="button"
                                    className={`apt-chip ${
                                      active ? 'selected' : ''
                                    }`}
                                    onClick={() =>
                                      togglePartialApartment(item, b.apartment)
                                    }
                                  >
                                    {active && <Check size={16} />}
                                    {b.apartment} ({formatCurrency(b.amount)})
                                  </button>
                                );
                              })}
                            </div>
                          </>
                        )}

                      <label className="field-label" style={{ marginTop: 6 }}>
                        Monto pagado ($)
                      </label>
                      <div className="currency-input-wrap">
                        <span className="currency-prefix">$</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          min="0"
                          className="large-input currency-input"
                          placeholder="0"
                          value={partialAmountStr}
                          onChange={(e) => setPartialAmountStr(e.target.value)}
                        />
                      </div>

                      <label className="field-label" style={{ marginTop: 6 }}>
                        Nota (opcional)
                      </label>
                      <input
                        type="text"
                        className="large-input"
                        placeholder="Ej. Pagó solo T5 por transferencia"
                        value={partialNote}
                        onChange={(e) => setPartialNote(e.target.value)}
                      />

                      <div className="delete-confirm-actions" style={{ marginTop: 8 }}>
                        <button
                          type="button"
                          className="btn-cancel-sm"
                          onClick={() => setEditingId(null)}
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          className="btn-save"
                          style={{ minHeight: 44, fontSize: 16 }}
                          onClick={() => handleSavePartial(item)}
                        >
                          Guardar pago
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
