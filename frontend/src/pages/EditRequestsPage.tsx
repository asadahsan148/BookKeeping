// src/pages/EditRequestsPage.tsx — Admin review queue
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { editRequestsApi } from '@/api/client'

export default function EditRequestsPage() {
  const qc = useQueryClient()
  const [statusFilter, setStatusFilter] = useState('pending')
  const [comment, setComment] = useState('')
  const [selected, setSelected] = useState<any>(null)
  const [action,   setAction]   = useState<'approve' | 'reject' | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['edit-requests', statusFilter],
    queryFn:  () => editRequestsApi.list({ status: statusFilter }).then((r) => r.data),
  })

  const approveMut = useMutation({
    mutationFn: ({ id, comment }: any) => editRequestsApi.approve(id, comment),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['edit-requests'] }); closeModal() },
  })

  const rejectMut = useMutation({
    mutationFn: ({ id, comment }: any) => editRequestsApi.reject(id, comment),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['edit-requests'] }); closeModal() },
  })

  const openModal = (req: any, act: 'approve' | 'reject') => {
    setSelected(req); setAction(act); setComment('')
  }
  const closeModal = () => { setSelected(null); setAction(null); setComment('') }

  const handleConfirm = () => {
    if (!selected || !action) return
    if (action === 'approve') approveMut.mutate({ id: selected.id, comment })
    else rejectMut.mutate({ id: selected.id, comment })
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem' }}>
        {['pending', 'approved', 'rejected', 'all'].map((s) => (
          <button
            key={s}
            className={`btn ${statusFilter === s ? 'btn-primary' : 'btn-secondary'} btn-sm`}
            onClick={() => setStatusFilter(s)}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      <div className="table-wrapper">
        {isLoading ? (
          <div className="loading-center"><div className="spinner" /> Loading...</div>
        ) : !data?.data?.length ? (
          <div className="empty-state">
            <div className="empty-icon">✅</div>
            <h3>No {statusFilter} edit requests</h3>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Order #</th>
                <th>Requested By</th>
                <th>Fields to Change</th>
                <th>Justification</th>
                <th>Status</th>
                <th>Submitted</th>
                <th>Reviewed By</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.data.map((req: any) => (
                <tr key={req.id}>
                  <td>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', fontWeight: 600 }}>
                      {req.sale?.orderNumber}
                    </span>
                    <div className="text-xs text-muted">{req.sale?.customerName}</div>
                  </td>
                  <td>{req.requestedBy?.name}</td>
                  <td>
                    <div style={{ maxWidth: 200 }}>
                      {Object.keys(req.fieldsToChange ?? {}).map((field) => (
                        <div key={field} style={{ fontSize: '0.75rem', marginBottom: 2 }}>
                          <span style={{ color: 'var(--color-text-muted)' }}>{field}:</span>{' '}
                          <span style={{ color: 'var(--color-danger)', textDecoration: 'line-through', fontSize: '0.7rem' }}>
                            {String(req.fieldsToChange[field]?.oldValue ?? '')}
                          </span>{' → '}
                          <span style={{ color: 'var(--color-success)', fontSize: '0.7rem' }}>
                            {String(req.fieldsToChange[field]?.newValue ?? '')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </td>
                  <td>
                    <span className="text-sm" style={{ color: 'var(--color-text-sub)' }}>
                      {req.justification}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${
                      req.status === 'pending'  ? 'badge-warning' :
                      req.status === 'approved' ? 'badge-success' :
                      req.status === 'rejected' ? 'badge-danger'  : 'badge-neutral'
                    }`}>
                      {req.status}
                    </span>
                  </td>
                  <td className="text-muted text-xs">{new Date(req.createdAt).toLocaleString()}</td>
                  <td className="text-muted text-sm">
                    {req.reviewedBy?.name ?? '—'}
                    {req.reviewerComment && (
                      <div className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{req.reviewerComment}</div>
                    )}
                  </td>
                  <td>
                    {req.status === 'pending' && (
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          id={`btn-approve-${req.id}`}
                          className="btn btn-sm"
                          style={{ background: 'rgba(16,185,129,0.15)', color: 'var(--color-success)' }}
                          onClick={() => openModal(req, 'approve')}
                        >
                          ✓ Approve
                        </button>
                        <button
                          id={`btn-reject-${req.id}`}
                          className="btn btn-sm"
                          style={{ background: 'rgba(239,68,68,0.15)', color: 'var(--color-danger)' }}
                          onClick={() => openModal(req, 'reject')}
                        >
                          ✕ Reject
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Confirm Modal */}
      {selected && action && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {action === 'approve' ? '✓ Approve Edit Request' : '✕ Reject Edit Request'}
              </h3>
              <button className="btn btn-ghost btn-sm" onClick={closeModal}>✕</button>
            </div>
            <div className="modal-body">
              <p className="text-muted" style={{ marginBottom: '1rem' }}>
                Order: <strong style={{ color: 'var(--color-text)' }}>{selected.sale?.orderNumber}</strong>
              </p>
              <div className="form-group">
                <label className="form-label">Admin Comment {action === 'reject' && <span className="required">*</span>}</label>
                <textarea
                  id="input-review-comment"
                  className="form-textarea"
                  placeholder={action === 'approve' ? 'Optional note...' : 'Reason for rejection (required)'}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={3}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={closeModal}>Cancel</button>
              <button
                id="btn-confirm-action"
                className={`btn ${action === 'approve' ? 'btn-primary' : 'btn-danger'}`}
                onClick={handleConfirm}
                disabled={action === 'reject' && !comment.trim()}
              >
                {approveMut.isPending || rejectMut.isPending ? 'Processing...' : action === 'approve' ? '✓ Confirm Approve' : '✕ Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
