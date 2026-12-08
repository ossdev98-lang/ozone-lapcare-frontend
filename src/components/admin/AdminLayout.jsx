import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useDispatch, useSelector } from 'react-redux'
import { useQuery } from '@tanstack/react-query'
import { FiGrid, FiPackage, FiShoppingBag, FiUsers, FiStar, FiTool, FiMenu, FiLogOut, FiList, FiAward, FiBell, FiSearch, FiChevronRight, FiSettings, FiImage, FiKey } from 'react-icons/fi'
import { logoutUser } from '../../store/authSlice'
import { notificationAPI } from '../../api/services'
import { formatDate } from '../../utils/helpers'
import toast from 'react-hot-toast'
import logo from '../../assets/logo.png'

const navItems = [
  { to: '/admin', icon: FiGrid, label: 'Dashboard', end: true },
  { to: '/admin/products', icon: FiPackage, label: 'Products' },
  { to: '/admin/categories', icon: FiList, label: 'Categories' },
  { to: '/admin/brands', icon: FiAward, label: 'Brands' },
  { to: '/admin/orders', icon: FiShoppingBag, label: 'Orders' },
  { to: '/admin/customers', icon: FiUsers, label: 'Customers' },
  { to: '/admin/reviews', icon: FiStar, label: 'Reviews' },
  { to: '/admin/repair', icon: FiTool, label: 'Repair Bookings' },
  { to: '/admin/hero-banners', icon: FiImage, label: 'Hero Banners' },
  { to: '/admin/licenses', icon: FiKey, label: 'Licenses' },
  { to: '/admin/settings', icon: FiSettings, label: 'Settings' },
]

export default function AdminLayout() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { user } = useSelector(s => s.auth)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const notificationRef = useRef(null)
  const { data: notifications = [], isLoading: notificationsLoading, isError: notificationsError } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationAPI.getAll().then(r => r.data.data),
  })
  const unreadCount = notifications.filter(notification => !notification.isRead).length

  useEffect(() => {
    if (!notificationsOpen) return

    const closeOnOutsideClick = event => {
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setNotificationsOpen(false)
      }
    }
    const closeOnEscape = event => {
      if (event.key === 'Escape') setNotificationsOpen(false)
    }

    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [notificationsOpen])

  const handleLogout = async () => {
    await dispatch(logoutUser())
    toast.success('Logged out')
    navigate('/')
  }

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-white/20">
        <img src={logo} alt="Ozone Lapcare" className="h-9 w-auto object-contain" />
      </div>

      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
        {navItems.map(({ to, icon: Icon, label, end }) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${isActive ? 'bg-gradient-to-r from-primary to-secondary text-white shadow-lg shadow-primary/30' : 'text-[#64748B] hover:text-[#111827] hover:bg-white/60'}`}
            onClick={() => setSidebarOpen(false)}>
            <Icon className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-white/20">
        <div className="flex items-center gap-3 px-3 py-3 rounded-xl bg-white/40 mb-2">
          <div className="w-8 h-8 rounded-xl gradient-bg flex items-center justify-center text-white text-xs font-bold">
            {user?.name?.[0]}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-[#111827] truncate">{user?.name}</p>
            <p className="text-xs text-[#64748B] truncate">{user?.email}</p>
          </div>
        </div>
        <button onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm text-red-500 hover:bg-red-50 transition-colors cursor-pointer">
          <FiLogOut className="w-4 h-4" /> Logout
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 glass-sidebar flex-col fixed top-0 bottom-0 left-0 z-40">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
            <motion.aside initial={{ x: -260 }} animate={{ x: 0 }} exit={{ x: -260 }} transition={{ type: 'spring', damping: 25 }}
              className="absolute left-0 top-0 bottom-0 w-60 glass-sidebar">
              <SidebarContent />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 lg:ml-60 flex flex-col">
        {/* Top Bar */}
        <header className="glass-navbar px-4 sm:px-6 h-14 flex items-center justify-between sticky top-0 z-30">
          {/* Left */}
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-xl hover:bg-white/40 cursor-pointer transition-colors">
              <FiMenu className="w-5 h-5 text-[#64748B]" />
            </button>

            <div className="hidden md:flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl gradient-bg flex items-center justify-center shadow-lg shadow-primary/30">
                <FiGrid className="w-4.5 h-4.5 text-white" />
              </div>
              <div className="leading-tight">
                <p className="text-sm font-semibold text-[#111827]">Admin Console</p>
                <p className="text-[11px] text-[#64748B]">Manage orders, bookings & inventory</p>
              </div>
            </div>
          </div>

          {/* Center */}
          <div className="hidden lg:flex items-center gap-2">
            <div className="text-sm text-[#64748B] font-medium">
              Welcome back,
              <span className="text-[#111827] font-semibold"> {user?.name?.split(' ')[0]}</span>
            </div>
            <span className="hidden lg:block w-1 h-1 rounded-full bg-[#2875B7] opacity-80" />
            <div className="relative" ref={notificationRef}>
              <button
                type="button"
                aria-label="Open notifications"
                aria-expanded={notificationsOpen}
                aria-controls="admin-notifications-popover"
                onClick={() => setNotificationsOpen(open => !open)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/40 border border-white/40 hover:bg-white/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span className="relative">
                  <FiBell className="w-4 h-4 text-[#2875B7]" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-2 min-w-4 h-4 px-1 bg-[#2BB7B2] rounded-full text-[10px] text-white font-bold flex items-center justify-center">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </span>
                <span className="hidden xl:inline text-xs font-medium text-[#111827]">Notifications</span>
              </button>

              {notificationsOpen && (
                <div
                  id="admin-notifications-popover"
                  className="absolute right-0 top-full mt-2 w-80 sm:w-96 max-h-[70vh] flex flex-col glass-modal shadow-xl z-50 overflow-hidden"
                >
                  <div className="px-4 py-3 border-b border-white/30 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#111827]">Notifications</h2>
                    {unreadCount > 0 && (
                      <span className="text-xs text-[#64748B]">{unreadCount} unread</span>
                    )}
                  </div>

                  <div className="overflow-y-auto">
                    {notificationsLoading ? (
                      <div className="p-4 space-y-3">
                        {[...Array(3)].map((_, index) => (
                          <div key={index} className="skeleton h-14 rounded-xl" />
                        ))}
                      </div>
                    ) : notificationsError ? (
                      <p className="p-6 text-center text-sm text-red-500">Unable to load notifications.</p>
                    ) : notifications.length === 0 ? (
                      <p className="p-6 text-center text-sm text-[#64748B]">No notifications yet.</p>
                    ) : (
                      notifications.map(notification => (
                        <div
                          key={notification.id}
                          className={`px-4 py-3 border-b border-white/20 last:border-0 ${notification.isRead ? '' : 'bg-primary/5'}`}
                        >
                          <div className="flex items-start gap-3">
                            {!notification.isRead && <span className="w-2 h-2 mt-1.5 rounded-full bg-primary shrink-0" />}
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-[#111827]">{notification.title}</p>
                              <p className="mt-0.5 text-xs text-[#64748B]">{notification.message}</p>
                              <p className="mt-1.5 text-[11px] text-[#94a3b8]">{formatDate(notification.createdAt)}</p>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

          </div>

          {/* Right */}
          <div className="flex items-center gap-2">
            {/* Premium Search (client-side placeholder) */}
            <div className="hidden sm:flex items-center">
              <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-white/50 border border-white/40 backdrop-blur-sm">
                <FiSearch className="w-4 h-4 text-[#64748B]" />
                <input
                  placeholder="Quick search..."
                  className="bg-transparent outline-none text-sm text-[#111827] placeholder-[#94a3b8] w-44"
                />
              </div>
            </div>

            <NavLink
              to="/"
              className="hidden sm:inline-flex items-center gap-2 text-xs font-semibold text-[#2875B7] hover:text-white transition-all px-3 py-2 rounded-2xl bg-white/40 hover:bg-gradient-to-r from-primary to-secondary hover:shadow-lg hover:shadow-primary/20 border border-white/30"
            >
              <FiChevronRight className="w-4 h-4" /> View Store
            </NavLink>
          </div>
        </header>


        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
