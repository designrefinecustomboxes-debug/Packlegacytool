import { useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  estimateUnitPrice,
  formatDim,
  getBoardThickness,
  getBoxStyle,
  getMaterialStock,
  getSurfaceFinish,
} from '../data/catalog';
import type { BoxDesignState } from '../types/studio';

interface QuoteModalProps {
  design: BoxDesignState;
  onClose: () => void;
}

const QTY_TIERS = [50, 100, 250, 500, 1000, 2500, 5000];

export function QuoteModal({ design, onClose }: QuoteModalProps) {
  const style = getBoxStyle(design.styleId);
  const stock = getMaterialStock(design.outsideStockId);
  const finish = getSurfaceFinish(design.surfaceFinishId);
  const board = getBoardThickness(design.boardThicknessId);

  const hasFoil = design.elements.some((e) =>
    ['gold-foil', 'silver-foil', 'rose-foil', 'copper-foil', 'spot-uv'].includes(e.printFinish)
  );

  const [qty, setQty] = useState(500);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const unitPrice = estimateUnitPrice(
    design.styleId,
    design.dimensions,
    design.outsideStockId,
    design.surfaceFinishId,
    qty,
    hasFoil,
    Boolean(style.hasWindow && design.windowEnabled)
  );
  const totalPrice = (unitPrice * qty).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/image_6b148410.png"
              alt="Pack Legacy"
              className="h-7 w-auto object-contain"
            />
            <span className="h-5 w-px bg-slate-200" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Instant Packaging Quote</h2>
              <p className="text-[11px] text-slate-500">
                {design.name} · {style.shortName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#EBF5EE] text-[#1F7D44]">
              <Check className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900">Quote request prepared</h3>
            <p className="mt-1.5 max-w-md text-sm text-slate-600">
              We logged your specification for <span className="font-semibold">{qty.toLocaleString()} units</span> of{' '}
              <span className="font-semibold">{design.name}</span> at an estimated{' '}
              <span className="font-mono font-semibold">${unitPrice.toFixed(2)}/unit</span>.
              Your production dieline summary has been captured for <span className="font-medium">{email}</span>.
            </p>
            <button
              onClick={onClose}
              className="mt-6 cursor-pointer rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              Return to Studio
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="max-h-[82vh] overflow-y-auto p-6">
            {/* Spec summary grid */}
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-4">
              <div>
                <div className="text-slate-500">Dimensions</div>
                <div className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                  {formatDim(design.dimensions.length, design.unit).replace(/ .*/, '')}×
                  {formatDim(design.dimensions.width, design.unit).replace(/ .*/, '')}×
                  {formatDim(design.dimensions.height, design.unit)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Board</div>
                <div className="mt-0.5 font-medium text-slate-900">{board.name.split(' ')[0]}</div>
              </div>
              <div>
                <div className="text-slate-500">Stock</div>
                <div className="mt-0.5 font-medium text-slate-900">{stock.name}</div>
              </div>
              <div>
                <div className="text-slate-500">Finish</div>
                <div className="mt-0.5 font-medium text-slate-900">
                  {finish.name.split(' ')[0]}
                  {hasFoil ? ' + Foil' : ''}
                </div>
              </div>
            </div>

            {/* Quantity Tier Selector */}
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-800">Production Quantity</label>
                <span className="text-xs text-slate-500">Typical turnaround: 8–10 business days</span>
              </div>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                {QTY_TIERS.map((tier) => {
                  const p = estimateUnitPrice(
                    design.styleId,
                    design.dimensions,
                    design.outsideStockId,
                    design.surfaceFinishId,
                    tier,
                    hasFoil,
                    Boolean(style.hasWindow && design.windowEnabled)
                  );
                  const active = qty === tier;
                  return (
                    <button
                      type="button"
                      key={tier}
                      onClick={() => setQty(tier)}
                      className={`cursor-pointer rounded-lg border px-2 py-2 text-center transition-colors ${
                        active
                          ? 'border-teal-600 bg-teal-50 text-teal-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="font-mono text-xs font-semibold tabular-nums">{tier}</div>
                      <div className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
                        ${p.toFixed(2)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Price readout */}
            <div className="mt-4 flex items-center justify-between rounded-xl border border-teal-100 bg-teal-50/50 px-4 py-3">
              <div>
                <div className="text-xs text-teal-800">Estimated Subtotal ({qty.toLocaleString()} units)</div>
                <div className="text-[11px] text-teal-700/80">Includes digital dieline proofing & print setup</div>
              </div>
              <div className="text-right">
                <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">${totalPrice}</div>
                <div className="font-mono text-[11px] text-slate-600 tabular-nums">
                  ${unitPrice.toFixed(2)} / unit
                </div>
              </div>
            </div>

            {/* Contact info */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Morgan"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#1F7D44] focus:ring-2 focus:ring-[#EBF5EE]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Work Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@brand.com"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#1F7D44] focus:ring-2 focus:ring-[#EBF5EE]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">Brand / Company</label>
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Optional"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#1F7D44] focus:ring-2 focus:ring-[#EBF5EE]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">Finishing Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Custom inserts, Pantone spot colors, or delivery deadline..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#1F7D44] focus:ring-2 focus:ring-[#EBF5EE]"
                />
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-lg bg-[#1F7D44] px-5 py-2 text-xs font-semibold text-white hover:bg-[#176134]"
              >
                Submit Quote Request
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
