import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FiFilter, FiX, FiZap, FiChevronLeft, FiChevronRight, FiSearch } from 'react-icons/fi';
import { productService, aiService } from '../services/api.ts';
import { Category, Product } from '../types/index.ts';
import { ProductCard } from '../components/ProductCard.tsx';
import { formatINR } from '../utils/currency.ts';

export const ProductsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const urlSearch = searchParams.get('search') || '';
  const urlAiQuery = searchParams.get('ai') || '';
  const urlCategory = searchParams.get('category') || 'All';
  const urlSort = searchParams.get('sort') || 'trending';

  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [localSearch, setLocalSearch] = useState(urlSearch);
  const [selectedCategory, setSelectedCategory] = useState(urlCategory);
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [maxPrice, setMaxPrice] = useState<number>(90000);
  const [minRating, setMinRating] = useState<number>(0);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState(urlSort);
  const [aiSummary, setAiSummary] = useState<string | null>(null);

  useEffect(() => {
    setSelectedCategory(urlCategory);
    setSort(urlSort);
    setLocalSearch(urlSearch);
    setPage(1);
  }, [urlCategory, urlSort, urlSearch, urlAiQuery]);

  useEffect(() => {
    productService
      .getCategories()
      .then((res) => {
        if (res.success) setCategories(res.categories);
      })
      .catch(() => {});
  }, []);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    try {
      if (urlAiQuery) {
        const res = await aiService.naturalSearch(urlAiQuery);
        if (res.success) {
          setProducts(res.products);
          setTotal(res.products.length);
          setTotalPages(1);
          setAiSummary(res.intent.summary);
          const uniqueBrands = Array.from(new Set(res.products.map((p) => p.brand))).sort();
          setBrands(uniqueBrands);
        }
      } else {
        setAiSummary(null);
        const res = await productService.getProducts({
          search: urlSearch || undefined,
          category: selectedCategory !== 'All' ? selectedCategory : undefined,
          brand: selectedBrand !== 'All' ? selectedBrand : undefined,
          maxPrice: maxPrice < 90000 ? maxPrice : undefined,
          minRating: minRating > 0 ? minRating : undefined,
          inStock: inStockOnly ? true : undefined,
          sort,
          page,
          limit: 9
        });
        if (res.success) {
          setProducts(res.products);
          setTotal(res.total);
          setTotalPages(res.totalPages);
          setBrands(res.brands);
        }
      }
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [urlAiQuery, urlSearch, selectedCategory, selectedBrand, maxPrice, minRating, inStockOnly, sort, page]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const clearAllFilters = () => {
    setSelectedCategory('All');
    setSelectedBrand('All');
    setMaxPrice(90000);
    setMinRating(0);
    setInStockOnly(false);
    setSort('trending');
    setLocalSearch('');
    setPage(1);
    setSearchParams({});
  };

  const handleInlineSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams(searchParams);
    next.delete('ai');
    if (localSearch.trim()) {
      next.set('search', localSearch.trim());
    } else {
      next.delete('search');
    }
    setSearchParams(next);
  };

  const FilterPanel = (
    <div className="bg-white border border-black/5 rounded-[28px] p-5 space-y-5 shadow-2xs">
      <div className="flex items-center justify-between border-b border-black/5 pb-3">
        <h2 className="font-display text-sm font-bold text-[#111111]">Filters</h2>
        <button
          type="button"
          onClick={clearAllFilters}
          className="text-xs font-bold text-[#3A4D28] hover:underline cursor-pointer"
        >
          Clear All
        </button>
      </div>

      {/* Category */}
      <div className="space-y-2">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#666660]">Category</h3>
        <div className="space-y-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setPage(1);
            }}
            className={`w-full text-left px-3 py-2 rounded-full font-semibold cursor-pointer transition-colors ${
              selectedCategory === 'All'
                ? 'bg-[#111111] text-white'
                : 'text-[#575752] hover:bg-[#F4F4F0] hover:text-[#111111]'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat._id}
              type="button"
              onClick={() => {
                setSelectedCategory(cat.name);
                setPage(1);
              }}
              className={`w-full text-left px-3 py-2 rounded-full font-semibold cursor-pointer transition-colors ${
                selectedCategory === cat.name
                  ? 'bg-[#111111] text-white'
                  : 'text-[#575752] hover:bg-[#F4F4F0] hover:text-[#111111]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div className="space-y-2.5 pt-3 border-t border-black/5">
        <div className="flex items-center justify-between text-xs">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#666660]">Max Price</h3>
          <span className="font-display font-bold text-[#111111] tabular-nums">{formatINR(maxPrice)}</span>
        </div>
        <input
          type="range"
          min={1000}
          max={90000}
          step={1000}
          value={maxPrice}
          onChange={(e) => {
            setMaxPrice(Number(e.target.value));
            setPage(1);
          }}
          className="w-full accent-[#111111] cursor-pointer"
        />
        <div className="flex justify-between text-[11px] text-[#8A8A82] tabular-nums">
          <span>₹1,000</span>
          <span>₹90,000+</span>
        </div>
      </div>

      {/* Brand */}
      {brands.length > 0 && (
        <div className="space-y-2 pt-3 border-t border-black/5">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#666660]">Brand</h3>
          <select
            value={selectedBrand}
            onChange={(e) => {
              setSelectedBrand(e.target.value);
              setPage(1);
            }}
            className="w-full px-3.5 py-2.5 text-xs border border-black/10 rounded-full bg-[#F4F4F0] font-semibold text-[#111111] outline-none focus:border-[#111111]"
          >
            <option value="All">All Brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Rating */}
      <div className="space-y-2 pt-3 border-t border-black/5">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#666660]">Customer Rating</h3>
        <div className="space-y-1.5 text-xs">
          {[4.5, 4, 3, 0].map((r) => (
            <label key={r} className="flex items-center gap-2.5 cursor-pointer text-[#111111] font-medium">
              <input
                type="radio"
                name="minRating"
                checked={minRating === r}
                onChange={() => {
                  setMinRating(r);
                  setPage(1);
                }}
                className="accent-[#111111]"
              />
              <span>{r === 0 ? 'All Ratings' : `${r}★ & above`}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Stock Availability */}
      <div className="pt-3 border-t border-black/5">
        <label className="flex items-center gap-2.5 text-xs font-semibold text-[#111111] cursor-pointer">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => {
              setInStockOnly(e.target.checked);
              setPage(1);
            }}
            className="accent-[#111111]"
          />
          <span>Exclude Out of Stock</span>
        </label>
      </div>
    </div>
  );

  return (
    <div className="bg-[#F4F4F0] min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Mockup Left Screen Header: "Catalog" + Search + Category Pill Strip */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#111111] tracking-tight">
              Catalog
            </h1>

            <form
              onSubmit={handleInlineSearch}
              className="flex items-center bg-white border border-black/8 rounded-full px-4 py-2 w-full sm:w-80 shadow-2xs focus-within:border-[#111111]"
            >
              <FiSearch className="w-4 h-4 text-[#666660] mr-2 shrink-0" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Search catalog..."
                className="w-full text-xs sm:text-sm text-[#111111] placeholder:text-[#8A8A82] outline-none bg-transparent"
              />
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
                aria-label="Toggle filters"
                className="lg:hidden ml-2 p-1.5 rounded-full bg-[#F4F4F0] text-[#111111] cursor-pointer"
              >
                <FiFilter className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>

          {/* Horizontal Category Pill Strip */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setPage(1);
              }}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === 'All'
                  ? 'bg-[#111111] text-white'
                  : 'bg-white text-[#111111] border border-black/8 hover:border-[#111111]'
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat._id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.name);
                  setPage(1);
                }}
                className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === cat.name
                    ? 'bg-[#111111] text-white'
                    : 'bg-white text-[#111111] border border-black/8 hover:border-[#111111]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {aiSummary && (
          <div className="p-4 bg-white border border-black/8 rounded-3xl flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[#111111]">
              <FiZap className="w-4 h-4 text-[#3A4D28] shrink-0" />
              <span>
                <strong>AI Search:</strong> {aiSummary}
              </span>
            </div>
            <button
              type="button"
              onClick={clearAllFilters}
              className="px-3.5 py-1.5 rounded-full bg-[#111111] text-white font-bold shrink-0 cursor-pointer"
            >
              Reset
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Desktop Filter Sidebar */}
          <aside className="hidden lg:block lg:col-span-3 sticky top-22">{FilterPanel}</aside>

          {/* Main Product Listing */}
          <div className="lg:col-span-9 space-y-5">
            {/* Toolbar */}
            <div className="bg-white border border-black/5 rounded-full px-5 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
                  className="lg:hidden px-3.5 py-1.5 bg-[#EAEAE5] rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <FiFilter className="w-3.5 h-3.5" />
                  <span>Filters</span>
                </button>
                <p className="text-xs sm:text-sm text-[#575752]">
                  Showing <strong className="text-[#111111] tabular-nums">{products.length}</strong> of{' '}
                  <strong className="text-[#111111] tabular-nums">{total}</strong> items
                  {urlSearch ? ` for "${urlSearch}"` : ''}
                  {selectedCategory !== 'All' ? ` in ${selectedCategory}` : ''}
                </p>
              </div>

              {!urlAiQuery && (
                <div className="flex items-center gap-2 text-xs">
                  <label htmlFor="sortSelect" className="text-[#666660] font-medium">
                    Sort:
                  </label>
                  <select
                    id="sortSelect"
                    value={sort}
                    onChange={(e) => {
                      setSort(e.target.value);
                      setPage(1);
                    }}
                    className="px-3.5 py-1.5 border border-black/10 rounded-full bg-[#F4F4F0] font-bold text-[#111111] outline-none focus:border-[#111111]"
                  >
                    <option value="trending">Trending Now</option>
                    <option value="popularity">Popularity</option>
                    <option value="rating">Customer Rating</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                    <option value="newest">Newest First</option>
                  </select>
                </div>
              )}
            </div>

            {mobileFiltersOpen && (
              <div className="lg:hidden relative">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="mb-2 inline-flex items-center gap-1 text-xs font-bold text-[#111111]"
                >
                  <FiX className="w-4 h-4" /> Close Filters
                </button>
                {FilterPanel}
              </div>
            )}

            {/* Grid */}
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="h-88 bg-white border border-black/5 rounded-[28px] p-4">
                    <div className="w-full h-44 bg-[#EAEAE5] rounded-[22px] mb-4" />
                    <div className="h-4 bg-[#EAEAE5] rounded-full w-3/4 mx-auto mb-2" />
                    <div className="h-4 bg-[#EAEAE5] rounded-full w-1/2 mx-auto" />
                  </div>
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="bg-white border border-black/5 rounded-[28px] p-12 text-center space-y-4">
                <h3 className="font-display text-lg font-bold text-[#111111]">No matching products found</h3>
                <p className="text-xs text-[#666660]">
                  Try widening your INR price range or resetting category and brand filters.
                </p>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-6 py-2.5 bg-[#111111] text-white text-xs font-bold rounded-full cursor-pointer"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {products.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="bg-white border border-black/5 rounded-full p-2.5 flex items-center justify-between text-xs shadow-2xs">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-4 py-2 rounded-full bg-[#F4F4F0] hover:bg-[#111111] hover:text-white disabled:opacity-40 flex items-center gap-1 font-bold transition-colors cursor-pointer"
                >
                  <FiChevronLeft className="w-3.5 h-3.5" /> Previous
                </button>
                <span className="font-display font-bold text-[#111111] tabular-nums">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-4 py-2 rounded-full bg-[#F4F4F0] hover:bg-[#111111] hover:text-white disabled:opacity-40 flex items-center gap-1 font-bold transition-colors cursor-pointer"
                >
                  Next <FiChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
