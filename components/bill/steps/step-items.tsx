"use client";

import React, { useState } from "react";
import { BillItem } from "@/lib/types/bill";
import {
  formatCurrency,
  formatNumberInput,
  getCurrencySymbol,
  parseNumberInput,
} from "@/lib/utils";
import { Plus, Trash2, Minus, Utensils, Pencil, Check, X, AlertCircle } from "lucide-react";

interface StepItemsProps {
  items: BillItem[];
  currency: string;
  onChange: (items: BillItem[]) => void;
  stepError?: string | null;
}

export function StepItems({ items, currency, onChange, stepError }: StepItemsProps) {
  const [itemName, setItemName] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [unitPrice, setUnitPrice] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);

  // Inline edit state for existing items
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editQty, setEditQty] = useState(1);
  const [editPrice, setEditPrice] = useState("");

  const currencySymbol = getCurrencySymbol(currency);

  const addItem = () => {
    const trimmed = itemName.trim();
    const priceNum = parseNumberInput(unitPrice);

    if (!trimmed) {
      setFieldError("Masukkan nama menu makanan atau minuman terlebih dahulu.");
      return;
    }
    if (isNaN(priceNum) || priceNum <= 0) {
      setFieldError(`Masukkan harga satuan lebih dari ${currencySymbol} 0.`);
      return;
    }

    setFieldError(null);
    const safeQty = Math.max(1, quantity);
    const newItem: BillItem = {
      id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      quantity: safeQty,
      unitPrice: priceNum,
      totalPrice: safeQty * priceNum,
      assignments: [],
    };

    onChange([...items, newItem]);
    setItemName("");
    setQuantity(1);
    setUnitPrice("");
  };

  const updateItemQty = (id: string, newQty: number) => {
    if (newQty < 1) return;
    onChange(
      items.map((it) =>
        it.id === id
          ? { ...it, quantity: newQty, totalPrice: newQty * it.unitPrice }
          : it
      )
    );
  };

  const startEditItem = (item: BillItem) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditQty(item.quantity);
    setEditPrice(formatNumberInput(item.unitPrice));
  };

  const saveEditItem = (id: string) => {
    const trimmed = editName.trim();
    const priceNum = parseNumberInput(editPrice);
    if (!trimmed || priceNum <= 0) return;

    const safeQty = Math.max(1, editQty);
    onChange(
      items.map((it) =>
        it.id === id
          ? {
              ...it,
              name: trimmed,
              quantity: safeQty,
              unitPrice: priceNum,
              totalPrice: safeQty * priceNum,
            }
          : it
      )
    );
    setEditingId(null);
  };

  const removeItem = (id: string) => {
    if (editingId === id) setEditingId(null);
    onChange(items.filter((it) => it.id !== id));
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Daftar Menu & Harga
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Masukkan menu yang dipesan beserta jumlah dan harga satuannya.
        </p>
      </div>

      {/* Add Item Form Card */}
      <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm space-y-4">
        <div>
          <label
            htmlFor="item-name"
            className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5"
          >
            Nama Menu
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Utensils className="w-4 h-4" aria-hidden="true" />
            </div>
            <input
              id="item-name"
              name="item-name"
              type="text"
              autoComplete="off"
              value={itemName}
              onChange={(e) => {
                setItemName(e.target.value);
                if (fieldError) setFieldError(null);
              }}
              placeholder="Contoh: Nasi Goreng Spesial…"
              className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none min-touch-target"
            />
          </div>
        </div>

        <div className="grid grid-cols-12 gap-3 items-end">
          {/* Quantity stepper */}
          <div className="col-span-5 sm:col-span-4">
            <label
              htmlFor="item-qty"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5"
            >
              Jumlah (Qty)
            </label>
            <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl p-1 min-h-[48px] h-12">
              <button
                type="button"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="w-8 h-8 shrink-0 rounded-lg bg-white dark:bg-slate-700 shadow-xs border border-slate-200 dark:border-slate-600 flex items-center justify-center text-slate-600 dark:text-slate-200 hover:text-slate-900 active:scale-90 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                aria-label="Kurangi jumlah"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <input
                id="item-qty"
                type="number"
                inputMode="numeric"
                min="1"
                max="999"
                value={quantity}
                onFocus={(e) => e.target.select()}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "") {
                    setQuantity(1);
                    return;
                  }
                  const parsed = parseInt(val, 10);
                  if (!isNaN(parsed)) {
                    setQuantity(Math.max(1, Math.min(999, parsed)));
                  }
                }}
                className="w-full min-w-0 text-center font-bold text-sm sm:text-base text-slate-900 dark:text-white bg-transparent focus:outline-none px-1 tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
              <button
                type="button"
                onClick={() => setQuantity(Math.min(999, quantity + 1))}
                className="w-8 h-8 shrink-0 rounded-lg bg-white dark:bg-slate-700 shadow-xs border border-slate-200 dark:border-slate-600 flex items-center justify-center text-slate-600 dark:text-slate-200 hover:text-slate-900 active:scale-90 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                aria-label="Tambah jumlah"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Unit Price */}
          <div className="col-span-7 sm:col-span-5">
            <label
              htmlFor="unit-price"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5"
            >
              Harga Satuan
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-xs font-bold text-slate-400">
                {currencySymbol}
              </span>
              <input
                id="unit-price"
                name="unit-price"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="25.000"
                value={unitPrice}
                onChange={(e) => {
                  const num = parseNumberInput(e.target.value);
                  setUnitPrice(num > 0 ? formatNumberInput(num) : "");
                  if (fieldError) setFieldError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addItem();
                  }
                }}
                className="w-full pl-10 pr-3 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white text-sm tabular-nums focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none min-touch-target"
              />
            </div>
          </div>

          {/* Add Button */}
          <div className="col-span-12 sm:col-span-3">
            <button
              type="button"
              onClick={addItem}
              className="w-full py-3 bg-sky-600 hover:bg-sky-700 active:scale-95 text-white font-bold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-sky-500"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah</span>
            </button>
          </div>
        </div>

        {(fieldError || stepError) && (
          <div
            role="alert"
            className="p-2.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 rounded-xl text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{fieldError || stepError}</span>
          </div>
        )}
      </div>

      {/* Items List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          <span>{items.length} Menu Tercatat</span>
        </div>

        {items.length === 0 ? (
          <div className="p-8 text-center bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-700 rounded-3xl">
            <Utensils className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
              Belum ada menu yang ditambahkan
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              Gunakan form di atas untuk menambahkan menu pesanan.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => {
              const isEditing = editingId === item.id;

              if (isEditing) {
                return (
                  <div
                    key={item.id}
                    className="p-3.5 bg-sky-50/80 dark:bg-sky-950/40 border border-sky-300 dark:border-sky-800 rounded-2xl space-y-2.5"
                  >
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      aria-label="Edit nama menu"
                      placeholder="Nama menu…"
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <div className="w-20">
                        <input
                          type="number"
                          inputMode="numeric"
                          min="1"
                          value={editQty}
                          onChange={(e) =>
                            setEditQty(Math.max(1, parseInt(e.target.value, 10) || 1))
                          }
                          aria-label="Edit jumlah"
                          className="w-full px-2.5 py-2 text-center text-sm font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white tabular-nums focus:ring-2 focus:ring-sky-500 focus:outline-none"
                        />
                      </div>
                      <div className="relative flex-1">
                        <span className="absolute inset-y-0 left-0 pl-2.5 flex items-center text-xs font-bold text-slate-400">
                          {currencySymbol}
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={editPrice}
                          onChange={(e) => {
                            const num = parseNumberInput(e.target.value);
                            setEditPrice(num > 0 ? formatNumberInput(num) : "");
                          }}
                          aria-label="Edit harga satuan"
                          className="w-full pl-9 pr-2.5 py-2 text-right text-sm font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white tabular-nums focus:ring-2 focus:ring-sky-500 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => saveEditItem(item.id)}
                        aria-label="Simpan perubahan menu"
                        className="p-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl shadow-xs min-touch-target flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label="Batal edit menu"
                        className="p-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl min-touch-target flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={item.id}
                  className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-center justify-between gap-2 shadow-xs"
                >
                  <div className="flex-1 min-w-0 pr-1">
                    <h3 className="font-bold text-slate-900 dark:text-white text-sm truncate">
                      {item.name}
                    </h3>
                    <div className="flex items-center gap-1.5 mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>
                        {item.quantity} × {formatCurrency(item.unitPrice, currency)}
                      </span>
                      <span>=</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {formatCurrency(item.totalPrice, currency)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg p-0.5 bg-slate-50 dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() => updateItemQty(item.id, item.quantity - 1)}
                        className="w-7 h-7 rounded bg-white dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-200 hover:text-slate-900 active:scale-90 transition-transform shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                        aria-label={`Kurangi jumlah ${item.name}`}
                      >
                        <Minus className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <span className="min-w-[26px] px-1 text-center font-bold text-xs text-slate-800 dark:text-slate-200 tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateItemQty(item.id, item.quantity + 1)}
                        className="w-7 h-7 rounded bg-white dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-200 hover:text-slate-900 active:scale-90 transition-transform shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                        aria-label={`Tambah jumlah ${item.name}`}
                      >
                        <Plus className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => startEditItem(item)}
                      className="p-2 text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/60 rounded-xl transition-colors min-touch-target flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                      aria-label={`Edit ${item.name}`}
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-xl transition-colors min-touch-target flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                      aria-label={`Hapus ${item.name}`}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
