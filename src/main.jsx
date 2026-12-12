import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import '@fontsource/playfair-display/latin-700.css'
import '@fontsource/great-vibes/latin-400.css'
import './styles.css'
import { CartProvider } from './context/CartContext'
import { ProductProvider } from './context/ProductContext'
import { CategoryProvider } from './context/CategoryContext'
import { DeliveryChargeProvider } from './context/DeliveryChargeContext'
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode><BrowserRouter><CategoryProvider><DeliveryChargeProvider><ProductProvider><CartProvider><App /></CartProvider></ProductProvider></DeliveryChargeProvider></CategoryProvider></BrowserRouter></React.StrictMode>
)
