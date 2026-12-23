'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Package,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Pencil,
  Trash2,
  Search,
  X,
  Check,
  Boxes,
  AlertTriangle,
} from 'lucide-react';
import ConditionBadge, { ConditionType } from '@/components/ConditionBadge';
import { Product } from '@/components/ProductCard';
import StatCards from '@/components/admin/StatCards';

interface AdminProduct extends Product {
  is_active?: boolean;
  testing_checklist?: Record<string, string> | null;
}

const INITIAL_MOCK_INVENTORY: AdminProduct[] = [
  {
    id: 'b1',
    title: 'MacBook Pro 16" Apple M2 Pro (16GB, 512GB SSD)',
    slug: 'macbook-pro-16-m2-pro',
    category: 'Laptops',
    condition: 'UK_USED_GRADE_A',
    price: 1250000,
    stock_quantity: 4,
    specs: { processor: 'Apple M2 Pro', ram: '16GB', storage: '512GB SSD', battery_health: '94%' },
    images: ['https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=400&q=80'],
    is_active: true,
  },
  {
    id: 'b2',
    title: 'Dell XPS 15 9520 (Intel i7 12th Gen, 16GB, 512GB)',
    slug: 'dell-xps-15-9520',
    category: 'Laptops',
    condition: 'UK_USED_GRADE_B',
    price: 780000,
    stock_quantity: 2,
    specs: { processor: 'Intel Core i7', ram: '16GB', storage: '512GB SSD', battery_health: '86%' },
    images: ['https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&w=400&q=80'],
    is_active: true,
  },
  {
    id: 'b3',
    title: 'HP Pavilion 15 (Ryzen 5, 8GB, 256GB SSD)',
    slug: 'hp-pavilion-15-ryzen',
    category: 'Laptops',
    condition: 'NEW',
    price: 490000,
    stock_quantity: 6,
    specs: { processor: 'AMD Ryzen 5', ram: '8GB', storage: '256GB SSD' },
    images: ['https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=400&q=80'],
    is_active: true,
  },
];

const inputClass =
  'w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200 text-xs focus:outline-none focus:border-indigo-500';

export default function AdminInventory() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pendingReviews, setPendingReviews] = useState<Set<string>>(new Set());
  const [pendingCreates, setPendingCreates] = useState(0);

  // Create form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Laptops');
  const [condition, setCondition] = useState<ConditionType>('NEW');
  const [price, setPrice] = useState(300000);
  const [stock, setStock] = useState(5);
  const [processor, setProcessor] = useState('');
  const [ram, setRam] = useState('');
  const [storage, setStorage] = useState('');
  const [batteryHealth, setBatteryHealth] = useState('100%');
  const [screenSize, setScreenSize] = useState('');
  const [gpu, setGpu] = useState('');
  const [os, setOs] = useState('');
  const [description, setDescription] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [imagesInput, setImagesInput] = useState('');
  const [screenPass, setScreenPass] = useState(true);
  const [keyboardPass, setKeyboardPass] = useState(true);
  const [thermalsPass, setThermalsPass] = useState(true);
  const [portsPass, setPortsPass] = useState(true);

  // Edit modal state
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('Laptops');
  const [editCondition, setEditCondition] = useState<ConditionType>('NEW');
  const [editPrice, setEditPrice] = useState(0);
  const [editStock, setEditStock] = useState(0);
  const [editActive, setEditActive] = useState(true);
  const [editDescription, setEditDescription] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editImages, setEditImages] = useState('');
  const [saving, setSaving] = useState(false);

  const loadProducts = async () => {
    try {
      setLoading(true);
      setError(null);
      const [res, requestsRes] = await Promise.all([
        fetch('/api/products?all=1'),
        fetch('/api/admin/change-requests'),
      ]);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load products');
      setProducts(data.length > 0 ? (data as AdminProduct[]) : INITIAL_MOCK_INVENTORY);

      if (requestsRes.ok) {
        const requests = await requestsRes.json();
        setPendingReviews(
          new Set(
            requests
              .filter((r: any) => r.status === 'pending' && r.product_id)
              .map((r: any) => r.product_id as string)
          )
        );
        setPendingCreates(
          requests.filter((r: any) => r.status === 'pending' && r.request_type === 'create').length
        );
      }
    } catch (err: any) {
      console.warn('Unable to query products. Displaying fallbacks.', err);
      setProducts(INITIAL_MOCK_INVENTORY);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      [p.title, p.category, p.slug, p.condition].join(' ').toLowerCase().includes(q)
    );
  }, [products, search]);

  const stats = useMemo(() => {
    const active = products.filter((p) => p.is_active !== false).length;
    const soldOut = products.filter((p) => p.stock_quantity <= 0).length;
    const low = products.filter((p) => p.stock_quantity > 0 && p.stock_quantity <= 2).length;
    const units = products.reduce((sum, p) => sum + (p.stock_quantity || 0), 0);
    const value = products.reduce((sum, p) => sum + Number(p.price) * (p.stock_quantity || 0), 0);
    return { active, soldOut, low, units, value };
  }, [products]);

  const patchProduct = async (body: Record<string, unknown>) => {
    const res = await fetch('/api/products', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to update product');
    return data as AdminProduct;
  };

  const handleUpdateStock = async (productId: string, newStock: number) => {
    if (newStock < 0) return;
    try {
      await patchProduct({ id: productId, stock_quantity: newStock });
      setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, stock_quantity: newStock } : p)));
    } catch (err) {
      console.warn('Stock update failed.', err);
    }
  };

  const handleToggleActive = async (product: AdminProduct) => {
    const next = product.is_active === false;
    try {
      await patchProduct({ id: product.id, is_active: next });
      setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, is_active: next } : p)));
    } catch (err: any) {
      setError(err?.message || 'Could not change the listing state.');
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title) return;

    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const newProd = {
      title,
      slug,
      category,
      condition,
      price,
      stock_quantity: stock,
      description: description.trim() || null,
      tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
      specs: {
        processor,
        ram,
        storage,
        screen: screenSize,
        gpu,
        os,
        battery_health: condition !== 'NEW' ? batteryHealth : undefined,
      },
      testing_checklist:
        condition !== 'NEW'
          ? {
              screen: screenPass ? 'Pass' : 'Fail',
              keyboard: keyboardPass ? 'Pass' : 'Fail',
              thermals: thermalsPass ? 'Pass' : 'Fail',
              ports: portsPass ? 'Pass' : 'Fail',
            }
          : undefined,
      images: imagesInput
        .split(/\r?\n/)
        .map((u) => u.trim())
        .filter(Boolean),
      is_active: true,
    };

    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newProd),
      });
      const data = await res.json();
      if (res.status === 202) {
        alert(data.message || 'Submitted for review.');
        setPendingCreates((n) => n + 1);
      } else {
        if (!res.ok) throw new Error(data.error || 'Failed to create product');
        setProducts((prev) => [data as AdminProduct, ...prev]);
        setError(null);
      }
    } catch (err: any) {
      setError(err?.message || 'Could not create the listing.');
    }

    setTitle('');
    setProcessor('');
    setRam('');
    setStorage('');
    setBatteryHealth('100%');
    setScreenSize('');
    setGpu('');
    setOs('');
    setDescription('');
    setTagsInput('');
    setImagesInput('');
    setShowAddForm(false);
  };

  const openEdit = (product: AdminProduct) => {
    setEditing(product);
    setEditTitle(product.title);
    setEditCategory(product.category);
    setEditCondition(product.condition);
    setEditPrice(Number(product.price));
    setEditStock(product.stock_quantity);
    setEditActive(product.is_active !== false);
    setEditDescription(product.description ?? '');
    setEditTags((product.tags ?? []).join(', '));
    setEditImages((product.images ?? []).join('\n'));
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      const updated: any = await patchProduct({
        id: editing.id,
        title: editTitle,
        category: editCategory,
        condition: editCondition,
        price: editPrice,
        stock_quantity: editStock,
        is_active: editActive,
        description: editDescription,
        tags: editTags.split(',').map((t) => t.trim()).filter(Boolean),
        images: editImages
          .split(/\r?\n/)
          .map((u) => u.trim())
          .filter(Boolean),
      });
      const applied = updated.product ?? updated;
      setProducts((prev) =>
        prev.map((p) => (p.id === editing.id ? { ...p, ...applied } : p))
      );
      if (updated.pendingReview) {
        alert(updated.message || 'Price change submitted for review.');
      }
      setEditing(null);
    } catch (err: any) {
      setError(err?.message || 'Could not save the product.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product: AdminProduct) => {
    if (!confirm(`Delete "${product.title}"? This cannot be undone.`)) return;
    setError(null);
    try {
      const res = await fetch(`/api/products?id=${encodeURIComponent(product.id)}`, { method: 'DELETE' });
      const data = await res.json();

      // Store managers get 202: the delete is queued for a super admin.
      if (res.status === 202) {
        setPendingReviews((prev) => new Set(prev).add(product.id));
        alert(data.message || 'Deletion submitted for review.');
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Failed to delete product');
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
    } catch (err: any) {
      setError(err?.message || 'Could not delete the product.');
    }
  };

  return (
    <div className="space-y-6">
      <StatCards
        items={[
          { label: 'Listings', value: String(products.length), hint: `${stats.active} active`, icon: Package },
          { label: 'Stock Units', value: String(stats.units), hint: 'across all listings', icon: Boxes, tone: 'text-emerald-400' },
          { label: 'Low / Out', value: `${stats.low} / ${stats.soldOut}`, hint: 'low stock / sold out', icon: AlertTriangle, tone: 'text-amber-400' },
          { label: 'Catalog Value', value: `₦${stats.value.toLocaleString('en-NG')}`, hint: 'price × stock', icon: CheckCircle2, tone: 'text-indigo-400' },
        ]}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <h3 className="font-bold text-base text-slate-200 flex items-center gap-1.5">
          <Package className="w-5 h-5 text-indigo-400" />
          Storefront Inventory Manager
        </h3>

        <div className="flex items-center gap-2">
          <div className="relative">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search inventory..."
              className="text-xs bg-slate-950 border border-slate-800 rounded-lg py-2 pl-8 pr-3 text-slate-200 focus:outline-none focus:border-indigo-500 w-48"
            />
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
          </div>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="px-4 py-2 bg-indigo-500 hover:bg-indigo-600 font-semibold text-white rounded-lg text-xs transition-colors flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Product
          </button>
          <button
            onClick={loadProducts}
            className="p-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-400 rounded-lg"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {pendingCreates > 0 && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {pendingCreates} new listing(s) waiting for super admin review.
        </div>
      )}

      {/* Add Product Form */}
      {showAddForm && (
        <div className="glass-panel p-6 rounded-xl border border-indigo-500/20 space-y-4 animate-fadeIn">
          <h4 className="font-bold text-sm text-slate-200">Create New Catalog Listing</h4>
          <form onSubmit={handleCreateProduct} className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-slate-400 block">Product Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Dell Latitude 7490 (Core i5, 8GB RAM)"
                className={inputClass}
              />
            </div>

            <div className="space-y-1">
              <label className="text-slate-400 block">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
                <option value="Laptops">Laptops</option>
                <option value="Accessories">Accessories</option>
                <option value="Solar Inverters">Solar Inverters</option>
                <option value="Batteries">Batteries</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-slate-400 block">Condition</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as ConditionType)}
                className={inputClass}
              >
                <option value="NEW">Brand New</option>
                <option value="UK_USED_GRADE_A">UK Used - Grade A</option>
                <option value="UK_USED_GRADE_B">UK Used - Grade B</option>
                <option value="SECOND_HAND">Local Second Hand</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-slate-400 block">Price (₦)</label>
              <input type="number" required value={price} onChange={(e) => setPrice(Number(e.target.value))} className={inputClass} />
            </div>

            <div className="space-y-1">
              <label className="text-slate-400 block">In-Stock Quantity</label>
              <input type="number" required value={stock} onChange={(e) => setStock(Number(e.target.value))} className={inputClass} />
            </div>

            <div className="sm:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-slate-400 block">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Condition notes, what's included, warranty details..."
                  className={`${inputClass} resize-none`}
                />
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 block">Tags (comma separated)</label>
                <input
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="gaming, 16gb ram, warranty"
                  className={inputClass}
                />
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 block">Image URLs (one per line)</label>
                <textarea
                  rows={2}
                  value={imagesInput}
                  onChange={(e) => setImagesInput(e.target.value)}
                  placeholder="https://.../front.jpg&#10;https://.../keyboard.jpg"
                  className={`${inputClass} resize-none`}
                />
              </div>
            </div>

            <div className="sm:col-span-3 pt-3 border-t border-slate-850 space-y-2">
              <h5 className="font-bold text-[10px] uppercase text-indigo-400 tracking-wider">Specifications</h5>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Processor', value: processor, set: setProcessor, ph: 'Intel i7 11th Gen' },
                  { label: 'Memory RAM', value: ram, set: setRam, ph: '16GB' },
                  { label: 'Storage', value: storage, set: setStorage, ph: '512GB SSD' },
                  { label: 'Screen', value: screenSize, set: setScreenSize, ph: '15.6\" FHD' },
                  { label: 'Graphics', value: gpu, set: setGpu, ph: 'RTX 3050' },
                  { label: 'Operating system', value: os, set: setOs, ph: 'Windows 11 Pro' },
                ].map((f) => (
                  <div key={f.label} className="space-y-1">
                    <label className="text-slate-400 block">{f.label}</label>
                    <input type="text" value={f.value} onChange={(e) => f.set(e.target.value)} placeholder={f.ph} className={inputClass} />
                  </div>
                ))}
                {condition !== 'NEW' && (
                  <div className="space-y-1">
                    <label className="text-slate-400 block">Battery Health</label>
                    <input type="text" value={batteryHealth} onChange={(e) => setBatteryHealth(e.target.value)} placeholder="92%" className={inputClass} />
                  </div>
                )}
              </div>
            </div>

            {condition !== 'NEW' && (
              <div className="sm:col-span-3 pt-3 border-t border-slate-850 space-y-2">
                <h5 className="font-bold text-[10px] uppercase text-indigo-400 tracking-wider">Quality Inspection Checklist</h5>
                <div className="flex gap-4">
                  {[
                    { label: 'Screen Pass', checked: screenPass, set: setScreenPass },
                    { label: 'Keyboard Pass', checked: keyboardPass, set: setKeyboardPass },
                    { label: 'Thermals Pass', checked: thermalsPass, set: setThermalsPass },
                    { label: 'Ports Pass', checked: portsPass, set: setPortsPass },
                  ].map((c) => (
                    <label key={c.label} className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={c.checked} onChange={(e) => c.set(e.target.checked)} className="accent-indigo-500" />
                      {c.label}
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="sm:col-span-3 flex justify-end gap-2 pt-4">
              <button type="button" onClick={() => setShowAddForm(false)} className="px-4 py-2 rounded bg-slate-900 border border-slate-800 text-slate-400">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-white rounded font-bold cursor-pointer">
                Insert to Inventory
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Inventory table */}
      <div className="glass-panel rounded-xl border border-slate-800 overflow-hidden">
        {loading ? (
          <div className="text-center py-20 text-slate-500 text-sm">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-400" />
            Loading catalog details...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950/70 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="p-4">Product Info</th>
                  <th className="p-4">Condition</th>
                  <th className="p-4">Price</th>
                  <th className="p-4 text-center">Stock</th>
                  <th className="p-4">State</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850 text-slate-350">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-slate-500">No listings match this view.</td>
                  </tr>
                ) : (
                  filtered.map((prod) => (
                    <tr key={prod.id} className="hover:bg-slate-900/30 transition-colors">
                      <td className="p-4">
                        <span className="font-bold text-slate-200 block text-sm">{prod.title}</span>
                        <span className="text-[10px] text-slate-500">{prod.category} • slug: {prod.slug}</span>
                      </td>
                      <td className="p-4">
                        <ConditionBadge condition={prod.condition} className="py-0.5 text-[9px]" />
                      </td>
                      <td className="p-4 font-bold text-slate-200">₦{Number(prod.price).toLocaleString('en-NG')}</td>
                      <td className="p-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleUpdateStock(prod.id, prod.stock_quantity - 1)}
                            className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 text-xs font-bold"
                          >
                            -
                          </button>
                          <span className="w-8 text-center text-sm font-bold text-slate-200">{prod.stock_quantity}</span>
                          <button
                            onClick={() => handleUpdateStock(prod.id, prod.stock_quantity + 1)}
                            className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 text-xs font-bold"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="p-4">
                        <button
                          onClick={() => handleToggleActive(prod)}
                          className={`inline-flex items-center gap-1 font-semibold ${
                            prod.is_active === false ? 'text-slate-500' : 'text-emerald-400'
                          }`}
                        >
                          {prod.is_active === false ? <XCircle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                          {prod.is_active === false ? 'Hidden' : 'Live'}
                        </button>
                        {prod.stock_quantity <= 0 && (
                          <span className="block text-[9px] text-rose-400 font-semibold mt-0.5">Sold out</span>
                        )}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openEdit(prod)}
                            aria-label="Edit product"
                            className="p-1.5 rounded text-slate-500 hover:text-indigo-400 hover:bg-slate-800 transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {pendingReviews.has(prod.id) ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[9px] font-bold uppercase tracking-wider">
                              Pending review
                            </span>
                          ) : (
                            <button
                              onClick={() => handleDelete(prod)}
                              aria-label="Delete product"
                              className="p-1.5 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleEditSave} className="glass-panel p-6 rounded-xl border border-indigo-500/25 max-w-md w-full space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-sm text-slate-200">Edit listing</h4>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-500 hover:text-slate-300">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-slate-400 block">Title</label>
              <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className={inputClass} required />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-slate-400 block">Category</label>
                <select value={editCategory} onChange={(e) => setEditCategory(e.target.value)} className={inputClass}>
                  <option value="Laptops">Laptops</option>
                  <option value="Accessories">Accessories</option>
                  <option value="Solar Inverters">Solar Inverters</option>
                  <option value="Batteries">Batteries</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 block">Condition</label>
                <select
                  value={editCondition}
                  onChange={(e) => setEditCondition(e.target.value as ConditionType)}
                  className={inputClass}
                >
                  <option value="NEW">Brand New</option>
                  <option value="UK_USED_GRADE_A">UK Used - Grade A</option>
                  <option value="UK_USED_GRADE_B">UK Used - Grade B</option>
                  <option value="SECOND_HAND">Local Second Hand</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 block">Price (₦)</label>
                <input type="number" value={editPrice} onChange={(e) => setEditPrice(Number(e.target.value))} className={inputClass} required />
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 block">Stock</label>
                <input type="number" value={editStock} onChange={(e) => setEditStock(Number(e.target.value))} className={inputClass} required />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-slate-400 block">Description</label>
              <textarea
                rows={2}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className={`${inputClass} resize-none`}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-slate-400 block">Tags (comma separated)</label>
                <input value={editTags} onChange={(e) => setEditTags(e.target.value)} className={inputClass} />
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 block">Image URLs (one per line)</label>
                <textarea
                  rows={2}
                  value={editImages}
                  onChange={(e) => setEditImages(e.target.value)}
                  className={`${inputClass} resize-none`}
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input type="checkbox" checked={editActive} onChange={(e) => setEditActive(e.target.checked)} className="accent-indigo-500" />
              Visible on the storefront
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded bg-slate-900 border border-slate-800 text-slate-400">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-white rounded font-bold disabled:opacity-60">
                {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                Save changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
