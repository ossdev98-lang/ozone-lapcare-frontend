import { useState } from 'react'
import { motion } from 'framer-motion'
import { Helmet } from 'react-helmet-async'
import { FiKey, FiPlus, FiTrash2, FiRefreshCw, FiEdit, FiCopy } from 'react-icons/fi'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { licenseAPI } from '../../api/services'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import toast from 'react-hot-toast'

export default function AdminLicenses() {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: ['admin-licenses'], queryFn: () => licenseAPI.getAdmin().then(r => r.data.data) })
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ appName: '', active: true })
  const [saving, setSaving] = useState(false)

  const openCreate = () => { setEditing(null); setForm({ appName: '', active: true }); setModal(true) }
  const openEdit = license => { setEditing(license); setForm({ appName: license.appName, active: license.active }); setModal(true) }

  const handleSave = async e => {
    e.preventDefault()
    setSaving(true)
    try {
      if (editing) await licenseAPI.update(editing.id, form)
      else await licenseAPI.create(form)
      qc.invalidateQueries(['admin-licenses'])
      setModal(false)
      toast.success(editing ? 'License updated!' : 'License created!')
    } catch { toast.error('Failed') } finally { setSaving(false) }
  }

  const handleDelete = async id => {
    if (!confirm('Delete this license? This cannot be undone.')) return
    try { await licenseAPI.delete(id); qc.invalidateQueries(['admin-licenses']); toast.success('License deleted') }
    catch { toast.error('Failed') }
  }

  const handleRegenerate = async id => {
    if (!confirm('Regenerate key? The old key will stop working immediately.')) return
    try { await licenseAPI.regenerate(id); qc.invalidateQueries(['admin-licenses']); toast.success('Key regenerated') }
    catch { toast.error('Failed') }
  }

  const copyKey = (key) => {
    navigator.clipboard.writeText(key)
    toast.success('Key copied to clipboard')
  }

  return (
    <>
      <Helmet><title>Licenses – Admin | Ozone Lapcare</title></Helmet>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black text-[#111827]">App Licenses</h1>
            <p className="text-sm text-[#64748B] mt-1">Generate and manage one-time license keys for your apps</p>
          </div>
          <Button onClick={openCreate}><FiPlus className="w-4 h-4" /> Generate License</Button>
        </div>

        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="premium-table">
              <thead><tr><th>App Name</th><th>License Key</th><th>Status</th><th>Used</th><th>Device</th><th>Created</th><th>Actions</th></tr></thead>
              <tbody>
                {isLoading ? [...Array(5)].map((_, i) => <tr key={i}><td colSpan={7}><div className="h-6 bg-slate-100 rounded animate-pulse" /></td></tr>) :
                  data?.length === 0 ? <tr><td colSpan={7} className="text-center py-16 text-[#94a3b8] text-sm">No licenses found. Generate one to get started.</td></tr> :
                    data?.map(license => (
                      <tr key={license.id}>
                        <td className="font-semibold text-[#111827]">{license.appName}</td>
                        <td>
                          <div className="flex items-center gap-2">
                            <code className="bg-slate-100 px-2 py-1 rounded text-xs font-mono">{license.licenseKey}</code>
                            <button onClick={() => copyKey(license.licenseKey)} className="p-1.5 rounded-lg hover:bg-white/60 text-[#64748B] hover:text-primary cursor-pointer" title="Copy key"><FiCopy className="w-3.5 h-3.5" /></button>
                          </div>
                        </td>
                        <td><span className={`inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-semibold capitalize ${license.active ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-slate-100 text-slate-600'}`}>{license.active ? 'Active' : 'Inactive'}</span></td>
                        <td><span className={`inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-semibold capitalize ${license.isUsed ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200' : 'bg-slate-100 text-slate-600'}`}>{license.isUsed ? 'Used' : 'Unused'}</span></td>
                        <td className="text-xs text-[#64748B] max-w-[200px] truncate">{license.deviceInfo ? JSON.stringify(license.deviceInfo) : '—'}</td>
                        <td className="text-sm text-[#64748B]">{new Date(license.createdAt).toLocaleDateString()}</td>
                        <td>
                          <div className="flex items-center gap-2">
                            <button onClick={() => handleRegenerate(license.id)} className="p-2 rounded-xl hover:bg-white/60 text-[#64748B] hover:text-primary cursor-pointer" title="Regenerate key"><FiRefreshCw className="w-4 h-4" /></button>
                            <button onClick={() => openEdit(license)} className="p-2 rounded-xl hover:bg-white/60 text-[#64748B] hover:text-primary cursor-pointer" title="Edit"><FiEdit className="w-4 h-4" /></button>
                            <button onClick={() => handleDelete(license.id)} className="p-2 rounded-xl hover:bg-red-50 text-[#64748B] hover:text-red-500 cursor-pointer" title="Delete"><FiTrash2 className="w-4 h-4" /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        </div>

        {modal && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setModal(false)}>
            <div className="glass-modal w-full max-w-lg" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between p-6 border-b border-white/20">
                <h2 className="text-xl font-black text-[#111827]">{editing ? 'Edit License' : 'Generate License'}</h2>
                <button onClick={() => setModal(false)} className="p-2 rounded-xl hover:bg-white/40 cursor-pointer">✕</button>
              </div>
              <form onSubmit={handleSave} className="p-6 grid gap-4">
                <Input label="App Name *" required value={form.appName} onChange={e => setForm(f => ({ ...f, appName: e.target.value }))} placeholder="e.g. Ozone Desktop App" />
                <div>
                  <label className="block text-sm font-medium text-[#374151] mb-1.5">Status</label>
                  <select value={String(form.active)} onChange={e => setForm(f => ({ ...f, active: e.target.value === 'true' }))} className="premium-input">
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </select>
                </div>
                {!editing && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-700">
                    <FiKey className="w-4 h-4 shrink-0 mt-0.5" />
                    A unique license key will be auto-generated. You can copy and share it with your client.
                  </div>
                )}
                <div className="flex gap-3 pt-2">
                  <Button type="submit" loading={saving} className="flex-1">{editing ? 'Save Changes' : 'Generate License'}</Button>
                  <button type="button" onClick={() => setModal(false)} className="premium-button-ghost px-5">Cancel</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </motion.div>
    </>
  )
}
