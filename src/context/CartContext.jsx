import { createContext, useContext, useMemo, useState } from 'react'
const CartContext = createContext(null)
export function CartProvider({children}) {
 const [items,setItems] = useState([])
 const add = (product) => setItems(old => { const found=old.find(x=>x.id===product.id); return found ? old.map(x=>x.id===product.id?{...x,qty:x.qty+1}:x) : [...old,{...product,qty:1}] })
 const remove = id => setItems(old=>old.filter(x=>x.id!==id))
 const change = (id,qty) => setItems(old=>old.map(x=>x.id===id?{...x,qty:Math.max(1,qty)}:x))
 const clear = () => setItems([])
 const value = useMemo(()=>({items,add,remove,change,clear,count:items.reduce((s,x)=>s+x.qty,0),total:items.reduce((s,x)=>s+x.price*x.qty,0)}),[items])
 return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
export const useCart=()=>useContext(CartContext)