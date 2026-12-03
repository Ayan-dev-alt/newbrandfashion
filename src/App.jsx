import { Routes,Route } from 'react-router-dom'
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
import StoreSidebar from './components/StoreSidebar'
function StoreLayout({children,withSidebar=false}){return <><Header/>{withSidebar?<div className="store-layout"><StoreSidebar/><div className="store-content">{children}</div></div>:children}<Footer/></>}
export default function App(){return <Routes><Route path="/" element={<StoreLayout><Home/></StoreLayout>}/><Route path="/shop" element={<StoreLayout withSidebar><Shop/></StoreLayout>}/><Route path="/product/:id" element={<StoreLayout withSidebar><Product/></StoreLayout>}/><Route path="/cart" element={<StoreLayout withSidebar><Cart/></StoreLayout>}/><Route path="/checkout" element={<StoreLayout withSidebar><Checkout/></StoreLayout>}/><Route path="/track-order" element={<StoreLayout withSidebar><TrackOrder/></StoreLayout>}/><Route path="/track-order/:documentId" element={<StoreLayout withSidebar><TrackOrder/></StoreLayout>}/><Route path="/login" element={<StoreLayout><Login/></StoreLayout>}/><Route path="/wishlist" element={<StoreLayout withSidebar><main className="section"><h1 className="page-title">Wishlist</h1><p>Your saved favourites will appear here.</p></main></StoreLayout>}/><Route path="/admin/*" element={<Admin/>}/></Routes>}