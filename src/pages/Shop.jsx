import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useCategories } from '../context/CategoryContext'
import { useProducts } from '../context/ProductContext'
import ProductCard from '../components/ProductCard'
export default function Shop() {
  const [searchParams] = useSearchParams()
  const { categories } = useCategories()
  const requestedCategory = searchParams.get('category')
  const requestedCategories = (requestedCategory || '').split(',').filter((item) => categories.includes(item))
  const initialCategory = requestedCategories.length ? requestedCategory : 'All'
  const [category, setCategory] = useState(initialCategory)
  const [q, setQ] = useState(searchParams.get('q') || '')
  const { products, loading, error } = useProducts()
  useEffect(() => {
    const requested = (requestedCategory || '').split(',').filter((item) => categories.includes(item))
    setCategory(requested.length ? requestedCategory : 'All')
    setQ(searchParams.get('q') || '')
  }, [requestedCategory, searchParams, categories])
  const shown = useMemo(() => products.filter((product) => (
    (category === 'All' || category.split(',').includes(product.category))
    && product.name.toLowerCase().includes(q.toLowerCase())
  )), [products, category, q])

  return (
    <main className="section shop-page">
      <div className="page-breadcrumb"><Link to="/">Home</Link><span>›</span><b>Shop</b></div>
      <div className="page-heading-row">
        <div><span className="eyebrow">NEW COLLECTION</span><h1 className="page-title">Shop All Products</h1></div>
        <span className="shop-count">{shown.length} products</span>
      </div>
      <input className="shop-search" placeholder="Search products..." value={q} onChange={(event) => setQ(event.target.value)} />
      <div className="filter-row">{['All', ...categories].map((item) => (
        <button className={category === item ? 'active' : ''} onClick={() => setCategory(item)} key={item}>{item}</button>
      ))}</div>
      {error && <p className="firebase-error" role="alert">{error}</p>}
      {loading ? <p>Loading products…</p> : (
        <div className="product-grid">{shown.map((product) => <ProductCard key={product.id} product={product} />)}</div>
      )}
      {!loading && !shown.length && <p>No products found.</p>}
    </main>
  )
}
