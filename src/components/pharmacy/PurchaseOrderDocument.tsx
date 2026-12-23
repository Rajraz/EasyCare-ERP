import React from 'react';
import { HospitalProfile, PurchaseOrder, PurchaseOrderStatus } from '../../types/hospital';
import { formatCurrency } from '../../lib/utils';
import { Badge } from '../common/Badge';

interface PurchaseOrderDocumentProps {
  po: PurchaseOrder;
  hospitalProfile?: HospitalProfile | null;
  /** DOM id used by the print helper to find this preview. */
  contentId?: string;
}

const labelize = (value: string) => value.replace(/_/g, ' ');

function poBadgeVariant(status: PurchaseOrderStatus): 'warning' | 'info' | 'success' | 'danger' | 'neutral' {
  if (status === 'completed') return 'success';
  if (status === 'approved') return 'info';
  if (status === 'partially_received') return 'warning';
  if (status === 'pending_approval') return 'warning';
  if (status === 'cancelled') return 'danger';
  return 'neutral';
}

/**
 * Shared on-screen preview for View / Print and Share.
 * The same markup is cloned by the print helper, so the printed PO,
 * the View PO preview and the Share PO preview always stay identical.
 */
export const PurchaseOrderDocument: React.FC<PurchaseOrderDocumentProps> = ({
  po,
  hospitalProfile,
  contentId,
}) => {
  return (
    <div id={contentId} className="po-print-paper space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
            Purchase Order
          </p>
          <h2 className="text-base font-semibold text-zinc-900 dark:text-white mt-0.5">
            {hospitalProfile?.hospitalName || 'Easy Care Hospital'}
          </h2>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
            {hospitalProfile?.address || 'Pharmacy Procurement Department'}
          </p>
          {hospitalProfile?.gstin && (
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">GSTIN: {hospitalProfile.gstin}</p>
          )}
        </div>
        <div className="text-right">
          <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            PO Number
          </span>
          <p className="font-mono font-semibold text-zinc-900 dark:text-white mt-0.5">{po.poNumber}</p>
        </div>
      </div>

      <div className="bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-4">
        <div>
          <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Supplier</span>
          <p className="font-medium text-zinc-900 dark:text-white mt-0.5">{po.vendorName}</p>
          {po.vendorContact && (
            <p className="text-[10px] text-zinc-500 dark:text-zinc-400 break-words">{po.vendorContact}</p>
          )}
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Status</span>
          <div className="mt-0.5">
            <Badge variant={poBadgeVariant(po.status)} size="sm">
              <span className="capitalize">{labelize(po.status)}</span>
            </Badge>
          </div>
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Payment Terms</span>
          <p className="font-medium text-zinc-900 dark:text-white mt-0.5">{po.paymentTerms || '—'}</p>
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Expected Delivery
          </span>
          <p className="font-medium text-zinc-900 dark:text-white mt-0.5 tabular-nums">{po.expectedDeliveryDate}</p>
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Order Date</span>
          <p className="font-medium text-zinc-900 dark:text-white mt-0.5 tabular-nums">{po.orderDate}</p>
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Vendor GSTIN</span>
          <p className="font-mono font-medium text-zinc-900 dark:text-white mt-0.5">{po.vendorGstin || '—'}</p>
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Created By</span>
          <p className="font-medium text-zinc-900 dark:text-white mt-0.5">{po.createdBy}</p>
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Department</span>
          <p className="font-medium text-zinc-900 dark:text-white mt-0.5">{po.department || 'Pharmacy'}</p>
        </div>
      </div>

      <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-x-auto">
        <table className="po-print-table w-full text-left text-xs">
          <thead className="bg-zinc-50 dark:bg-zinc-900 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
            <tr>
              <th className="py-2.5 px-3 w-12 text-center">S.No</th>
              <th className="py-2.5 px-3">Medicine</th>
              <th className="py-2.5 px-3 text-center">Qty</th>
              <th className="py-2.5 px-3 text-right">Rate</th>
              <th className="py-2.5 px-3 text-right">GST</th>
              <th className="py-2.5 px-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {po.items.map((item, idx) => (
              <tr key={item.id}>
                <td className="py-2.5 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                <td className="py-2.5 px-3 font-medium text-zinc-900 dark:text-white">{item.itemName}</td>
                <td className="py-2.5 px-3 text-center tabular-nums">{item.quantity}</td>
                <td className="py-2.5 px-3 text-right tabular-nums">{formatCurrency(item.unitPrice)}</td>
                <td className="py-2.5 px-3 text-right tabular-nums">{item.taxRatePercent}%</td>
                <td className="py-2.5 px-3 text-right font-semibold tabular-nums">{formatCurrency(item.totalPrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {po.notes && (
        <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Notes: </span>
          {po.notes}
        </p>
      )}

      <div className="flex justify-end">
        <div className="w-full sm:w-80 space-y-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 p-4">
          <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
            <span>Subtotal (Taxable Value)</span>
            <span className="font-medium text-zinc-900 dark:text-white tabular-nums">{formatCurrency(po.subtotal)}</span>
          </div>
          {po.discountTotal > 0 && (
            <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
              <span>Discount</span>
              <span className="font-medium tabular-nums">-{formatCurrency(po.discountTotal)}</span>
            </div>
          )}
          <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
            <span>Total GST</span>
            <span className="font-medium text-zinc-900 dark:text-white tabular-nums">{formatCurrency(po.taxTotal)}</span>
          </div>
          <div className="mt-2 p-3 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 flex items-center justify-between">
            <span className="font-medium text-blue-900 dark:text-blue-200 uppercase tracking-wide">Total Net Amount</span>
            <span className="text-base font-bold text-blue-700 dark:text-blue-300 tabular-nums">
              {formatCurrency(po.grandTotal)}
            </span>
          </div>
        </div>
      </div>

      {/* Footer: Approval Details below Net Amount (shown in View, Print & Share) */}
      <div className="border-t border-zinc-200 dark:border-zinc-800 pt-4 mt-2 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 py-3 flex-1 max-w-lg">
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Approved By
            </span>
            <p className="font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
              {po.approvedBy || 'Awaiting approval'}
            </p>
          </div>
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Approved At
            </span>
            <p className="font-medium text-zinc-900 dark:text-white mt-0.5 tabular-nums">
              {po.approvedAt || (po.approvedBy ? 'Not recorded' : 'Pending approval')}
            </p>
          </div>
        </div>
        <div className="text-left sm:text-right text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0">
          <div className="sm:ml-auto w-44 border-b border-zinc-300 dark:border-zinc-700 mb-1.5 h-6" />
          <p className="font-medium text-zinc-700 dark:text-zinc-300">Authorized Signatory</p>
          <p className="text-[10px]">{po.approvedBy ? `Digitally approved by ${po.approvedBy}` : 'Pending approval'}</p>
        </div>
      </div>
    </div>
  );
};
