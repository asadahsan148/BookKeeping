// src/pages/ProvidersPage.tsx — Provider management (Admin)
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { providersApi } from '@/api/client'

const EMPTY_FORM = { name: '', contactInfo: '' }

export default function ProvidersPage() {
  const qc = useQueryClient()
  const [modal,    setModal]    = useState<null | 'create' | 'edit'>(null)
  const [selected, setSelected] = useState<any>(null)
  const [form,     setForm]     = useState(EMPTY_FORM)
  const [formErr,  setFormErr]  = useState('')

  const { data: providers, isLoading } = useQuery({
    queryKey: ['providers'],
    queryFn:  () => providersApi.list().then((r) => r.data),
  })

  const createMut = useMutation({
    mutationFn: (d: any) => providersApi.create(d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['providers'] }); closeModal() },
    onError:   (e: any) => setFormErr(e?.response?.data?.error ?? 'Failed'),
  })
  const updateMut = useMutation({
    mutationFn: ({ id, d }: any) => providersApi.update(id, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['providers'] }); closeModal() },
    onError:   (e: any) => setFormErr(e?.response?.data?.error ?? 'Failed'),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => providersApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['providers'] }),
  })

  const openCreate = () => { setForm(EMPTY_FORM); setFormErr(''); setModal('create') }
  const openEdit   = (p: any) => { setSelected(p); setForm({ name: p.name, contactInfo: JSON.stringify(p.contactInfo ?? {}) }); setFormErr(''); setModal('edit') }
  const closeModal = () => { setModal(null); setSelected(null); setFormErr('') }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    let contactInfo = null
    try { contactInfo = form.contactInfo ? JSON.parse(form.contactInfo) : null } catch { /* ignore */ }
    const payload = { name: form.name, contactInfo }
    if (modal === 'create') createMut.mutate(payload)
    else updateMut.mutate({ id: selected.id, d: payload })
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1.5rem' }}>
        <button id="btn-new-provider" className="btn btn-primary" onClick={openCreate}>+ Add Provider</button>
      </div>

      <div className="table-wrapper">
        {isLoading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : !providers?.length ? (
          <div className="empty-state">
            <div className="empty-icon">🏢</div>
            <h3>No providers yet</h3>
            <p>Add your first service provider.</p>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Provider Name</th>
                <th>Contact Info</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {providers.map((p: any) => (
                <tr key={p.id}>
                  <td style={{ fontWeight: 600 }}>{p.name}</td>
                  <td className="text-muted text-sm">{p.contactInfo ? JSON.stringify(p.contactInfo) : '—'}</td>
                  <td className="text-xs text-muted">{new Date(p.createdAt).toLocaleDateString()}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => openEdit(p)}>✏️</button>
                      <button
                        className="btn btn-ghost btn-sm"
                        style={{ color: 'var(--color-danger)' }}
                        onClick={() => { if (confirm(`Delete provider "${p.name}"?`)) deleteMut.mutate(p.id) }}
                      >
                        🗑
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{modal === 'create' ? '🏢 Add Provider' : `✏️ Edit — ${selected?.name}`}</h3>
              <button className="btn btn-ghost btn-sm" onClick={closeModal}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Provider Name <span className="required">*</span></label>
                  <input id="provider-name" className="form-input" placeholder="e.g. AT&T" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Contact Info (JSON)</label>
                  <textarea id="provider-contact" className="form-textarea" placeholder='{"phone": "...", "email": "..."}' value={form.contactInfo} onChange={(e) => setForm((f) => ({ ...f, contactInfo: e.target.value }))} rows={3} />
                </div>
                {formErr && <div className="form-error">⚠️ {formErr}</div>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
                <button id="btn-submit-provider" type="submit" className="btn btn-primary" disabled={createMut.isPending || updateMut.isPending}>
                  {createMut.isPending || updateMut.isPending ? 'Saving...' : modal === 'create' ? 'Add Provider' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
