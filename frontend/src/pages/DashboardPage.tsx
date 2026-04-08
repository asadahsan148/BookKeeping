// src/pages/DashboardPage.tsx
import { useQuery } from '@tanstack/react-query'
import { dashboardApi } from '@/api/client'
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend,
} from 'recharts'

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0 }).format(n)

const STATUS_LABELS: Record<string, string> = {
  SALE_MADE: 'Sale Made',
  INSTALLED_PENDING: 'Installed (Pending)',
  INSTALLED_PAID: 'Installed & Paid',
  CANCELLED_BEFORE_INSTALL: 'Cancelled Before Install',
  CHARGEBACK: 'Chargeback',
}

const STATUS_COLORS: Record<string, string> = {
  SALE_MADE: '#6366f1',
  INSTALLED_PENDING: '#f59e0b',
  INSTALLED_PAID: '#10b981',
  CANCELLED_BEFORE_INSTALL: '#94a3b8',
  CHARGEBACK: '#ef4444',
}

const PAYMENT_COLORS: Record<string, string> = {
  RECEIVED: '#10b981',
  PENDING: '#f59e0b',
  CHARGEBACK: '#ef4444',
}

export default function DashboardPage() {
  const { data: kpis, isLoading: kpisLoading } = useQuery({
    queryKey: ['dashboard-kpis'],
    queryFn: () => dashboardApi.kpis().then((r) => r.data),
  })

  const { data: statusData } = useQuery({
    queryKey: ['status-breakdown'],
    queryFn: () => dashboardApi.statusBreakdown().then((r) => r.data),
  })

  const { data: paymentData } = useQuery({
    queryKey: ['payment-breakdown'],
    queryFn: () => dashboardApi.paymentBreakdown().then((r) => r.data),
  })

  const KPI_CARDS = kpis
    ? [
        {
          type: 'receivable',
          icon: '💰',
          label: 'Total Payout Receivable',
          value: fmt(kpis.totalPayoutReceivable),
          sub: 'Installed Paid + Installed Pending',
        },
        {
          type: 'received',
          icon: '✅',
          label: 'Total Received',
          value: fmt(kpis.totalReceived),
          sub: `${kpis.totalSales} total sales`,
        },
        {
          type: 'chargeback',
          icon: '❌',
          label: 'Total Chargeback',
          value: fmt(kpis.totalChargeback),
          sub: 'Reversed commissions',
        },
        {
          type: 'pending',
          icon: '⏳',
          label: 'Pending',
          value: fmt(kpis.pending),
          sub: 'Awaiting payment',
        },
      ]
    : []

  return (
    <div>
      {/* ── KPI Cards ───────────────────────────────────────────────────── */}
      {kpisLoading ? (
        <div className="loading-center"><div className="spinner" /> Loading KPIs...</div>
      ) : (
        <div className="kpi-grid">
          {KPI_CARDS.map((card) => (
            <div key={card.type} className={`kpi-card ${card.type}`}>
              <div className="kpi-icon">{card.icon}</div>
              <div className="kpi-label">{card.label}</div>
              <div className="kpi-value">{card.value}</div>
              <div className="kpi-sub">{card.sub}</div>
            </div>
          ))}
        </div>
      )}

      {/* ── Extra KPI: Total Commission ──────────────────────────────────── */}
      {kpis && (
        <div
          style={{
            background: 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(139,92,246,0.1))',
            border: '1px solid rgba(99,102,241,0.3)',
            borderRadius: 'var(--radius-lg)',
            padding: '1.25rem 1.5rem',
            marginBottom: '2rem',
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
          }}
        >
          <span style={{ fontSize: '2rem' }}>📊</span>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Total Commission (All Records)
            </div>
            <div style={{ fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
              {fmt(kpis.totalCommission)}
            </div>
          </div>
          <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Total Sales</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{kpis.totalSales.toLocaleString()}</div>
          </div>
        </div>
      )}

      {/* ── Charts Row ──────────────────────────────────────────────────── */}
      <div className="grid-2" style={{ gap: '1.5rem' }}>
        {/* Status Breakdown Pie */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Sales Status Breakdown</div>
              <div className="card-sub">Count by sales lifecycle status</div>
            </div>
          </div>
          {statusData ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={statusData.filter((d: any) => d.count > 0)}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  innerRadius={50}
                  paddingAngle={3}
                  label={({ status, count }) => `${STATUS_LABELS[status] ?? status}: ${count}`}
                  labelLine={false}
                >
                  {statusData.map((entry: any) => (
                    <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? '#6366f1'} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: any) => [val, 'Count']}
                  labelFormatter={(l: string) => STATUS_LABELS[l] ?? l}
                  contentStyle={{ background: 'var(--color-surface-2)', border: '1px solid var(--color-border)', borderRadius: 8 }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="loading-center"><div className="spinner" /></div>
          )}
        </div>

        {/* Payment Breakdown Bar */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Payment Status Overview</div>
              <div className="card-sub">Commission by payment status ($)</div>
            </div>
          </div>
          {paymentData ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={paymentData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="paymentStatus" tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
                <YAxis tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} />
                <Tooltip
                  formatter={(val: any) => [fmt(val), 'Commission']}
                  contentStyle={{ background: 'var(--color-surface-2)', border: '1px solid var(--color-border)', borderRadius: 8 }}
                />
                <Bar dataKey="totalCommission" radius={[4, 4, 0, 0]}>
                  {paymentData.map((entry: any) => (
                    <Cell key={entry.paymentStatus} fill={PAYMENT_COLORS[entry.paymentStatus] ?? '#6366f1'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="loading-center"><div className="spinner" /></div>
          )}
        </div>
      </div>

      {/* ── Status Flow Diagram ──────────────────────────────────────────── */}
      <div className="card mt-3">
        <div className="card-header">
          <div className="card-title">📌 Sales Status Flow</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', padding: '0.5rem 0' }}>
          {[
            { label: 'SALE MADE',              color: '#6366f1', bg: 'rgba(99,102,241,0.15)' },
            { label: '→',                      color: 'var(--color-text-muted)', bg: 'transparent', isArrow: true },
            { label: 'INSTALLED PENDING',      color: '#f59e0b', bg: 'rgba(245,158,11,0.15)' },
            { label: '→',                      color: 'var(--color-text-muted)', bg: 'transparent', isArrow: true },
            { label: 'INSTALLED PAID ✓',       color: '#10b981', bg: 'rgba(16,185,129,0.15)' },
          ].map((step, i) =>
            step.isArrow ? (
              <span key={i} style={{ color: step.color, fontSize: '1.25rem' }}>{step.label}</span>
            ) : (
              <span
                key={i}
                className="badge"
                style={{ background: step.bg, color: step.color, fontSize: '0.75rem', padding: '0.35rem 0.9rem' }}
              >
                {step.label}
              </span>
            )
          )}
          <span style={{ margin: '0 1rem', color: 'var(--color-text-muted)' }}>Edge cases:</span>
          <span className="badge badge-neutral">CANCELLED BEFORE INSTALL</span>
          <span className="badge badge-danger">CHARGEBACK</span>
        </div>
      </div>
    </div>
  )
}
