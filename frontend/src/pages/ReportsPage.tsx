// src/pages/ReportsPage.tsx
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { reportsApi } from '@/api/client'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0 }).format(n)

export default function ReportsPage() {
  const [tab, setTab]           = useState<'commissions' | 'chargebacks'>('commissions')
  const [startDate, setStart]   = useState('')
  const [endDate,   setEnd]     = useState('')

  const params = { startDate: startDate || undefined, endDate: endDate || undefined }

  const { data: commData, isLoading: commLoading } = useQuery({
    queryKey: ['report-commissions', params],
    queryFn:  () => reportsApi.commissions(params).then((r) => r.data),
    enabled:  tab === 'commissions',
  })

  const { data: cbData, isLoading: cbLoading } = useQuery({
    queryKey: ['report-chargebacks', params],
    queryFn:  () => reportsApi.chargebacks(params).then((r) => r.data),
    enabled:  tab === 'chargebacks',
  })

  const handleExport = async () => {
    try {
      const res = await reportsApi.export({ ...params, format: 'csv' })
      const url  = URL.createObjectURL(new Blob([res.data]))
      const a    = document.createElement('a')
      a.href = url; a.download = 'sales-report.csv'; a.click()
      URL.revokeObjectURL(url)
    } catch { alert('Export failed') }
  }

  return (
    <div>
      {/* ── Toolbar ── */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['commissions', 'chargebacks'] as const).map((t) => (
            <button key={t} className={`btn ${tab === t ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab(t)}>
              {t === 'commissions' ? '💰 Commissions' : '❌ Chargebacks'}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input id="report-start" type="date" className="form-input" style={{ width: 160 }} value={startDate} onChange={(e) => setStart(e.target.value)} />
          <span className="text-muted">—</span>
          <input id="report-end" type="date" className="form-input" style={{ width: 160 }} value={endDate} onChange={(e) => setEnd(e.target.value)} />
        </div>

        <button id="btn-export-csv" className="btn btn-secondary" onClick={handleExport} style={{ marginLeft: 'auto' }}>
          ⬇ Export CSV
        </button>
      </div>

      {/* ── Commissions Report ── */}
      {tab === 'commissions' && (
        <div>
          {commLoading ? (
            <div className="loading-center"><div className="spinner" /> Loading...</div>
          ) : !commData?.length ? (
            <div className="empty-state"><div className="empty-icon">📊</div><h3>No commission data</h3></div>
          ) : (
            <>
              <div className="card" style={{ marginBottom: '1.5rem' }}>
                <div className="card-header"><div className="card-title">Commission by Status</div></div>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={commData} margin={{ top: 10, right: 20, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                    <XAxis dataKey="status" tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} />
                    <YAxis tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} />
                    <Tooltip
                      formatter={(v: any) => [fmt(v), 'Commission']}
                      contentStyle={{ background: 'var(--color-surface-2)', border: '1px solid var(--color-border)', borderRadius: 8 }}
                    />
                    <Bar dataKey="_sum.commission" radius={[4,4,0,0]} fill="var(--color-primary)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Count</th>
                      <th style={{ textAlign: 'right' }}>Total Commission</th>
                    </tr>
                  </thead>
                  <tbody>
                    {commData.map((row: any, i: number) => (
                      <tr key={i}>
                        <td><span className="badge badge-info">{row.status}</span></td>
                        <td style={{ textAlign: 'right' }}>{row._count?.id ?? 0}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--color-success)' }}>
                          {fmt(Number(row._sum?.commission ?? 0))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Chargebacks Report ── */}
      {tab === 'chargebacks' && (
        <div>
          {cbLoading ? (
            <div className="loading-center"><div className="spinner" /> Loading...</div>
          ) : !cbData?.length ? (
            <div className="empty-state"><div className="empty-icon">✅</div><h3>No chargebacks in this period</h3></div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Date</th>
                    <th>Agent</th>
                    <th>Customer</th>
                    <th>Provider</th>
                    <th>Account #</th>
                    <th style={{ textAlign: 'right' }}>Commission Lost</th>
                  </tr>
                </thead>
                <tbody>
                  {cbData.map((row: any) => (
                    <tr key={row.id}>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', fontWeight: 600 }}>{row.orderNumber}</td>
                      <td className="text-muted">{row.date?.split('T')[0]}</td>
                      <td>{row.agentName}</td>
                      <td>{row.customerName}</td>
                      <td>{row.provider?.name}</td>
                      <td className="text-muted">{row.accountNumber}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--color-danger)' }}>
                        -{fmt(Number(row.commission))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
