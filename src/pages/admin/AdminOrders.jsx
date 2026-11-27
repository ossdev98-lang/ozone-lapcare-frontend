import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Helmet } from 'react-helmet-async'
import {
  FiEye, FiX, FiTruck, FiSearch, FiShoppingBag,
  FiClock, FiCheckCircle, FiXCircle, FiPackage,
  FiChevronLeft, FiChevronRight, FiUser, FiMapPin,
  FiCreditCard, FiCalendar, FiHash, FiPlus, FiPrinter,
  FiEdit, FiArrowRight, FiArrowLeft, FiCpu,
  FiCheck, FiAlertCircle, FiMail, FiPhone
} from 'react-icons/fi'
import { orderAPI } from '../../api/services'
import { formatPrice, formatDate } from '../../utils/helpers'
import Button from '../../components/ui/Button'
import { TableRowSkeleton } from '../../components/ui/Skeleton'
import toast from 'react-hot-toast'
import logo from '../../assets/logo.png'

const statuses = ['pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled', 'returned']

const STATUS_TIMELINE = ['pending', 'confirmed', 'packed', 'shipped', 'delivered']

const statusMeta = {
  pending:   { icon: FiClock,       color: 'from-amber-400 to-orange-400',   bg: 'bg-amber-50',   text: 'text-amber-700',  ring: 'ring-amber-200' },
  confirmed: { icon: FiCheckCircle, color: 'from-blue-400 to-cyan-400',      bg: 'bg-blue-50',    text: 'text-blue-700',   ring: 'ring-blue-200' },
  packed:    { icon: FiPackage,     color: 'from-violet-400 to-purple-400',  bg: 'bg-violet-50',  text: 'text-violet-700', ring: 'ring-violet-200' },
  shipped:   { icon: FiTruck,       color: 'from-indigo-400 to-blue-500',    bg: 'bg-indigo-50',  text: 'text-indigo-700', ring: 'ring-indigo-200' },
  delivered: { icon: FiCheckCircle, color: 'from-emerald-400 to-teal-400',   bg: 'bg-emerald-50', text: 'text-emerald-700',ring: 'ring-emerald-200' },
  cancelled: { icon: FiXCircle,     color: 'from-red-400 to-rose-400',       bg: 'bg-red-50',     text: 'text-red-700',    ring: 'ring-red-200' },
  returned:  { icon: FiXCircle,     color: 'from-slate-400 to-gray-400',     bg: 'bg-slate-50',   text: 'text-slate-700',  ring: 'ring-slate-200' },
}

function StatusPill({ s, active, onClick }) {
  const m = statusMeta[s] || {}
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-all duration-200 cursor-pointer whitespace-nowrap
        ${active
          ? `bg-gradient-to-r ${m.color} text-white shadow-md scale-105`
          : `${m.bg} ${m.text} hover:scale-105 hover:shadow-sm`
        }`}
    >
      {s}
    </button>
  )
}

function StatCard({ icon: Icon, label, value, gradient, delay }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}
      className="stat-card"
    >
      <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${gradient} flex items-center justify-center shadow-lg shrink-0`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      <div>
        <p className="text-xs text-[#64748B]">{label}</p>
        <p className="text-2xl font-black text-[#111827]">{value}</p>
      </div>
    </motion.div>
  )
}

function OrderTimeline({ currentStatus }) {
  const idx = STATUS_TIMELINE.indexOf(currentStatus)
  if (idx === -1) return null
  return (
    <div className="flex items-center gap-0 w-full overflow-x-auto py-2">
      {STATUS_TIMELINE.map((s, i) => {
        const done = i <= idx
        const m = statusMeta[s]
        return (
          <div key={s} className="flex items-center flex-1 min-w-0">
            <div className="flex flex-col items-center gap-1 flex-1">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300
                ${done ? `bg-gradient-to-br ${m.color} shadow-md` : 'bg-slate-100'}`}>
                <m.icon className={`w-3.5 h-3.5 ${done ? 'text-white' : 'text-slate-400'}`} />
              </div>
              <span className={`text-[10px] font-medium capitalize text-center leading-tight ${done ? m.text : 'text-slate-400'}`}>{s}</span>
            </div>
            {i < STATUS_TIMELINE.length - 1 && (
              <div className={`h-0.5 flex-1 mx-1 rounded-full transition-all duration-300 ${i < idx ? `bg-gradient-to-r ${m.color}` : 'bg-slate-100'}`} />
            )}
          </div>
        )
      })}
    </div>
  )
}

export default function AdminOrders() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('')
  const [dateRange, setDateRange] = useState('30') // days; 0 = all
  const [amountMin, setAmountMin] = useState('')
  const [amountMax, setAmountMax] = useState('')

  const [selected, setSelected] = useState(null)
  const [updating, setUpdating] = useState(false)
  const [newStatus, setNewStatus] = useState('')
  const [tracking, setTracking] = useState('')

  // Manual Order Modal State
  const [showManualOrder, setShowManualOrder] = useState(false)
  const [manualOrderStep, setManualOrderStep] = useState(1)
  const [manualOrderData, setManualOrderData] = useState({
    // Step 1: Order & Laptop Details
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    laptopBrand: '',
    laptopModel: '',
    laptopSerial: '',
    issueDescription: '',
    serviceType: 'repair',
    amount: '',
    paymentMethod: 'cash on delivery',
    // Step 2: Dispatch Details
    dispatchToName: '',
    dispatchToPhone: '',
    dispatchToAddress: '',
    dispatchToCity: '',
    dispatchToState: '',
    dispatchToPincode: '',
    dispatchFromName: 'Ozone Lapcare',
    dispatchFromPhone: '8962872285',
    dispatchFromAddress: 'Silver Mall',
    dispatchFromCity: 'Indore',
    dispatchFromState: '',
    dispatchFromPincode: '',
    courierPartner: '',
    trackingNumber: '',
    dispatchNotes: '',
  })
  const [manualOrderErrors, setManualOrderErrors] = useState({})
  const [creatingOrder, setCreatingOrder] = useState(false)
  const [createdOrder, setCreatedOrder] = useState(null)

  // Edit Order Modal State
  const [editingOrder, setEditingOrder] = useState(null)
  const [editFormData, setEditFormData] = useState({})
  const [editErrors, setEditErrors] = useState({})
  const [updatingOrder, setUpdatingOrder] = useState(false)

  // Debounced search (smooth UX for large tables)
  const [debouncedSearch, setDebouncedSearch] = useState(search)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(t)
  }, [search])


  const { data, isLoading } = useQuery({
    queryKey: ['admin-orders', page, status],
    queryFn: () => orderAPI.getAll({ page, limit: 12, status }).then(r => r.data)
  })

  const allOrders = data?.data || []
  const pagination = data?.pagination

  const orders = useMemo(() => {
    let res = allOrders

    // Client-side filters refine results on the current fetched page.
    if (paymentMethod) res = res.filter(o => (o.paymentMethod || '').toLowerCase() === paymentMethod.toLowerCase())

    if (dateRange && dateRange !== '0') {
      const days = Number(dateRange)
      if (Number.isFinite(days) && days > 0) {
        const cutoff = Date.now() - days * 24 * 60 * 60 * 1000
        res = res.filter(o => {
          const t = new Date(o.createdAt).getTime()
          return Number.isFinite(t) && t >= cutoff
        })
      }
    }

    const min = amountMin === '' ? null : Number(amountMin)
    const max = amountMax === '' ? null : Number(amountMax)
    if (min !== null && Number.isFinite(min)) res = res.filter(o => Number(o.total) >= min)
    if (max !== null && Number.isFinite(max)) res = res.filter(o => Number(o.total) <= max)

    if (debouncedSearch.trim()) {
      const q = debouncedSearch.toLowerCase()
      res = res.filter(o =>
        o.orderNumber?.toLowerCase().includes(q) ||
        o.user?.name?.toLowerCase().includes(q) ||
        o.user?.email?.toLowerCase().includes(q) ||
        (o.trackingNumber || '').toLowerCase().includes(q)
      )
    }

    return res
  }, [allOrders, debouncedSearch, paymentMethod, dateRange, amountMin, amountMax])


  // Derive stat counts from current page data (best effort without extra API)
  const statCounts = useMemo(() => {
    // total is global from server; other counts are best-effort for the current fetched page
    return {
      total: pagination?.total || 0,
      pending: allOrders.filter(o => o.status === 'pending').length,
      shipped: allOrders.filter(o => o.status === 'shipped').length,
      delivered: allOrders.filter(o => o.status === 'delivered').length,
    }
  }, [allOrders, pagination])

  const handleUpdateStatus = async () => {
    if (!newStatus || !selected) return
    setUpdating(true)
    try {
      await orderAPI.updateStatus(selected.id, { status: newStatus, trackingNumber: tracking })
      qc.invalidateQueries(['admin-orders'])
      toast.success('Order status updated!')
      setSelected(null)
    } catch { toast.error('Update failed') } finally { setUpdating(false) }
  }

  const openOrder = o => { setSelected(o); setNewStatus(o.status); setTracking(o.trackingNumber || '') }

  // Manual Order Functions
  const validateStep1 = () => {
    const errors = {}
    if (!manualOrderData.customerName.trim()) errors.customerName = 'Customer name is required'
    if (!manualOrderData.customerEmail.trim()) errors.customerEmail = 'Customer email is required'
    else if (!/\S+@\S+\.\S+/.test(manualOrderData.customerEmail)) errors.customerEmail = 'Invalid email format'
    if (!manualOrderData.customerPhone.trim()) errors.customerPhone = 'Customer phone is required'
    else if (!/^\d{10}$/.test(manualOrderData.customerPhone.replace(/\D/g, ''))) errors.customerPhone = 'Enter valid 10-digit phone'
    if (!manualOrderData.laptopBrand.trim()) errors.laptopBrand = 'Laptop brand is required'
    if (!manualOrderData.laptopModel.trim()) errors.laptopModel = 'Laptop model is required'
    if (!manualOrderData.laptopSerial.trim()) errors.laptopSerial = 'Serial number is required'
    if (!manualOrderData.amount || Number(manualOrderData.amount) <= 0) errors.amount = 'Valid amount is required'
    setManualOrderErrors(errors)
    return Object.keys(errors).length === 0
  }

  const validateStep2 = () => {
    const errors = {}
    if (!manualOrderData.dispatchToName.trim()) errors.dispatchToName = 'Recipient name is required'
    if (!manualOrderData.dispatchToPhone.trim()) errors.dispatchToPhone = 'Recipient phone is required'
    else if (!/^\d{10}$/.test(manualOrderData.dispatchToPhone.replace(/\D/g, ''))) errors.dispatchToPhone = 'Enter valid 10-digit phone'
    if (!manualOrderData.dispatchToAddress.trim()) errors.dispatchToAddress = 'Address is required'
    if (!manualOrderData.dispatchToCity.trim()) errors.dispatchToCity = 'City is required'
    if (!manualOrderData.dispatchToState.trim()) errors.dispatchToState = 'State is required'
    if (!manualOrderData.dispatchToPincode.trim()) errors.dispatchToPincode = 'Pincode is required'
    else if (!/^\d{6}$/.test(manualOrderData.dispatchToPincode)) errors.dispatchToPincode = 'Enter valid 6-digit pincode'
    setManualOrderErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleManualOrderInput = (field, value) => {
    setManualOrderData(prev => ({ ...prev, [field]: value }))
    if (manualOrderErrors[field]) {
      setManualOrderErrors(prev => ({ ...prev, [field]: '' }))
    }
  }

  const nextStep = () => {
    if (manualOrderStep === 1 && validateStep1()) {
      setManualOrderStep(2)
    } else if (manualOrderStep === 2 && validateStep2()) {
      createManualOrder()
    }
  }

  const prevStep = () => {
    if (manualOrderStep > 1) setManualOrderStep(prev => prev - 1)
  }

  const createManualOrder = async () => {
    setCreatingOrder(true)
    try {
      const orderData = {
        customerName: manualOrderData.customerName,
        customerEmail: manualOrderData.customerEmail,
        customerPhone: manualOrderData.customerPhone,
        laptopDetails: {
          brand: manualOrderData.laptopBrand,
          model: manualOrderData.laptopModel,
          serialNumber: manualOrderData.laptopSerial,
          issueDescription: manualOrderData.issueDescription,
        },
        serviceType: manualOrderData.serviceType,
        amount: Number(manualOrderData.amount),
        paymentMethod: manualOrderData.paymentMethod,
        dispatchDetails: {
          to: {
            name: manualOrderData.dispatchToName,
            phone: manualOrderData.dispatchToPhone,
            address: manualOrderData.dispatchToAddress,
            city: manualOrderData.dispatchToCity,
            state: manualOrderData.dispatchToState,
            pincode: manualOrderData.dispatchToPincode,
          },
          from: {
            name: manualOrderData.dispatchFromName,
            phone: manualOrderData.dispatchFromPhone,
            address: manualOrderData.dispatchFromAddress,
            city: manualOrderData.dispatchFromCity,
            state: manualOrderData.dispatchFromState,
            pincode: manualOrderData.dispatchFromPincode,
          },
          courierPartner: manualOrderData.courierPartner,
          trackingNumber: manualOrderData.trackingNumber,
          notes: manualOrderData.dispatchNotes,
        },
        status: 'pending',
        isManualOrder: true,
      }

      const res = await orderAPI.createManual(orderData)
      setCreatedOrder(res.data.data)
      toast.success('Manual order created successfully!')
      qc.invalidateQueries(['admin-orders'])
      setManualOrderStep(3) // Show success/print step
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create order')
    } finally {
      setCreatingOrder(false)
    }
  }

  const resetManualOrder = () => {
    setShowManualOrder(false)
    setManualOrderStep(1)
    setManualOrderData({
      customerName: '',
      customerEmail: '',
      customerPhone: '',
      laptopBrand: '',
      laptopModel: '',
      laptopSerial: '',
      issueDescription: '',
      serviceType: 'repair',
      amount: '',
      paymentMethod: 'cash on delivery',
      dispatchToName: '',
      dispatchToPhone: '',
      dispatchToAddress: '',
      dispatchToCity: '',
      dispatchToState: '',
      dispatchToPincode: '',
      dispatchFromName: 'Ozone Lapcare',
      dispatchFromPhone: '8962872285',
      dispatchFromAddress: 'Silver Mall',
      dispatchFromCity: 'Indore',
      dispatchFromState: '',
      dispatchFromPincode: '',
      courierPartner: '',
      trackingNumber: '',
      dispatchNotes: '',
    })
    setManualOrderErrors({})
    setCreatedOrder(null)
  }

  const printOrder = (order) => {
    const printWindow = window.open('', '_blank')
    if (!printWindow) {
      toast.error('Please allow pop-ups to print the dispatch slip')
      return
    }

    const dispatchDetails = order.dispatchDetails || {}
    const to = { ...(order.shippingAddress || {}), ...(dispatchDetails.to || {}) }
    const from = dispatchDetails.from || {}
    const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[char])
    const addressLine = [
      to.address || [to.line1, to.line2].filter(Boolean).join(', '),
      [to.city, to.state, to.pincode].filter(Boolean).join(', '),
    ].filter(Boolean).map(escapeHtml)
    const fromAddressLine = [
      from.address || 'Silver Mall',
      from.city || 'Indore',
      from.state,
      from.pincode,
    ].filter(Boolean).map(escapeHtml).join(', ')
    const logoUrl = new URL(logo, window.location.href).href
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <title>Order #${escapeHtml(order.orderNumber)} - Dispatch Slip</title>
        <style>
          @page { size: A4 landscape; margin: 0; }
          * { box-sizing: border-box; }
          html, body { width: 297mm; height: 210mm; margin: 0; }
          body { font-family: Arial, sans-serif; color: #52697a; }
          .sheet { position: relative; width: 297mm; height: 210mm; overflow: hidden; }
          .logo { position: absolute; top: 9.5%; right: 7%; width: 37%; height: auto; }
          .recipient, .sender { position: absolute; font-size: 17pt; line-height: 1.28; }
          .recipient { top: 19%; left: 7.7%; max-width: 52%; }
          .sender { top: 61.5%; right: 11.5%; max-width: 44%; }
          .label { margin-bottom: 0.1em; }
          .name { font-weight: 700; }
          .address { margin-top: 0.12em; }
          @media print {
            html, body, .sheet { width: 297mm; height: 210mm; }
            body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          }
        </style>
      </head>
      <body>
        <main class="sheet">
          <img class="logo" src="${logoUrl}" alt="Ozone Lapcare">
          <section class="recipient">
            <div class="label">To,</div>
            <div class="name">${escapeHtml(to.name || order.customerName || '-')}</div>
            ${addressLine.map(line => `<div class="address">${line}</div>`).join('')}
            <div class="address">Contact - ${escapeHtml(to.phone || order.customerPhone || '-')}</div>
          </section>
          <section class="sender">
            <div class="label">From,</div>
            <div class="name">${escapeHtml(from.name || 'OZONE Lapcare')}</div>
            <div class="address">${fromAddressLine}</div>
            <div class="address">Contact - ${escapeHtml(from.phone || '8962872285')}</div>
            <div class="address">www.ozonelapcare.com</div>
          </section>
        </main>
        <script>
          window.onload = function() { window.print(); }
        </script>
      </body>
      </html>
    `)
    printWindow.document.close()
  }

  // Edit Order Functions
  const openEditOrder = (order) => {
    setEditingOrder(order)
    setEditFormData({
      customerName: order.customerName || '',
      customerEmail: order.customerEmail || '',
      customerPhone: order.customerPhone || '',
      laptopBrand: order.laptopDetails?.brand || '',
      laptopModel: order.laptopDetails?.model || '',
      laptopSerial: order.laptopDetails?.serialNumber || '',
      issueDescription: order.laptopDetails?.issueDescription || '',
      serviceType: order.serviceType || 'repair',
      amount: order.total || order.amount || '',
      paymentMethod: order.paymentMethod || 'cash on delivery',
      status: order.status || 'pending',
      trackingNumber: order.trackingNumber || '',
      dispatchToName: order.dispatchDetails?.to?.name || '',
      dispatchToPhone: order.dispatchDetails?.to?.phone || '',
      dispatchToAddress: order.dispatchDetails?.to?.address || '',
      dispatchToCity: order.dispatchDetails?.to?.city || '',
      dispatchToState: order.dispatchDetails?.to?.state || '',
      dispatchToPincode: order.dispatchDetails?.to?.pincode || '',
      courierPartner: order.dispatchDetails?.courierPartner || '',
      dispatchNotes: order.dispatchDetails?.notes || '',
    })
    setEditErrors({})
  }

  const validateEditForm = () => {
    const errors = {}
    if (!editFormData.customerName.trim()) errors.customerName = 'Customer name is required'
    if (!editFormData.customerEmail.trim()) errors.customerEmail = 'Customer email is required'
    else if (!/\S+@\S+\.\S+/.test(editFormData.customerEmail)) errors.customerEmail = 'Invalid email format'
    if (!editFormData.customerPhone.trim()) errors.customerPhone = 'Customer phone is required'
    else if (!/^\d{10}$/.test(editFormData.customerPhone.replace(/\D/g, ''))) errors.customerPhone = 'Enter valid 10-digit phone'
    if (!editFormData.laptopBrand.trim()) errors.laptopBrand = 'Laptop brand is required'
    if (!editFormData.laptopModel.trim()) errors.laptopModel = 'Laptop model is required'
    if (!editFormData.laptopSerial.trim()) errors.laptopSerial = 'Serial number is required'
    if (!editFormData.amount || Number(editFormData.amount) <= 0) errors.amount = 'Valid amount is required'
    if (!editFormData.dispatchToName.trim()) errors.dispatchToName = 'Recipient name is required'
    if (!editFormData.dispatchToPhone.trim()) errors.dispatchToPhone = 'Recipient phone is required'
    else if (!/^\d{10}$/.test(editFormData.dispatchToPhone.replace(/\D/g, ''))) errors.dispatchToPhone = 'Enter valid 10-digit phone'
    if (!editFormData.dispatchToAddress.trim()) errors.dispatchToAddress = 'Address is required'
    if (!editFormData.dispatchToCity.trim()) errors.dispatchToCity = 'City is required'
    if (!editFormData.dispatchToState.trim()) errors.dispatchToState = 'State is required'
    if (!editFormData.dispatchToPincode.trim()) errors.dispatchToPincode = 'Pincode is required'
    else if (!/^\d{6}$/.test(editFormData.dispatchToPincode)) errors.dispatchToPincode = 'Enter valid 6-digit pincode'
    setEditErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleEditInput = (field, value) => {
    setEditFormData(prev => ({ ...prev, [field]: value }))
    if (editErrors[field]) {
      setEditErrors(prev => ({ ...prev, [field]: '' }))
    }
  }

  const saveEditOrder = async () => {
    if (!validateEditForm()) return
    setUpdatingOrder(true)
    try {
      const updateData = {
        customerName: editFormData.customerName,
        customerEmail: editFormData.customerEmail,
        customerPhone: editFormData.customerPhone,
        laptopDetails: {
          brand: editFormData.laptopBrand,
          model: editFormData.laptopModel,
          serialNumber: editFormData.laptopSerial,
          issueDescription: editFormData.issueDescription,
        },
        serviceType: editFormData.serviceType,
        amount: Number(editFormData.amount),
        paymentMethod: editFormData.paymentMethod,
        status: editFormData.status,
        trackingNumber: editFormData.trackingNumber,
        dispatchDetails: {
          to: {
            name: editFormData.dispatchToName,
            phone: editFormData.dispatchToPhone,
            address: editFormData.dispatchToAddress,
            city: editFormData.dispatchToCity,
            state: editFormData.dispatchToState,
            pincode: editFormData.dispatchToPincode,
          },
          courierPartner: editFormData.courierPartner,
          notes: editFormData.dispatchNotes,
        },
      }

      await orderAPI.update(editingOrder.id, updateData)
      qc.invalidateQueries(['admin-orders'])
      toast.success('Order updated successfully!')
      setEditingOrder(null)
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update order')
    } finally {
      setUpdatingOrder(false)
    }
  }

  const pageNums = useMemo(() => {
    if (!pagination?.pages) return []
    const total = pagination.pages
    const cur = page
    const delta = 1
    const range = []
    for (let i = Math.max(2, cur - delta); i <= Math.min(total - 1, cur + delta); i++) range.push(i)
    if (cur - delta > 2) range.unshift('...')
    if (cur + delta < total - 1) range.push('...')
    if (total > 1) { range.unshift(1); range.push(total) }
    else range.unshift(1)
    return range
  }, [pagination, page])

  return (
    <>
      <Helmet><title>Orders – Admin | Ozone Lapcare</title></Helmet>
      <div className="space-y-6">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-[#111827] flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg">
                <FiShoppingBag className="w-4 h-4 text-white" />
              </span>
              Orders
            </h1>
            <p className="text-[#64748B] text-sm mt-1">{pagination?.total || 0} total orders across all time</p>
          </div>
          <Button onClick={() => setShowManualOrder(true)} className="w-full sm:w-auto" size="md">
            <FiPlus className="w-4 h-4 mr-2" />
            Add Manual Order
          </Button>
        </motion.div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard icon={FiShoppingBag} label="Total Orders"    value={statCounts.total}     gradient="from-blue-500 to-cyan-500"     delay={0} />
          <StatCard icon={FiClock}       label="Pending"         value={statCounts.pending}   gradient="from-amber-400 to-orange-400"  delay={0.05} />
          <StatCard icon={FiTruck}       label="Shipped"         value={statCounts.shipped}   gradient="from-indigo-500 to-blue-500"   delay={0.1} />
          <StatCard icon={FiCheckCircle} label="Delivered"       value={statCounts.delivered} gradient="from-emerald-500 to-teal-500"  delay={0.15} />
        </div>

        {/* Filters Row */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
          className="glass-card p-4 flex flex-col gap-3">

          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <p className="text-sm font-black text-[#111827]">Filters</p>
              <p className="text-xs text-[#64748B] mt-0.5">Status is server-side. Other filters refine results on the current page.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setStatus('')
                  setSearch('')
                  setPaymentMethod('')
                  setDateRange('30')
                  setAmountMin('')
                  setAmountMax('')
                  setPage(1)
                }}
                className="premium-button-ghost text-xs px-3 py-2"
              >
                Reset
              </button>
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8] pointer-events-none" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by order #, customer name or email…"
              className="premium-input pl-10 text-sm"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#64748B] cursor-pointer">
                <FiX className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Advanced Filters */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-2">Payment</p>
              <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} className="premium-input text-sm cursor-pointer">
                <option value="">All methods</option>
                <option value="cash on delivery">Cash on delivery</option>
                <option value="card">Card</option>
                <option value="online">Online</option>
              </select>
            </div>

            <div>
              <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-2">Date</p>
              <select value={dateRange} onChange={e => setDateRange(e.target.value)} className="premium-input text-sm cursor-pointer">
                <option value="0">All time</option>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="90">Last 90 days</option>
              </select>
            </div>

            <div>
              <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-2">Amount min</p>
              <input
                value={amountMin}
                onChange={e => setAmountMin(e.target.value)}
                placeholder="0"
                className="premium-input text-sm"
              />
            </div>

            <div>
              <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-2">Amount max</p>
              <input
                value={amountMax}
                onChange={e => setAmountMax(e.target.value)}
                placeholder="5000"
                className="premium-input text-sm"
              />
            </div>
          </div>

          {/* Status Pills */}
          <div className="flex items-center gap-2 flex-wrap">

            <button
              onClick={() => { setStatus(''); setPage(1) }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer
                ${status === '' ? 'bg-gradient-to-r from-primary to-secondary text-white shadow-md scale-105' : 'bg-slate-100 text-slate-600 hover:scale-105'}`}
            >
              All
            </button>
            {statuses.map(s => (
              <StatusPill key={s} s={s} active={status === s} onClick={() => { setStatus(s); setPage(1) }} />
            ))}
          </div>
        </motion.div>

        {/* Table */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
          className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="premium-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th className="text-right pr-4">Action</th>
                </tr>
              </thead>
              <tbody>
                {isLoading
                  ? [...Array(8)].map((_, i) => <TableRowSkeleton key={i} cols={7} />)
                  : orders.length === 0
                    ? (
                      <tr>
                        <td colSpan={7} className="text-center py-16">
                          <div className="flex flex-col items-center gap-3 text-[#94a3b8]">
                            <FiShoppingBag className="w-10 h-10 opacity-30" />
                            <p className="text-sm font-medium">No orders found</p>
                          </div>
                        </td>
                      </tr>
                    )
                    : orders.map((o, i) => {
                      const m = statusMeta[o.status] || {}
                      return (
                        <motion.tr key={o.id}
                          initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }}
                          className="group">
                          <td>
                            <span className="font-black text-primary text-sm tracking-tight">#{o.orderNumber}</span>
                          </td>
                          <td>
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center shrink-0">
                                <span className="text-[10px] font-black text-primary">{o.user?.name?.[0]?.toUpperCase() || '?'}</span>
                              </div>
                              <div>
                                <p className="font-semibold text-sm text-[#111827]">{o.user?.name}</p>
                                <p className="text-[11px] text-[#94a3b8]">{o.user?.email}</p>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
                              <FiCalendar className="w-3 h-3 shrink-0" />
                              {formatDate(o.createdAt)}
                            </div>
                          </td>
                          <td className="font-black text-[#111827]">{formatPrice(o.total)}</td>
                          <td>
                            <div className="flex items-center gap-1.5">
                              <FiCreditCard className="w-3 h-3 text-[#94a3b8]" />
                              <span className="uppercase text-[11px] font-bold text-[#64748B] tracking-wide">{o.paymentMethod}</span>
                            </div>
                          </td>
                          <td>
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold capitalize ring-1 ${m.bg} ${m.text} ${m.ring}`}>
                              {m.icon && <m.icon className="w-3 h-3" />}
                              {o.status}
                            </span>
                          </td>
                          <td className="text-right pr-4">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => printOrder(o)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/60 hover:bg-gradient-to-r hover:from-emerald-500 hover:to-teal-500 text-[#64748B] hover:text-white text-xs font-semibold border border-white/40 hover:border-transparent shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer"
                                title="Print Dispatch Slip"
                              >
                                <FiPrinter className="w-3.5 h-3.5" />
                                Print
                              </button>
                              <button
                                onClick={() => openEditOrder(o)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/60 hover:bg-gradient-to-r hover:from-violet-500 hover:to-purple-500 text-[#64748B] hover:text-white text-xs font-semibold border border-white/40 hover:border-transparent shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer"
                                title="Edit Order"
                              >
                                <FiEdit className="w-3.5 h-3.5" />
                                Edit
                              </button>
                              <button
                                onClick={() => openOrder(o)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/60 hover:bg-gradient-to-r hover:from-primary hover:to-secondary text-[#64748B] hover:text-white text-xs font-semibold border border-white/40 hover:border-transparent shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer"
                              >
                                <FiEye className="w-3.5 h-3.5" />
                                View
                              </button>
                            </div>
                          </td>
                        </motion.tr>
                      )
                    })
                }
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination?.pages > 1 && (
            <div className="flex items-center justify-between px-5 py-4 border-t border-white/20">
              <span className="text-xs text-[#94a3b8]">
                Showing page <span className="font-semibold text-[#64748B]">{page}</span> of <span className="font-semibold text-[#64748B]">{pagination.pages}</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="w-8 h-8 rounded-xl bg-white/60 hover:bg-white border border-white/40 flex items-center justify-center text-[#64748B] hover:text-primary disabled:opacity-30 transition-all cursor-pointer"
                >
                  <FiChevronLeft className="w-4 h-4" />
                </button>

                {pageNums.map((n, i) =>
                  n === '...'
                    ? <span key={`dot-${i}`} className="w-8 text-center text-xs text-[#94a3b8]">…</span>
                    : (
                      <button key={n} onClick={() => setPage(n)}
                        className={`w-8 h-8 rounded-xl text-xs font-bold transition-all cursor-pointer
                          ${page === n
                            ? 'bg-gradient-to-br from-primary to-secondary text-white shadow-md'
                            : 'bg-white/60 hover:bg-white border border-white/40 text-[#64748B] hover:text-primary'}`}>
                        {n}
                      </button>
                    )
                )}

                <button
                  onClick={() => setPage(p => Math.min(pagination.pages, p + 1))}
                  disabled={page === pagination.pages}
                  className="w-8 h-8 rounded-xl bg-white/60 hover:bg-white border border-white/40 flex items-center justify-center text-[#64748B] hover:text-primary disabled:opacity-30 transition-all cursor-pointer"
                >
                  <FiChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>

{/* Order Detail Modal */}
      <AnimatePresence>
        {selected && (
          <motion.div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={e => e.target === e.currentTarget && setSelected(null)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 24 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 24 }}
              className="glass-modal w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between px-6 py-5 border-b border-white/20"
                style={{ background: 'linear-gradient(135deg, rgba(40,117,183,0.06), rgba(43,183,178,0.06))' }}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg">
                    <FiHash className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h2 className="text-lg font-black text-[#111827]">Order #{selected.orderNumber}</h2>
                    <p className="text-xs text-[#64748B] flex items-center gap-1">
                      <FiCalendar className="w-3 h-3" /> {formatDate(selected.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => printOrder(selected)}
                    className="w-9 h-9 rounded-xl hover:bg-white/50 flex items-center justify-center text-[#64748B] hover:text-emerald-600 transition-all cursor-pointer"
                    title="Print Dispatch Slip"
                  >
                    <FiPrinter className="w-5 h-5" />
                  </button>
                  <button onClick={() => setSelected(null)}
                    className="w-9 h-9 rounded-xl hover:bg-white/50 flex items-center justify-center text-[#64748B] hover:text-[#111827] transition-all cursor-pointer">
                    <FiX className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-6 space-y-5">

                {/* Status Timeline */}
                <div className="p-4 rounded-2xl bg-white/40 border border-white/30">
                  <p className="text-xs font-semibold text-[#64748B] uppercase tracking-wider mb-3">Order Progress</p>
                  <OrderTimeline currentStatus={selected.status} />
                  {(selected.status === 'cancelled' || selected.status === 'returned') && (
                    <div className="mt-2 flex items-center gap-2 text-red-600 text-xs font-semibold bg-red-50 px-3 py-2 rounded-xl">
                      <FiXCircle className="w-3.5 h-3.5" />
                      This order was {selected.status}
                    </div>
                  )}
                </div>

                {/* Customer & Address */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-white/40 border border-white/30 space-y-1.5">
                    <p className="text-xs font-semibold text-[#64748B] uppercase tracking-wider flex items-center gap-1.5 mb-2">
                      <FiUser className="w-3.5 h-3.5" /> Customer
                    </p>
                    <p className="font-bold text-[#111827] text-sm">{selected.user?.name}</p>
                    <p className="text-xs text-[#64748B]">{selected.user?.email}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-white/40 border border-white/30 space-y-1.5">
                    <p className="text-xs font-semibold text-[#64748B] uppercase tracking-wider flex items-center gap-1.5 mb-2">
                      <FiMapPin className="w-3.5 h-3.5" /> Shipping
                    </p>
                    {selected.shippingAddress ? (
                      <p className="text-sm font-medium text-[#111827] leading-relaxed">
                        {selected.shippingAddress.name}<br />
                        {selected.shippingAddress.line1}, {selected.shippingAddress.city}<br />
                        <span className="text-[#64748B]">{selected.shippingAddress.phone}</span>
                      </p>
                    ) : <p className="text-xs text-[#94a3b8]">No address provided</p>}
                  </div>
                </div>

                {/* Items */}
                <div>
                  <p className="text-xs font-semibold text-[#64748B] uppercase tracking-wider mb-3">Order Items</p>
                  <div className="space-y-2">
                    {selected.items?.map(item => (
                      <div key={item.id} className="flex items-center gap-3 p-3 rounded-2xl bg-white/50 border border-white/30 hover:bg-white/70 transition-all">
                        <img
                          src={item.productImage || 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=60'}
                          alt="" className="w-11 h-11 rounded-xl object-cover shrink-0 shadow-sm"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[#111827] truncate">{item.productName}</p>
                          <p className="text-xs text-[#64748B]">Qty: {item.quantity} × {formatPrice(item.price)}</p>
                        </div>
                        <p className="font-black text-sm text-[#111827] shrink-0">{formatPrice(item.total)}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Update Status */}
                <div className="p-4 rounded-2xl border border-white/30 space-y-3"
                  style={{ background: 'linear-gradient(135deg, rgba(40,117,183,0.04), rgba(43,183,178,0.04))' }}>
                  <p className="font-bold text-[#111827] flex items-center gap-2 text-sm">
                    <FiTruck className="w-4 h-4 text-primary" /> Update Order Status
                  </p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <select value={newStatus} onChange={e => setNewStatus(e.target.value)} className="premium-input text-sm">
                      {statuses.map(s => <option key={s} value={s} className="capitalize">{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                    </select>
                    <input value={tracking} onChange={e => setTracking(e.target.value)}
                      placeholder="Tracking number (optional)" className="premium-input text-sm" />
                  </div>
                  <div className="flex items-center gap-3">
                    <Button onClick={handleUpdateStatus} loading={updating} size="sm">Update Status</Button>
                    <button onClick={() => setSelected(null)} className="premium-button-ghost text-sm px-4 py-2">Cancel</button>
                  </div>
                </div>

                {/* Total Summary */}
                <div className="flex justify-between items-center pt-4 border-t border-white/20">
                  <div className="flex items-center gap-1.5 text-sm text-[#64748B]">
                    <FiCreditCard className="w-4 h-4" />
                    <span className="uppercase font-bold tracking-wide text-xs">{selected.paymentMethod}</span>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-[#94a3b8]">Order Total</p>
                    <p className="text-2xl font-black gradient-text">{formatPrice(selected.total)}</p>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Manual Order Modal */}
      <AnimatePresence>
        {showManualOrder && (
          <motion.div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={e => e.target === e.currentTarget && manualOrderStep === 1 && setShowManualOrder(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 24 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 24 }}
              className="glass-modal w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between px-6 py-5 border-b border-white/20"
                style={{ background: 'linear-gradient(135deg, rgba(40,117,183,0.06), rgba(43,183,178,0.06))' }}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-lg">
                    <FiPlus className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h2 className="text-lg font-black text-[#111827]">Add Manual Order</h2>
                    <p className="text-xs text-[#64748B]">Step {manualOrderStep} of {manualOrderStep === 3 ? 2 : 2}</p>
                  </div>
                </div>
                <button onClick={() => manualOrderStep === 1 ? setShowManualOrder(false) : prevStep()}
                  className="w-9 h-9 rounded-xl hover:bg-white/50 flex items-center justify-center text-[#64748B] hover:text-[#111827] transition-all cursor-pointer">
                  <FiX className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-5">

                {/* Progress Steps */}
                <div className="flex items-center justify-center gap-2 mb-4">
                  <div className={`flex items-center gap-2 ${manualOrderStep >= 1 ? 'text-emerald-600' : 'text-slate-400'}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${manualOrderStep >= 1 ? 'bg-emerald-100' : 'bg-slate-100'}`}>
                      {manualOrderStep >= 1 ? <FiCheck className="w-4 h-4" /> : <span>1</span>}
                    </div>
                    <span className="text-xs font-semibold hidden sm:block">Order & Laptop</span>
                  </div>
                  <div className={`w-16 h-0.5 rounded-full ${manualOrderStep >= 2 ? 'bg-emerald-200' : 'bg-slate-200'}`} />
                  <div className={`flex items-center gap-2 ${manualOrderStep >= 2 ? 'text-emerald-600' : 'text-slate-400'}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${manualOrderStep >= 2 ? 'bg-emerald-100' : 'bg-slate-100'}`}>
                      {manualOrderStep >= 2 ? <FiCheck className="w-4 h-4" /> : <span>2</span>}
                    </div>
                    <span className="text-xs font-semibold hidden sm:block">Dispatch Details</span>
                  </div>
                  {manualOrderStep === 3 && (
                    <>
                      <div className="w-16 h-0.5 rounded-full bg-emerald-200" />
                      <div className="flex items-center gap-2 text-emerald-600">
                        <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-sm font-bold">
                          <FiCheck className="w-4 h-4" />
                        </div>
                        <span className="text-xs font-semibold hidden sm:block">Complete</span>
                      </div>
                    </>
                  )}
                </div>

                {/* Step 1: Order & Laptop Details */}
                {manualOrderStep === 1 && (
                  <div className="space-y-4">
                    <h3 className="font-bold text-[#111827] flex items-center gap-2">
                      <FiCpu className="w-5 h-5 text-primary" /> Customer & Laptop Details
                    </h3>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">Customer Name *</label>
                        <input
                          value={manualOrderData.customerName}
                          onChange={e => handleManualOrderInput('customerName', e.target.value)}
                          className={`premium-input text-sm ${manualOrderErrors.customerName ? 'border-red-300 focus:border-red-500' : ''}`}
                          placeholder="John Doe"
                        />
                        {manualOrderErrors.customerName && <p className="text-xs text-red-500 mt-1">{manualOrderErrors.customerName}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">Customer Email *</label>
                        <input
                          value={manualOrderData.customerEmail}
                          onChange={e => handleManualOrderInput('customerEmail', e.target.value)}
                          type="email"
                          className={`premium-input text-sm ${manualOrderErrors.customerEmail ? 'border-red-300 focus:border-red-500' : ''}`}
                          placeholder="john@example.com"
                        />
                        {manualOrderErrors.customerEmail && <p className="text-xs text-red-500 mt-1">{manualOrderErrors.customerEmail}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">Customer Phone *</label>
                        <input
                          value={manualOrderData.customerPhone}
                          onChange={e => handleManualOrderInput('customerPhone', e.target.value)}
                          className={`premium-input text-sm ${manualOrderErrors.customerPhone ? 'border-red-300 focus:border-red-500' : ''}`}
                          placeholder="9876543210"
                          maxLength={10}
                        />
                        {manualOrderErrors.customerPhone && <p className="text-xs text-red-500 mt-1">{manualOrderErrors.customerPhone}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">Service Type</label>
                        <select
                          value={manualOrderData.serviceType}
                          onChange={e => handleManualOrderInput('serviceType', e.target.value)}
                          className="premium-input text-sm cursor-pointer"
                        >
                          <option value="repair">Repair</option>
                          <option value="service">Service</option>
                          <option value="parts">Parts Replacement</option>
                          <option value="diagnostic">Diagnostic</option>
                          <option value="new-laptop">New Laptop</option>
                          <option value="refurb-laptop">Refurb Laptop</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-white/20">
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">Laptop Brand *</label>
                        <input
                          value={manualOrderData.laptopBrand}
                          onChange={e => handleManualOrderInput('laptopBrand', e.target.value)}
                          className={`premium-input text-sm ${manualOrderErrors.laptopBrand ? 'border-red-300 focus:border-red-500' : ''}`}
                          placeholder="Dell, HP, Lenovo, MacBook..."
                        />
                        {manualOrderErrors.laptopBrand && <p className="text-xs text-red-500 mt-1">{manualOrderErrors.laptopBrand}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">Laptop Model *</label>
                        <input
                          value={manualOrderData.laptopModel}
                          onChange={e => handleManualOrderInput('laptopModel', e.target.value)}
                          className={`premium-input text-sm ${manualOrderErrors.laptopModel ? 'border-red-300 focus:border-red-500' : ''}`}
                          placeholder="Inspiron 15, Pavilion x360, ThinkPad X1..."
                        />
                        {manualOrderErrors.laptopModel && <p className="text-xs text-red-500 mt-1">{manualOrderErrors.laptopModel}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">Serial Number *</label>
                        <input
                          value={manualOrderData.laptopSerial}
                          onChange={e => handleManualOrderInput('laptopSerial', e.target.value)}
                          className={`premium-input text-sm ${manualOrderErrors.laptopSerial ? 'border-red-300 focus:border-red-500' : ''}`}
                          placeholder="SN123456789"
                        />
                        {manualOrderErrors.laptopSerial && <p className="text-xs text-red-500 mt-1">{manualOrderErrors.laptopSerial}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">Amount (₹) *</label>
                        <input
                          value={manualOrderData.amount}
                          onChange={e => handleManualOrderInput('amount', e.target.value)}
                          type="number"
                          min="1"
                          className={`premium-input text-sm ${manualOrderErrors.amount ? 'border-red-300 focus:border-red-500' : ''}`}
                          placeholder="2500"
                        />
                        {manualOrderErrors.amount && <p className="text-xs text-red-500 mt-1">{manualOrderErrors.amount}</p>}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">Issue Description</label>
                      <textarea
                        value={manualOrderData.issueDescription}
                        onChange={e => handleManualOrderInput('issueDescription', e.target.value)}
                        rows={3}
                        className="premium-input text-sm"
                        placeholder="Describe the issue with the laptop..."
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">Payment Method</label>
                      <select
                        value={manualOrderData.paymentMethod}
                        onChange={e => handleManualOrderInput('paymentMethod', e.target.value)}
                        className="premium-input text-sm cursor-pointer"
                      >
                        <option value="cash on delivery">Cash on Delivery</option>
                        <option value="card">Card</option>
                        <option value="online">Online Payment</option>
                        <option value="upi">UPI</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Step 2: Dispatch Details */}
                {manualOrderStep === 2 && (
                  <div className="space-y-4">
                    <h3 className="font-bold text-[#111827] flex items-center gap-2">
                      <FiTruck className="w-5 h-5 text-primary" /> Dispatch Details
                    </h3>

                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                      <p className="text-xs font-semibold text-amber-800 flex items-center gap-1.5">
                        <FiAlertCircle className="w-3.5 h-3.5" /> FROM (Sender - Ozone Lapcare)
                      </p>
                      <p className="text-sm text-amber-700 mt-1">These details will be printed on the dispatch slip. Update if needed.</p>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">From Name</label>
                        <input
                          value={manualOrderData.dispatchFromName}
                          onChange={e => handleManualOrderInput('dispatchFromName', e.target.value)}
                          className="premium-input text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">From Phone</label>
                        <input
                          value={manualOrderData.dispatchFromPhone}
                          onChange={e => handleManualOrderInput('dispatchFromPhone', e.target.value)}
                          className="premium-input text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">From Address</label>
                        <input
                          value={manualOrderData.dispatchFromAddress}
                          onChange={e => handleManualOrderInput('dispatchFromAddress', e.target.value)}
                          className="premium-input text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">From City</label>
                        <input
                          value={manualOrderData.dispatchFromCity}
                          onChange={e => handleManualOrderInput('dispatchFromCity', e.target.value)}
                          className="premium-input text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">From State</label>
                        <input
                          value={manualOrderData.dispatchFromState}
                          onChange={e => handleManualOrderInput('dispatchFromState', e.target.value)}
                          className="premium-input text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">From Pincode</label>
                        <input
                          value={manualOrderData.dispatchFromPincode}
                          onChange={e => handleManualOrderInput('dispatchFromPincode', e.target.value)}
                          className="premium-input text-sm"
                          maxLength={6}
                        />
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 mt-4">
                      <p className="text-xs font-semibold text-blue-800 flex items-center gap-1.5">
                        <FiMapPin className="w-3.5 h-3.5" /> TO (Recipient - Customer)
                      </p>
                      <p className="text-sm text-blue-700 mt-1">Enter the customer's delivery address for dispatch.</p>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">To Name *</label>
                        <input
                          value={manualOrderData.dispatchToName}
                          onChange={e => handleManualOrderInput('dispatchToName', e.target.value)}
                          className={`premium-input text-sm ${manualOrderErrors.dispatchToName ? 'border-red-300 focus:border-red-500' : ''}`}
                        />
                        {manualOrderErrors.dispatchToName && <p className="text-xs text-red-500 mt-1">{manualOrderErrors.dispatchToName}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">To Phone *</label>
                        <input
                          value={manualOrderData.dispatchToPhone}
                          onChange={e => handleManualOrderInput('dispatchToPhone', e.target.value)}
                          className={`premium-input text-sm ${manualOrderErrors.dispatchToPhone ? 'border-red-300 focus:border-red-500' : ''}`}
                          maxLength={10}
                        />
                        {manualOrderErrors.dispatchToPhone && <p className="text-xs text-red-500 mt-1">{manualOrderErrors.dispatchToPhone}</p>}
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">To Address *</label>
                        <textarea
                          value={manualOrderData.dispatchToAddress}
                          onChange={e => handleManualOrderInput('dispatchToAddress', e.target.value)}
                          rows={2}
                          className={`premium-input text-sm ${manualOrderErrors.dispatchToAddress ? 'border-red-300 focus:border-red-500' : ''}`}
                        />
                        {manualOrderErrors.dispatchToAddress && <p className="text-xs text-red-500 mt-1">{manualOrderErrors.dispatchToAddress}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">To City *</label>
                        <input
                          value={manualOrderData.dispatchToCity}
                          onChange={e => handleManualOrderInput('dispatchToCity', e.target.value)}
                          className={`premium-input text-sm ${manualOrderErrors.dispatchToCity ? 'border-red-300 focus:border-red-500' : ''}`}
                        />
                        {manualOrderErrors.dispatchToCity && <p className="text-xs text-red-500 mt-1">{manualOrderErrors.dispatchToCity}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">To State *</label>
                        <input
                          value={manualOrderData.dispatchToState}
                          onChange={e => handleManualOrderInput('dispatchToState', e.target.value)}
                          className={`premium-input text-sm ${manualOrderErrors.dispatchToState ? 'border-red-300 focus:border-red-500' : ''}`}
                        />
                        {manualOrderErrors.dispatchToState && <p className="text-xs text-red-500 mt-1">{manualOrderErrors.dispatchToState}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">To Pincode *</label>
                        <input
                          value={manualOrderData.dispatchToPincode}
                          onChange={e => handleManualOrderInput('dispatchToPincode', e.target.value)}
                          className={`premium-input text-sm ${manualOrderErrors.dispatchToPincode ? 'border-red-300 focus:border-red-500' : ''}`}
                          maxLength={6}
                        />
                        {manualOrderErrors.dispatchToPincode && <p className="text-xs text-red-500 mt-1">{manualOrderErrors.dispatchToPincode}</p>}
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-white/20">
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">Courier Partner</label>
                        <input
                          value={manualOrderData.courierPartner}
                          onChange={e => handleManualOrderInput('courierPartner', e.target.value)}
                          className="premium-input text-sm"
                          placeholder="Delhivery, BlueDart, Ekart, etc."
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#64748B] mb-1">Tracking Number</label>
                        <input
                          value={manualOrderData.trackingNumber}
                          onChange={e => handleManualOrderInput('trackingNumber', e.target.value)}
                          className="premium-input text-sm"
                          placeholder="Optional - can add later"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">Dispatch Notes</label>
                      <textarea
                        value={manualOrderData.dispatchNotes}
                        onChange={e => handleManualOrderInput('dispatchNotes', e.target.value)}
                        rows={2}
                        className="premium-input text-sm"
                        placeholder="Any special instructions for delivery..."
                      />
                    </div>
                  </div>
                )}

                {/* Step 3: Success & Print */}
                {manualOrderStep === 3 && createdOrder && (
                  <div className="space-y-4 text-center">
                    <div className="w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-4">
                      <FiCheckCircle className="w-10 h-10 text-emerald-600" />
                    </div>
                    <h3 className="text-xl font-black text-emerald-700">Order Created Successfully!</h3>
                    <p className="text-[#64748B]">Order <span className="font-bold text-primary">#{createdOrder.orderNumber}</span> has been created.</p>

                    <div className="p-4 rounded-xl bg-white/50 border border-white/30 text-left">
                      <div className="grid sm:grid-cols-2 gap-3 text-sm">
                        <div><span className="text-[#64748B]">Customer:</span> <span className="font-semibold ml-2">{createdOrder.customerName}</span></div>
                        <div><span className="text-[#64748B]">Laptop:</span> <span className="font-semibold ml-2">{createdOrder.laptopDetails?.brand} {createdOrder.laptopDetails?.model}</span></div>
                        <div><span className="text-[#64748B]">Serial:</span> <span className="font-semibold ml-2">{createdOrder.laptopDetails?.serialNumber}</span></div>
                        <div><span className="text-[#64748B]">Amount:</span> <span className="font-semibold ml-2">{formatPrice(createdOrder.total)}</span></div>
                        <div className="sm:col-span-2"><span className="text-[#64748B]">Dispatch To:</span> <span className="font-semibold ml-2">{createdOrder.dispatchDetails?.to?.name}, {createdOrder.dispatchDetails?.to?.city}</span></div>
                      </div>
                    </div>

                    <div className="flex items-center justify-center gap-3 pt-2">
                      <Button onClick={() => printOrder(createdOrder)} size="lg">
                        <FiPrinter className="w-4 h-4 mr-2" />
                        Print Dispatch Slip
                      </Button>
                      <Button onClick={() => { resetManualOrder(); setShowManualOrder(false); }} variant="outline" size="lg">
                        <FiX className="w-4 h-4 mr-2" />
                        Close
                      </Button>
                    </div>
                  </div>
                )}

                {/* Navigation Buttons */}
                {manualOrderStep < 3 && (
                  <div className="flex items-center justify-between pt-4 border-t border-white/20">
                    <button
                      onClick={prevStep}
                      disabled={manualOrderStep === 1}
                      className="premium-button-ghost px-4 py-2 flex items-center gap-2"
                    >
                      <FiArrowLeft className="w-4 h-4" />
                      Back
                    </button>
                    <Button
                      onClick={nextStep}
                      loading={creatingOrder}
                      className="flex items-center gap-2"
                    >
                      {manualOrderStep === 1 ? (
                        <>
                          Next
                          <FiArrowRight className="w-4 h-4" />
                        </>
                      ) : (
                        <>
                          Create Order
                          <FiCheck className="w-4 h-4" />
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Order Modal */}
      <AnimatePresence>
        {editingOrder && (
          <motion.div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={e => e.target === e.currentTarget && setEditingOrder(null)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 24 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 24 }}
              className="glass-modal w-full max-w-3xl max-h-[90vh] overflow-y-auto"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between px-6 py-5 border-b border-white/20"
                style={{ background: 'linear-gradient(135deg, rgba(139,92,246,0.06), rgba(168,85,247,0.06))' }}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-500 flex items-center justify-center shadow-lg">
                    <FiEdit className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h2 className="text-lg font-black text-[#111827]">Edit Order #{editingOrder.orderNumber}</h2>
                    <p className="text-xs text-[#64748B]">Modify order details and dispatch information</p>
                  </div>
                </div>
                <button onClick={() => setEditingOrder(null)}
                  className="w-9 h-9 rounded-xl hover:bg-white/50 flex items-center justify-center text-[#64748B] hover:text-[#111827] transition-all cursor-pointer">
                  <FiX className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-5">

                {/* Customer & Laptop Details */}
                <div className="space-y-4">
                  <h3 className="font-bold text-[#111827] flex items-center gap-2">
                    <FiUser className="w-5 h-5 text-primary" /> Customer & Laptop Details
                  </h3>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">Customer Name *</label>
                      <input
                        value={editFormData.customerName}
                        onChange={e => handleEditInput('customerName', e.target.value)}
                        className={`premium-input text-sm ${editErrors.customerName ? 'border-red-300 focus:border-red-500' : ''}`}
                      />
                      {editErrors.customerName && <p className="text-xs text-red-500 mt-1">{editErrors.customerName}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">Customer Email *</label>
                      <input
                        value={editFormData.customerEmail}
                        onChange={e => handleEditInput('customerEmail', e.target.value)}
                        type="email"
                        className={`premium-input text-sm ${editErrors.customerEmail ? 'border-red-300 focus:border-red-500' : ''}`}
                      />
                      {editErrors.customerEmail && <p className="text-xs text-red-500 mt-1">{editErrors.customerEmail}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">Customer Phone *</label>
                      <input
                        value={editFormData.customerPhone}
                        onChange={e => handleEditInput('customerPhone', e.target.value)}
                        className={`premium-input text-sm ${editErrors.customerPhone ? 'border-red-300 focus:border-red-500' : ''}`}
                        maxLength={10}
                      />
                      {editErrors.customerPhone && <p className="text-xs text-red-500 mt-1">{editErrors.customerPhone}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">Service Type</label>
                      <select
                        value={editFormData.serviceType}
                        onChange={e => handleEditInput('serviceType', e.target.value)}
                        className="premium-input text-sm cursor-pointer"
                      >
                        <option value="repair">Repair</option>
                        <option value="service">Service</option>
                        <option value="parts">Parts Replacement</option>
                        <option value="diagnostic">Diagnostic</option>
                        <option value="new-laptop">New Laptop</option>
                        <option value="refurb-laptop">Refurb Laptop</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-white/20">
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">Laptop Brand *</label>
                      <input
                        value={editFormData.laptopBrand}
                        onChange={e => handleEditInput('laptopBrand', e.target.value)}
                        className={`premium-input text-sm ${editErrors.laptopBrand ? 'border-red-300 focus:border-red-500' : ''}`}
                      />
                      {editErrors.laptopBrand && <p className="text-xs text-red-500 mt-1">{editErrors.laptopBrand}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">Laptop Model *</label>
                      <input
                        value={editFormData.laptopModel}
                        onChange={e => handleEditInput('laptopModel', e.target.value)}
                        className={`premium-input text-sm ${editErrors.laptopModel ? 'border-red-300 focus:border-red-500' : ''}`}
                      />
                      {editErrors.laptopModel && <p className="text-xs text-red-500 mt-1">{editErrors.laptopModel}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">Serial Number *</label>
                      <input
                        value={editFormData.laptopSerial}
                        onChange={e => handleEditInput('laptopSerial', e.target.value)}
                        className={`premium-input text-sm ${editErrors.laptopSerial ? 'border-red-300 focus:border-red-500' : ''}`}
                      />
                      {editErrors.laptopSerial && <p className="text-xs text-red-500 mt-1">{editErrors.laptopSerial}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">Amount (₹) *</label>
                      <input
                        value={editFormData.amount}
                        onChange={e => handleEditInput('amount', e.target.value)}
                        type="number"
                        min="1"
                        className={`premium-input text-sm ${editErrors.amount ? 'border-red-300 focus:border-red-500' : ''}`}
                      />
                      {editErrors.amount && <p className="text-xs text-red-500 mt-1">{editErrors.amount}</p>}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#64748B] mb-1">Issue Description</label>
                    <textarea
                      value={editFormData.issueDescription}
                      onChange={e => handleEditInput('issueDescription', e.target.value)}
                      rows={3}
                      className="premium-input text-sm"
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">Payment Method</label>
                      <select
                        value={editFormData.paymentMethod}
                        onChange={e => handleEditInput('paymentMethod', e.target.value)}
                        className="premium-input text-sm cursor-pointer"
                      >
                        <option value="cash on delivery">Cash on Delivery</option>
                        <option value="card">Card</option>
                        <option value="online">Online Payment</option>
                        <option value="upi">UPI</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">Order Status</label>
                      <select
                        value={editFormData.status}
                        onChange={e => handleEditInput('status', e.target.value)}
                        className="premium-input text-sm cursor-pointer"
                      >
                        {statuses.map(s => <option key={s} value={s} className="capitalize">{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">Tracking Number</label>
                      <input
                        value={editFormData.trackingNumber}
                        onChange={e => handleEditInput('trackingNumber', e.target.value)}
                        className="premium-input text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Dispatch Details */}
                <div className="space-y-4 pt-4 border-t border-white/20">
                  <h3 className="font-bold text-[#111827] flex items-center gap-2">
                    <FiTruck className="w-5 h-5 text-primary" /> Dispatch Details (TO)
                  </h3>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">To Name *</label>
                      <input
                        value={editFormData.dispatchToName}
                        onChange={e => handleEditInput('dispatchToName', e.target.value)}
                        className={`premium-input text-sm ${editErrors.dispatchToName ? 'border-red-300 focus:border-red-500' : ''}`}
                      />
                      {editErrors.dispatchToName && <p className="text-xs text-red-500 mt-1">{editErrors.dispatchToName}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">To Phone *</label>
                      <input
                        value={editFormData.dispatchToPhone}
                        onChange={e => handleEditInput('dispatchToPhone', e.target.value)}
                        className={`premium-input text-sm ${editErrors.dispatchToPhone ? 'border-red-300 focus:border-red-500' : ''}`}
                        maxLength={10}
                      />
                      {editErrors.dispatchToPhone && <p className="text-xs text-red-500 mt-1">{editErrors.dispatchToPhone}</p>}
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">To Address *</label>
                      <textarea
                        value={editFormData.dispatchToAddress}
                        onChange={e => handleEditInput('dispatchToAddress', e.target.value)}
                        rows={2}
                        className={`premium-input text-sm ${editErrors.dispatchToAddress ? 'border-red-300 focus:border-red-500' : ''}`}
                      />
                      {editErrors.dispatchToAddress && <p className="text-xs text-red-500 mt-1">{editErrors.dispatchToAddress}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">To City *</label>
                      <input
                        value={editFormData.dispatchToCity}
                        onChange={e => handleEditInput('dispatchToCity', e.target.value)}
                        className={`premium-input text-sm ${editErrors.dispatchToCity ? 'border-red-300 focus:border-red-500' : ''}`}
                      />
                      {editErrors.dispatchToCity && <p className="text-xs text-red-500 mt-1">{editErrors.dispatchToCity}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">To State *</label>
                      <input
                        value={editFormData.dispatchToState}
                        onChange={e => handleEditInput('dispatchToState', e.target.value)}
                        className={`premium-input text-sm ${editErrors.dispatchToState ? 'border-red-300 focus:border-red-500' : ''}`}
                      />
                      {editErrors.dispatchToState && <p className="text-xs text-red-500 mt-1">{editErrors.dispatchToState}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">To Pincode *</label>
                      <input
                        value={editFormData.dispatchToPincode}
                        onChange={e => handleEditInput('dispatchToPincode', e.target.value)}
                        className={`premium-input text-sm ${editErrors.dispatchToPincode ? 'border-red-300 focus:border-red-500' : ''}`}
                        maxLength={6}
                      />
                      {editErrors.dispatchToPincode && <p className="text-xs text-red-500 mt-1">{editErrors.dispatchToPincode}</p>}
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-white/20">
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">Courier Partner</label>
                      <input
                        value={editFormData.courierPartner}
                        onChange={e => handleEditInput('courierPartner', e.target.value)}
                        className="premium-input text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">Dispatch Notes</label>
                      <input
                        value={editFormData.dispatchNotes}
                        onChange={e => handleEditInput('dispatchNotes', e.target.value)}
                        className="premium-input text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/20">
                  <button onClick={() => setEditingOrder(null)} className="premium-button-ghost px-4 py-2">Cancel</button>
                  <Button onClick={saveEditOrder} loading={updatingOrder}>
                    <FiCheck className="w-4 h-4 mr-2" />
                    Save Changes
                  </Button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
