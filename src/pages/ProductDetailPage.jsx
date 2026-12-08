import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Helmet } from 'react-helmet-async'
import { FiShoppingCart, FiHeart, FiStar, FiTruck, FiShield, FiHeadphones, FiShare2, FiMinus, FiPlus, FiChevronRight } from 'react-icons/fi'
import { useDispatch, useSelector } from 'react-redux'
import { productAPI, reviewAPI, wishlistAPI, settingsAPI } from '../api/services'
import { addToCart } from '../store/cartSlice'
import { formatPrice, getDiscount } from '../utils/helpers'
import ProductCard from '../components/product/ProductCard'
import toast from 'react-hot-toast'

export default function ProductDetailPage() {
  const { slug } = useParams()
  const dispatch = useDispatch()
  const { user } = useSelector(s => s.auth)
  const [qty, setQty] = useState(1)
  const [selImg, setSelImg] = useState(0)
  const [wishlisted, setWishlisted] = useState(false)
  const [tab, setTab] = useState('specs')
  const [cartLoading, setCartLoading] = useState(false)
  const [zoom, setZoom] = useState(false)

  const { data: product, isLoading } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => productAPI.getOne(slug).then(r => r.data.data)
  })
  const { data: settings } = useQuery({ queryKey: ['settings-public'], queryFn: () => settingsAPI.getPublic().then(r => r.data.data) })
  const freeShippingThreshold = settings?.freeShippingThreshold || 999

  const { data: related } = useQuery({
    queryKey: ['related', product?.id],
    queryFn: () => productAPI.getRelated(product.id).then(r => r.data.data),
    enabled: !!product?.id
  })

  const { data: reviewsData } = useQuery({
    queryKey: ['reviews', product?.id],
    queryFn: () => reviewAPI.getByProduct(product.id, { limit: 5 }).then(r => r.data),
    enabled: !!product?.id
  })

  if (isLoading) return (
    <>
      <Helmet><title>Loading... – Ozone Lapcare</title></Helmet>
      <div className="min-h-screen flex items-center justify-center"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>
    </>
  )
  if (!product) return (
    <>
      <Helmet><title>Product Not Found – Ozone Lapcare</title></Helmet>
      <div className="min-h-screen flex items-center justify-center text-[#64748B]">Product not found</div>
    </>
  )

  const images = product.images?.length ? product.images : [{ url: product.thumbnail || 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=600' }]
  const discount = getDiscount(product.price, product.comparePrice)
  const price = product.isFlashSale && product.flashSalePrice ? product.flashSalePrice : product.price

  const isUnavailable = product.status && product.status !== 'active'

  const handleCart = async () => {
    if (isUnavailable) { toast.error('Product is currently unavailable'); return }
    setCartLoading(true)
    try {
      await dispatch(addToCart({
        productId: product.id,
        quantity: qty,
        product: {
          name: product.name,
          thumbnail: product.thumbnail || product.images?.[0]?.url,
          slug: product.slug,
          price: product.isFlashSale && product.flashSalePrice ? product.flashSalePrice : product.price,
          brand: product.brand
        }
      })).unwrap()
      toast.success(`${qty} item(s) added to cart!`)
    } catch (err) { toast.error(err || 'Failed to add') } finally { setCartLoading(false) }
  }

  const handleWishlist = async () => {
    if (!user) { toast.error('Please login'); return }
    try {
      await wishlistAPI.toggle({ productId: product.id })
      setWishlisted(w => !w)
      toast.success(wishlisted ? 'Removed from wishlist' : 'Added to wishlist!')
    } catch { toast.error('Failed') }
  }

  const handleShare = async () => {
    const shareData = {
      title: product.name,
      text: product.shortDescription || `Check out ${product.name}`,
      url: window.location.href,
    }

    try {
      if (navigator.share) {
        await navigator.share(shareData)
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareData.url)
        toast.success('Product link copied!')
      } else {
        toast.error('Sharing is not supported in this browser')
      }
    } catch (error) {
      if (error.name !== 'AbortError') toast.error('Unable to share this product')
    }
  }

  return (
    <>
      <Helmet>
        <title>{(product?.name || 'Product') + ' – Ozone Lapcare'}</title>
        <meta name="description" content={product.shortDescription || product.description} />
        <link rel="canonical" href={`${window.location.origin}/product/${product.slug}`} />
        <meta property="og:title" content={product.name} />
        <meta property="og:description" content={product.shortDescription || product.description} />
        <meta property="og:image" content={product.images?.[0]?.url || product.thumbnail || ''} />
        <meta property="og:url" content={`${window.location.origin}/product/${product.slug}`} />
        <meta property="og:type" content="product" />
        <meta property="og:site_name" content="Ozone Lapcare" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={product.name} />
        <meta name="twitter:description" content={product.shortDescription || product.description} />
        <meta name="twitter:image" content={product.images?.[0]?.url || product.thumbnail || ''} />
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org/",
          "@type": "Product",
          "name": product.name,
          "description": product.shortDescription || product.description,
          "image": product.images?.map(img => img.url) || product.thumbnail,
          "brand": { "@type": "Brand", "name": product.brand?.name },
          "offers": {
            "@type": "Offer",
            "price": price,
            "priceCurrency": "INR",
            "availability": product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock"
          }
        })}</script>
      </Helmet>

      <div className="min-h-screen py-4 md:py-10">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 text-xs sm:text-sm text-[#64748B] mb-4 md:mb-8">
            <Link to="/" className="hover:text-primary transition-colors">Home</Link>
            <FiChevronRight className="w-3 h-3" />
            <Link to="/shop" className="hover:text-primary transition-colors">Shop</Link>
            <FiChevronRight className="w-3 h-3" />
            {product.category && <><Link to={`/category/${product.category.slug}`} className="hover:text-primary transition-colors">{product.category.name}</Link><FiChevronRight className="w-3 h-3" /></>}
            <span className="text-[#111827] font-medium truncate max-w-[120px] sm:max-w-xs">{product.name}</span>
          </nav>

          <div className="grid lg:grid-cols-2 gap-4 md:gap-10 mb-8 md:mb-16">
            {/* Gallery */}
            <div>
              <motion.div
                className="glass-card overflow-hidden mb-4 cursor-zoom-in relative"
                onClick={() => setZoom(true)}
              >
                <div className="aspect-square bg-gradient-to-br from-slate-50 to-slate-100 relative overflow-hidden">
                  <motion.img
                    key={selImg}
                    initial={{ opacity: 0, scale: 1.05 }}
                    animate={{ opacity: 1, scale: 1 }}
                    src={images[selImg]?.url}
                    alt={product.name}
                    className="w-full h-full object-contain p-8"
                  />
                  {discount > 0 && (
                    <span className="absolute top-4 left-4 px-3 py-1.5 rounded-full bg-gradient-to-r from-red-500 to-rose-500 text-white text-sm font-bold shadow-lg">
                      -{discount}%
                    </span>
                  )}
                </div>
              </motion.div>
              {images.length > 1 && (
                <div className="flex gap-3 overflow-x-auto pb-1">
                  {images.map((img, i) => (
                    <button key={i} onClick={() => setSelImg(i)}
                      className={`w-16 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-all duration-200 cursor-pointer ${selImg === i ? 'border-primary shadow-lg shadow-primary/30' : 'border-white/40 hover:border-primary/50'}`}>
                      <img src={img.url} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {/* Zoom Modal */}
              <AnimatePresence>
                {zoom && (
                  <motion.div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    onClick={() => setZoom(false)}>
                    <motion.img src={images[selImg]?.url} alt={product.name}
                      initial={{ scale: 0.8 }} animate={{ scale: 1 }} exit={{ scale: 0.8 }}
                      className="max-w-full max-h-full object-contain rounded-2xl" />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Product Info */}
            <div className="space-y-6">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  {product.brand && <span className="badge-primary">{product.brand.name}</span>}
                  <span className={`badge ${product.condition === 'new' ? 'badge-success' : product.condition === 'refurbished' ? 'badge-warning' : 'badge-info'} capitalize`}>
                    {product.condition}
                  </span>
                  {product.stock <= 5 && product.stock > 0 && <span className="badge-warning">Only {product.stock} left</span>}
                  {product.stock === 0 && <span className="badge-danger">Out of Stock</span>}
                  {isUnavailable && <span className="badge-danger">Currently Unavailable</span>}
                </div>
                <div className="flex items-start gap-3">
                  <h1 className="flex-1 text-2xl md:text-3xl font-black text-[#111827] leading-tight">{product.name}</h1>
                  <button
                    type="button"
                    onClick={handleShare}
                    aria-label={`Share ${product.name}`}
                    title="Share product"
                    className="shrink-0 w-10 h-10 rounded-xl border border-white/40 bg-white/60 text-[#64748B] flex items-center justify-center hover:text-primary hover:bg-white transition-colors cursor-pointer"
                  >
                    <FiShare2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {product.avgRating > 0 && (
                <div className="flex items-center gap-3">
                  <div className="flex gap-0.5">
                    {[...Array(5)].map((_, i) => <FiStar key={i} className={`w-4 h-4 ${i < Math.floor(product.avgRating) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />)}
                  </div>
                  <span className="font-semibold text-[#111827]">{product.avgRating}</span>
                  <span className="text-[#64748B] text-sm">({product.totalReviews} reviews)</span>
                </div>
              )}

                <div className="glass-card p-3 md:p-5">
                  {!isUnavailable && (
                    <div className="flex items-baseline gap-2 md:gap-3 mb-1 md:mb-2">
                      <span className="text-2xl md:text-4xl font-black text-[#111827]">{formatPrice(price)}</span>
                      {product.comparePrice && <span className="text-base md:text-xl text-[#94a3b8] line-through">{formatPrice(product.comparePrice)}</span>}
                      {discount > 0 && <span className="text-emerald-500 font-bold text-xs md:text-sm">You save {formatPrice(product.comparePrice - price)}</span>}
                    </div>
                  )}
                  {isUnavailable && (
                    <p className="text-lg md:text-xl font-bold text-slate-500">Price not available</p>
                  )}
                  <p className="text-[10px] md:text-xs text-[#64748B]">Inclusive of all taxes. GST: {product.gstPercent}%</p>
                </div>

              {product.shortDescription && (
                <p className="text-[#374151] text-sm leading-relaxed">{product.shortDescription}</p>
              )}

               {/* Quantity & Cart */}
               <div className="flex items-center gap-2 md:gap-4">
                  <div className="flex items-center gap-2 md:gap-3 glass-card px-2.5 md:px-4 py-1.5 md:py-2 rounded-xl md:rounded-2xl">
                    <button onClick={() => setQty(q => Math.max(1, q - 1))} disabled={isUnavailable || qty <= 1} className="text-[#64748B] hover:text-primary transition-colors cursor-pointer disabled:opacity-40"><FiMinus className="w-3.5 h-3.5 md:w-4 md:h-4" /></button>
                    <span className="w-6 md:w-8 text-center font-bold text-[#111827] text-sm md:text-base">{qty}</span>
                    <button onClick={() => setQty(q => Math.min(product.stock, q + 1))} disabled={isUnavailable || qty >= product.stock} className="text-[#64748B] hover:text-primary transition-colors cursor-pointer disabled:opacity-40"><FiPlus className="w-3.5 h-3.5 md:w-4 md:h-4" /></button>
                  </div>
                  <motion.button whileHover={{ scale: isUnavailable ? 1 : 1.02 }} whileTap={{ scale: isUnavailable ? 1 : 0.98 }}
                    onClick={handleCart} disabled={cartLoading || product.stock === 0 || isUnavailable}
                    className="flex-1 premium-button py-2.5 md:py-4 text-xs md:text-base">
                    {cartLoading ? <span className="w-4 h-4 md:w-5 md:h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <><FiShoppingCart className="w-4 h-4 md:w-5 md:h-5" />{isUnavailable ? 'Currently Unavailable' : product.stock === 0 ? 'Out of Stock' : 'Add to Cart'}</>}
                  </motion.button>
                  <motion.button whileHover={{ scale: isUnavailable ? 1 : 1.05 }} whileTap={{ scale: isUnavailable ? 1 : 0.95 }} onClick={isUnavailable ? undefined : handleWishlist}
                    className={`w-10 h-10 md:w-12 md:h-12 rounded-xl md:rounded-2xl border-2 flex items-center justify-center transition-all duration-200 cursor-pointer ${isUnavailable ? 'border-slate-200 text-slate-300 bg-slate-50' : wishlisted ? 'bg-red-50 border-red-400 text-red-500' : 'border-white/40 text-[#64748B] hover:border-red-400 hover:text-red-500 bg-white/60 backdrop-blur-sm'}`}>
                    <FiHeart className={`w-4 h-4 md:w-5 md:h-5 ${wishlisted ? 'fill-current' : ''}`} />
                  </motion.button>
                </div>

               {/* Trust Badges */}
               <div className="grid grid-cols-3 gap-2 md:gap-3">
                  {[[FiTruck, 'Free Delivery', `On orders ₹${freeShippingThreshold}+`], [FiShield, 'Genuine Product', 'Brand warranty'], [FiHeadphones, '24/7 Support', 'Here to help anytime']].map(([Icon, title, sub]) => (
                    <div key={title} className="glass-card p-2 md:p-3 text-center">
                      <Icon className="w-4 h-4 md:w-5 md:h-5 text-primary mx-auto mb-1" />
                      <p className="text-[10px] md:text-xs font-semibold text-[#111827] leading-tight">{title}</p>
                      <p className="text-[9px] md:text-[10px] text-[#64748B]">{sub}</p>
                    </div>
                  ))}
                </div>

              {/* SKU & Warranty */}
              <div className="text-sm text-[#64748B] space-y-1">
                {product.sku && <p>SKU: <span className="text-[#111827] font-medium">{product.sku}</span></p>}
                {product.warrantyMonths && <p>Warranty: <span className="text-[#111827] font-medium">{product.warrantyMonths} months</span></p>}
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="glass-card mb-6 md:mb-10">
            <div className="flex border-b border-white/20 overflow-x-auto">
              {[['specs', 'Specifications'], ['desc', 'Description'], ['reviews', `Reviews (${product.totalReviews})`]].map(([key, label]) => (
                <button key={key} onClick={() => setTab(key)}
                  className={`px-3 md:px-6 py-3 md:py-4 text-xs md:text-sm font-semibold whitespace-nowrap transition-all duration-200 border-b-2 cursor-pointer ${tab === key ? 'border-primary text-primary' : 'border-transparent text-[#64748B] hover:text-[#111827]'}`}>
                  {label}
                </button>
              ))}
            </div>

            <div className="p-3 md:p-6">
              <AnimatePresence mode="wait">
                {tab === 'specs' && (
                  <motion.div key="specs" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                    {product.specifications?.length ? (
                      <div className="space-y-2">
                        {product.specifications.map((s, index) => (
                          <div key={s.id} className="flex gap-3 p-3 rounded-xl bg-white/40">
                            <span className="text-sm text-[#64748B] w-8 shrink-0">{index + 1}.</span>
                            <span className="text-sm text-[#64748B] w-28 shrink-0">{s.key}</span>
                            <span className="text-sm font-medium text-[#111827]">{s.value}</span>
                          </div>
                        ))}
                      </div>
                    ) : <p className="text-[#64748B] text-sm">No specifications available</p>}
                  </motion.div>
                )}
                {tab === 'desc' && (
                  <motion.div key="desc" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                    <div className="text-[#374151] leading-relaxed" dangerouslySetInnerHTML={{ __html: product.description || 'No description available' }} />
                  </motion.div>
                )}
                {tab === 'reviews' && (
                  <motion.div key="reviews" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                    {reviewsData?.data?.length ? (
                      <div className="space-y-5">
                        {reviewsData.data.map(r => (
                          <div key={r.id} className="p-4 rounded-2xl bg-white/40 border border-white/30">
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-full gradient-bg flex items-center justify-center text-white text-xs font-bold">
                                  {r.user?.name?.[0]}
                                </div>
                                <div>
                                  <p className="text-sm font-semibold text-[#111827]">{r.user?.name}</p>
                                  {r.isVerified && <span className="text-[10px] text-emerald-500">✓ Verified Purchase</span>}
                                </div>
                              </div>
                              <div className="flex gap-0.5">
                                {[...Array(5)].map((_, i) => <FiStar key={i} className={`w-3.5 h-3.5 ${i < r.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />)}
                              </div>
                            </div>
                            {r.title && <p className="font-semibold text-sm text-[#111827] mb-1">{r.title}</p>}
                            <p className="text-sm text-[#374151]">{r.body}</p>
                          </div>
                        ))}
                      </div>
                    ) : <p className="text-[#64748B] text-sm">No reviews yet. Be the first to review!</p>}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Related Products */}
          {related?.length > 0 && (
            <div>
              <h2 className="text-xl md:text-2xl font-black text-[#111827] mb-4 md:mb-6">Related <span className="gradient-text">Products</span></h2>
              <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
                {related.map(p => <ProductCard key={p.id} product={p} />)}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
