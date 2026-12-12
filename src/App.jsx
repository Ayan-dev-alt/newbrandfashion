import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { Routes,Route,useLocation } from 'react-router-dom'
import Header from './components/Header'
import Footer from './components/Footer'
import Home from './pages/Home'
import Shop from './pages/Shop'
import Product from './pages/Product'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import Login from './pages/Login'
import Admin from './pages/Admin'
import TrackOrder from './pages/TrackOrder'
import Wishlist from './pages/Wishlist'
import Account from './pages/Account'
import StoreSidebar from './components/StoreSidebar'
import StoreMobileActions from './components/StoreMobileActions'
import VisitorTracker from './components/VisitorTracker'
import GlobalErrorToast from './components/GlobalErrorToast'
import { ConfirmationProvider } from './context/ConfirmationContext'
function FloatingWhatsApp(){const {pathname}=useLocation();if(pathname==='/login'||pathname==='/account')return null;return <a className="whatsapp-float" href="https://wa.me/923010228213" target="_blank" rel="noreferrer" aria-label="Contact us on WhatsApp" title="Contact us on WhatsApp"><i className="fa-brands fa-whatsapp" aria-hidden="true"/></a>}
function StoreLayout({children,withSidebar=false,moveStoreActions=false}){
  const [sidebarOpen,setSidebarOpen]=useState(false)
  return <div className="store-page-shell"><Header moveStoreActions={moveStoreActions}/><div className="store-page-content">{withSidebar?<div className="store-layout"><div className="store-mobile-toolbar"><button type="button" className="store-menu-toggle" aria-controls="shop-category-sidebar" aria-expanded={sidebarOpen} aria-label={sidebarOpen?'Close categories menu':'Open categories menu'} onClick={()=>setSidebarOpen(open=>!open)}>{sidebarOpen?<X size={17}/>:<Menu size={17}/>}<span>{sidebarOpen?'Close categories':'Categories'}</span></button><StoreMobileActions/></div><StoreSidebar id="shop-category-sidebar" className={sidebarOpen?'is-open':''} onNavigate={()=>setSidebarOpen(false)}/><div className="store-content">{children}</div></div>:children}</div><Footer/></div>
}
export default function App(){return <ConfirmationProvider><VisitorTracker/><GlobalErrorToast/><Routes><Route path="/" element={<StoreLayout moveStoreActions><Home/></StoreLayout>}/><Route path="/shop" element={<StoreLayout withSidebar moveStoreActions><Shop/></StoreLayout>}/><Route path="/product/:id" element={<StoreLayout><Product/></StoreLayout>}/><Route path="/cart" element={<StoreLayout><Cart/></StoreLayout>}/><Route path="/checkout" element={<StoreLayout><Checkout/></StoreLayout>}/><Route path="/track-order" element={<StoreLayout><TrackOrder/></StoreLayout>}/><Route path="/track-order/:documentId" element={<StoreLayout><TrackOrder/></StoreLayout>}/><Route path="/login" element={<Login/>}/><Route path="/account" element={<Account/>}/><Route path="/wishlist" element={<StoreLayout><Wishlist/></StoreLayout>}/><Route path="/admin/*" element={<Admin/>}/></Routes><FloatingWhatsApp/></ConfirmationProvider>}
