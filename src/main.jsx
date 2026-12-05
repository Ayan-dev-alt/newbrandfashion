import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles.css'
import { CartProvider } from './context/CartContext'
import { ProductProvider } from './context/ProductContext'
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode><BrowserRouter><ProductProvider><CartProvider><App /></CartProvider></ProductProvider></BrowserRouter></React.StrictMode>
)