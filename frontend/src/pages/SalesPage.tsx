// src/pages/SalesPage.tsx — Core bookkeeping records table + create/edit modal
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { salesApi, providersApi } from '@/api/client'
import { useAuthStore } from '@/store/authStore'

const STATUS_OPTIONS = [
  { value: 'SALE_MADE',               label: 'Sale Made' },
  { value: 'INSTALLED_PENDING',       label: 'Installed — Pending' },
  { value: 'INSTALLED_PAID',          label: 'Installed — Paid' },
  { value: 'CANCELLED_BEFORE_INSTALL',label: 'Cancelled Before Install' },
  { value: 'CHARGEBACK',              label: 'Chargeback' },
]

const PAYMENT_OPTIONS = [
  { value: 'PENDING',    label: 'Pending' },
  { value: 'RECEIVED',   label: 'Received' },
  { value: 'CHARGEBACK', label: 'Chargeback' },
]

const STATUS_BADGE: Record<string, string> = {
  SALE_MADE: 'badge-info',
  INSTALLED_PENDING: 'badge-warning',
  INSTALLED_PAID: 'badge-success',
  CANCELLED_BEFORE_INSTALL: 'badge-neutral',
  CHARGEBACK: 'badge-danger',
}

const PAYMENT_BADGE: Record<string, string> = {
  PENDING: 'badge-warning',
  RECEIVED: 'badge-success',
  CHARGEBACK: 'badge-danger',
}

const fmt = (n: number) => `$${Number(n).toFixed(2)}`

const EMPTY_FORM = {
  status: 'SALE_MADE',
  paymentStatus: 'PENDING',
  commission: '',
  date: new Date().toISOString().split('T')[0],
  agentName: '',
  customerName: '',
  providerId: '',
  rgus: '',
  orderNumber: '',
  accountNumber: '',
  referenceNumber: '',
  portalInfo: '',
}

export default function SalesPage() {
  const qc       = useQueryClient()
  const { user, hasRole } = useAuthStore()
  const isAdmin  = hasRole('admin')

  const [page,    setPage]    = useState(1)
  const [search,  setSearch]  = useState('')
  const [filters, setFilters] = useState({ status: '', paymentStatus: '' })
  const [modal,   setModal]   = useState<null | 'create' | 'edit' | 'history'>(null)
  const [selected, setSelected] = useState<any>(null)
  const [form,    setForm]    = useState<any>(EMPTY_FORM)
  const [formErr, setFormErr] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['sales', page, search, filters],
    queryFn: () =>
      salesApi.list({ page, limit: 20, search: search || undefined, ...filters })
        .then((r) => r.data),
  })

  const { data: providers } = useQuery({
    queryKey: ['providers'],
    queryFn:  () => providersApi.list().then((r) => r.data),
  })

  const createMut = useMutation({
    mutationFn: (data: any) => salesApi.create(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['sales'] }); closeModal() },
    onError:   (e: any) => setFormErr(e?.response?.data?.error ?? 'Failed to create'),
  })

  const updateMut = useMutation({
    mutationFn: ({ id, data }: any) => salesApi.update(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['sales'] }); closeModal() },
    onError:   (e: any) => setFormErr(e?.response?.data?.error ?? 'Failed to update'),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => salesApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sales'] }),
  })

  const { data: history } = useQuery({
    queryKey: ['sale-history', selected?.id],
    queryFn:  () => salesApi.getHistory(selected?.id).then((r) => r.data),
    enabled:  modal === 'history' && !!selected?.id,
  })

  const openCreate = () => {
    setForm({ ...EMPTY_FORM, agentName: user?.name ?? '' })
    setFormErr('')
    setModal('create')
  }

  const openEdit = (sale: any) => {
    setSelected(sale)
    setForm({
      status: sale.status,
      paymentStatus: sale.paymentStatus,
      commission: sale.commission,
      date: sale.date?.split('T')[0] ?? '',
      agentName: sale.agentName,
      customerName: sale.customerName,
      providerId: sale.providerId,
      rgus: sale.rgus,
      orderNumber: sale.orderNumber,
      accountNumber: sale.accountNumber,
      referenceNumber: sale.referenceNumber ?? '',
      portalInfo: sale.portalInfo ?? '',
    })
    setFormErr('')
    setModal('edit')
  }

  const openHistory = (sale: any) => { setSelected(sale); setModal('history') }
  const closeModal  = () => { setModal(null); setSelected(null); setFormErr('') }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const payload = { ...form, commission: Number(form.commission), rgus: Number(form.rgus) }
    if (modal === 'create') createMut.mutate(payload)
    else updateMut.mutate({ id: selected.id, data: payload })
  }

  const isEditLocked = (sale: any) =>
    !isAdmin && new Date() > new Date(sale.editableUntil)

  const totalPages = data ? Math.ceil(data.total / 20) : 1

  return (
    <div>
      {/* ── Header ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        <input
          id="sales-search"
          type="search"
          className="form-input"
          placeholder="🔍 Search order, account, customer, agent..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          style={{ flex: 1, minWidth: 240 }}
        />
        <select
          id="filter-status"
          className="form-select"
          style={{ width: 200 }}
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
        >
          <option value="">All Statuses</option>
          {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <select
          id="filter-payment"
          className="form-select"
          style={{ width: 160 }}
          value={filters.paymentStatus}
          onChange={(e) => setFilters((f) => ({ ...f, paymentStatus: e.target.value }))}
        >
          <option value="">All Payments</option>
          {PAYMENT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <button id="btn-new-sale" className="btn btn-primary" onClick={openCreate}>
          + New Sale
        </button>
      </div>

      {/* ── Table ── */}
      <div className="table-wrapper">
        {isLoading ? (
          <div className="loading-center"><div className="spinner" /> Loading sales...</div>
        ) : !data?.data?.length ? (
          <div className="empty-state">
            <div className="empty-icon">📋</div>
            <h3>No sales records found</h3>
            <p>Create your first sale record using the "+ New Sale" button.</p>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Order #</th>
                <th>Date</th>
                <th>Agent</th>
                <th>Customer</th>
                <th>Provider</th>
                <th>RGUs</th>
                <th>Status</th>
                <th>Payment</th>
                <th style={{ textAlign: 'right' }}>Commission</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.data.map((sale: any) => (
                <tr key={sale.id}>
                  <td>
                    <span className="font-bold" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
                      {sale.orderNumber}
                    </span>
                    {!sale.isApprovedEdit && (
                      <span className="badge badge-warning" style={{ marginLeft: 6, fontSize: '0.6rem' }}>
                        Pending Approval
                      </span>
                    )}
                  </td>
                  <td className="text-muted">{sale.date?.split('T')[0]}</td>
                  <td>{sale.agentName}</td>
                  <td>{sale.customerName}</td>
                  <td>{sale.provider?.name ?? '—'}</td>
                  <td className="text-muted">{sale.rgus}</td>
                  <td>
                    <span className={`badge ${STATUS_BADGE[sale.status] ?? 'badge-neutral'}`}>
                      {STATUS_OPTIONS.find((o) => o.value === sale.status)?.label ?? sale.status}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${PAYMENT_BADGE[sale.paymentStatus] ?? 'badge-neutral'}`}>
                      {sale.paymentStatus}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--color-success)' }}>
                    {fmt(sale.commission)}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => openEdit(sale)}
                        title={isEditLocked(sale) ? 'Locked — submit edit request' : 'Edit'}
                      >
                        {isEditLocked(sale) ? '🔒' : '✏️'}
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => openHistory(sale)}
                        title="View change history"
                      >
                        📜
                      </button>
                      {isAdmin && (
                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() => { if (confirm('Delete this sale?')) deleteMut.mutate(sale.id) }}
                          title="Delete"
                        >
                          🗑
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {data && (
          <div className="pagination">
            <span>Showing {(page - 1) * 20 + 1}–{Math.min(page * 20, data.total)} of {data.total} records</span>
            <div className="pagination-btns">
              <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Prev</button>
              <span style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>{page} / {totalPages}</span>
              <button className="btn btn-secondary btn-sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next →</button>
            </div>
          </div>
        )}
      </div>

      {/* ── Create / Edit Modal ── */}
      {(modal === 'create' || modal === 'edit') && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" style={{ maxWidth: 720 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {modal === 'create' ? '➕ New Sale Record' : `✏️ Edit Sale — ${selected?.orderNumber}`}
              </h3>
              <button className="btn btn-ghost btn-sm" onClick={closeModal}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                {/* Edit lock warning */}
                {modal === 'edit' && isEditLocked(selected) && !isAdmin && (
                  <div style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 8, padding: '0.75rem 1rem', color: '#f59e0b', fontSize: '0.875rem', marginBottom: '1rem' }}>
                    ⚠️ This record is past the 24-hour edit window. Your changes will be submitted as an <strong>edit request</strong> for admin approval.
                  </div>
                )}

                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Status <span className="required">*</span></label>
                    <select id="form-status" className="form-select" value={form.status} onChange={(e) => setForm((f: any) => ({ ...f, status: e.target.value }))} required>
                      {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Payment Status <span className="required">*</span></label>
                    <select id="form-payment-status" className="form-select" value={form.paymentStatus} onChange={(e) => setForm((f: any) => ({ ...f, paymentStatus: e.target.value }))} required>
                      {PAYMENT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Commission ($) <span className="required">*</span></label>
                    <input id="form-commission" type="number" step="0.01" min="0" className="form-input" value={form.commission} onChange={(e) => setForm((f: any) => ({ ...f, commission: e.target.value }))} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Date <span className="required">*</span></label>
                    <input id="form-date" type="date" className="form-input" value={form.date} onChange={(e) => setForm((f: any) => ({ ...f, date: e.target.value }))} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Agent Name <span className="required">*</span></label>
                    <input id="form-agent" type="text" className="form-input" value={form.agentName} onChange={(e) => setForm((f: any) => ({ ...f, agentName: e.target.value }))} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Customer Name <span className="required">*</span></label>
                    <input id="form-customer" type="text" className="form-input" value={form.customerName} onChange={(e) => setForm((f: any) => ({ ...f, customerName: e.target.value }))} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Provider <span className="required">*</span></label>
                    <select id="form-provider" className="form-select" value={form.providerId} onChange={(e) => setForm((f: any) => ({ ...f, providerId: e.target.value }))} required>
                      <option value="">Select provider...</option>
                      {providers?.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">RGUs</label>
                    <input id="form-rgus" type="number" min="0" className="form-input" value={form.rgus} onChange={(e) => setForm((f: any) => ({ ...f, rgus: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Order Number <span className="required">*</span></label>
                    <input id="form-order" type="text" className="form-input" value={form.orderNumber} onChange={(e) => setForm((f: any) => ({ ...f, orderNumber: e.target.value }))} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Account Number <span className="required">*</span></label>
                    <input id="form-account" type="text" className="form-input" value={form.accountNumber} onChange={(e) => setForm((f: any) => ({ ...f, accountNumber: e.target.value }))} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Reference Number</label>
                    <input id="form-reference" type="text" className="form-input" value={form.referenceNumber} onChange={(e) => setForm((f: any) => ({ ...f, referenceNumber: e.target.value }))} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Portal Info / Notes</label>
                  <textarea id="form-portal" className="form-textarea" value={form.portalInfo} onChange={(e) => setForm((f: any) => ({ ...f, portalInfo: e.target.value }))} rows={3} />
                </div>
                {formErr && <div className="form-error" style={{ fontSize: '0.875rem', marginTop: 0 }}>⚠️ {formErr}</div>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
                <button id="btn-submit-sale" type="submit" className="btn btn-primary" disabled={createMut.isPending || updateMut.isPending}>
                  {createMut.isPending || updateMut.isPending ? 'Saving...' : modal === 'create' ? 'Create Sale' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── History Modal ── */}
      {modal === 'history' && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" style={{ maxWidth: 700 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">📜 Change History — {selected?.orderNumber}</h3>
              <button className="btn btn-ghost btn-sm" onClick={closeModal}>✕</button>
            </div>
            <div className="modal-body">
              {!history?.length ? (
                <div className="empty-state" style={{ padding: '2rem' }}>
                  <p>No change history for this record.</p>
                </div>
              ) : history.map((h: any) => (
                <div key={h.id} style={{ borderBottom: '1px solid var(--color-border)', paddingBottom: '1rem', marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{h.changedBy?.name}</span>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span className={`badge ${h.approvedByAdmin ? 'badge-success' : 'badge-warning'}`}>
                        {h.approvedByAdmin ? 'Approved' : 'Pending Approval'}
                      </span>
                      <span className="text-muted text-xs">{new Date(h.changedAt).toLocaleString()}</span>
                    </div>
                  </div>
                  {h.notes && <p className="text-muted text-sm">{h.notes}</p>}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '0.5rem' }}>
                    <div style={{ background: 'rgba(239,68,68,0.06)', borderRadius: 6, padding: '0.5rem 0.75rem' }}>
                      <div className="text-xs text-muted" style={{ marginBottom: 4 }}>Before</div>
                      <pre style={{ fontSize: '0.7rem', color: 'var(--color-text-sub)', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                        {JSON.stringify(h.oldValue, null, 2)}
                      </pre>
                    </div>
                    <div style={{ background: 'rgba(16,185,129,0.06)', borderRadius: 6, padding: '0.5rem 0.75rem' }}>
                      <div className="text-xs text-muted" style={{ marginBottom: 4 }}>After</div>
                      <pre style={{ fontSize: '0.7rem', color: 'var(--color-text-sub)', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                        {JSON.stringify(h.newValue, null, 2)}
                      </pre>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
