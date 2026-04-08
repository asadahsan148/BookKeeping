// src/pages/AuditLogPage.tsx — Immutable system audit trail
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { auditApi } from '@/api/client'

const ACTION_BADGE: Record<string, string> = {
  CREATE: 'badge-success',
  UPDATE: 'badge-info',
  DELETE: 'badge-danger',
  APPROVE: 'badge-success',
  REJECT: 'badge-danger',
  LOGIN: 'badge-neutral',
  LOGOUT: 'badge-neutral',
}

export default function AuditLogPage() {
  const [page, setPage]     = useState(1)
  const [action, setAction] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', page, action],
    queryFn:  () => auditApi.list({ page, limit: 50, action: action || undefined }).then((r) => r.data),
  })

  const totalPages = data ? Math.ceil(data.total / 50) : 1

  return (
    <div>
      <div
        style={{
          background: 'rgba(99,102,241,0.08)',
          border: '1px solid rgba(99,102,241,0.2)',
          borderRadius: 'var(--radius)',
          padding: '0.75rem 1rem',
          marginBottom: '1.5rem',
          fontSize: '0.875rem',
          color: 'var(--color-text-sub)',
        }}
      >
        🔒 <strong>Audit logs are immutable.</strong> No entries can be edited or deleted. Every action by every user is recorded here.
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        {['', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE', 'REJECT', 'LOGIN', 'LOGOUT'].map((a) => (
          <button
            key={a}
            className={`btn btn-sm ${action === a ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => { setAction(a); setPage(1) }}
          >
            {a || 'All Actions'}
          </button>
        ))}
      </div>

      <div className="table-wrapper">
        {isLoading ? (
          <div className="loading-center"><div className="spinner" /> Loading audit log...</div>
        ) : !data?.data?.length ? (
          <div className="empty-state">
            <div className="empty-icon">🔍</div>
            <h3>No audit entries found</h3>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Action</th>
                <th>Performed By</th>
                <th>Role</th>
                <th>Sale / Reference</th>
                <th>Field</th>
                <th>Before</th>
                <th>After</th>
                <th>IP Address</th>
              </tr>
            </thead>
            <tbody>
              {data.data.map((log: any) => (
                <tr key={log.id}>
                  <td className="text-xs text-muted" style={{ whiteSpace: 'nowrap' }}>
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td>
                    <span className={`badge ${ACTION_BADGE[log.action] ?? 'badge-neutral'}`}>
                      {log.action}
                    </span>
                  </td>
                  <td style={{ fontWeight: 500 }}>{log.performedBy?.name}</td>
                  <td><span className="badge badge-neutral" style={{ fontSize: '0.65rem' }}>{log.performedBy?.role?.replace(/_/g, ' ')}</span></td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--color-text-sub)' }}>
                    {log.saleId?.slice(0, 8) ?? '—'}
                  </td>
                  <td className="text-sm text-muted">{log.fieldName ?? '—'}</td>
                  <td>
                    {log.oldValue ? (
                      <span style={{ fontSize: '0.7rem', color: 'var(--color-danger)', background: 'rgba(239,68,68,0.08)', padding: '2px 6px', borderRadius: 4, maxWidth: 120, display: 'inline-block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {log.oldValue.length > 40 ? log.oldValue.slice(0, 40) + '…' : log.oldValue}
                      </span>
                    ) : '—'}
                  </td>
                  <td>
                    {log.newValue ? (
                      <span style={{ fontSize: '0.7rem', color: 'var(--color-success)', background: 'rgba(16,185,129,0.08)', padding: '2px 6px', borderRadius: 4, maxWidth: 120, display: 'inline-block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {log.newValue.length > 40 ? log.newValue.slice(0, 40) + '…' : log.newValue}
                      </span>
                    ) : '—'}
                  </td>
                  <td className="text-xs text-muted">{log.ipAddress ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {data && (
          <div className="pagination">
            <span>{data.total} total entries (append-only)</span>
            <div className="pagination-btns">
              <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Prev</button>
              <span style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>{page} / {totalPages}</span>
              <button className="btn btn-secondary btn-sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next →</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
