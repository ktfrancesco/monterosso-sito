import { useEffect } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { useApp } from './lib/app'
import Layout from './components/Layout'
import Home from './pages/Home'
import Catalog from './pages/Catalog'
import Promo from './pages/Promo'
import Partner from './pages/Partner'
import Login, { ResetPassword } from './pages/Login'
import Order from './pages/Order'
import MyOrders from './pages/MyOrders'
import Admin from './pages/admin/Admin'
import { About, Contacts, Cookies, NotFound, Privacy, Terms, Where } from './pages/Static'

export default function App() {
  const { catalog, error, t } = useApp(); const nav = useNavigate()
  useEffect(() => { try { if (sessionStorage.getItem('ms-recovery')) { sessionStorage.removeItem('ms-recovery'); nav('/reset', { replace: true }) } } catch { /* ignora */ } }, [nav])
  return (
    <Routes>
      <Route element={<Layout />}>
        {!catalog ? <Route path="*" element={<p className="loading">{error ? t('common.loadErr') : t('common.loading')}</p>} /> : <>
          <Route index element={<Home />} />
          <Route path="chi-siamo" element={<About />} />
          <Route path="catalogo" element={<Catalog />} />
          <Route path="promozioni" element={<Promo />} />
          <Route path="partner" element={<Partner />} />
          <Route path="contatti" element={<Contacts />} />
          <Route path="dove-siamo" element={<Where />} />
          <Route path="condizioni" element={<Terms />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="cookie" element={<Cookies />} />
          <Route path="i-miei-ordini" element={<MyOrders />} />
          <Route path="accedi" element={<Login />} />
          <Route path="reset" element={<ResetPassword />} />
          <Route path="ordine" element={<Order />} />
          <Route path="admin/*" element={<Admin />} />
          <Route path="home" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </>}
      </Route>
    </Routes>
  )
}
