import { useRef, useState } from 'react';
import { Download, RotateCcw, Trash2, Upload } from 'lucide-react';
import { AppData, BusinessSettings } from '../types';
import { tr } from '../i18n';
import { getTodayISO } from '../utils/format';
import { ActionResult } from '../hooks/useAppStore';
import { ConfirmDialog } from './ConfirmDialog';

interface SettingsViewProps {
  data: AppData;
  onUpdateSettings: (next: BusinessSettings) => void;
  onImportBackup: (rawJson: string) => ActionResult;
  onClearSampleData: () => void;
  onResetAllData: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function SettingsView({
  data,
  onUpdateSettings,
  onImportBackup,
  onClearSampleData,
  onResetAllData,
  onNotify,
}: SettingsViewProps) {
  const [businessName, setBusinessName] = useState(data.settings.businessName);
  const [phone, setPhone] = useState(data.settings.phone);
  const [address, setAddress] = useState(data.settings.address);
  const [invoiceFooter, setInvoiceFooter] = useState(data.settings.invoiceFooter);
  const [defaultLowStock, setDefaultLowStock] = useState(String(data.settings.defaultLowStock));

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingImportJson, setPendingImportJson] = useState<string | null>(null);
  const [confirmClearSample, setConfirmClearSample] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const lowStockNum = Math.max(0, Number(defaultLowStock) || 0);
    onUpdateSettings({
      businessName: businessName.trim() || 'MNM Beanuts',
      phone: phone.trim(),
      address: address.trim(),
      invoiceFooter: invoiceFooter.trim(),
      defaultLowStock: lowStockNum,
    });
    onNotify('success', 'Settings saved');
  };

  const handleExportJSON = () => {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mnm-beanuts-backup-${getTodayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('success', 'JSON backup exported');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPendingImportJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Business Profile Form */}
      <form onSubmit={handleSaveProfile} className="rounded-2xl border border-[#E6DACA] bg-white p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-[#2C1A10]">{tr('business_profile')}</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">Business Name</label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">{tr('phone')}</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 font-mono text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">Business Address</label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">Invoice Footer Text</label>
          <input
            type="text"
            value={invoiceFooter}
            onChange={(e) => setInvoiceFooter(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
          />
        </div>

        <div className="max-w-xs">
          <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
            Default Low-Stock Alert Level
          </label>
          <input
            type="number"
            min="0"
            value={defaultLowStock}
            onChange={(e) => setDefaultLowStock(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 font-mono text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            className="min-h-[44px] rounded-xl bg-[#7C471E] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#633715]"
          >
            {tr('save')}
          </button>
        </div>
      </form>

      {/* Backup & Restore */}
      <div className="rounded-2xl border border-[#E6DACA] bg-white p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#2C1A10]">{tr('backup_restore')}</h2>
          <p className="mt-1 text-sm text-[#6D5443]">
            All data is saved automatically on this device. Export a JSON backup regularly so you can restore on another phone or computer.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportJSON}
            className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E6DACA] bg-[#FAF6F0] px-5 py-2.5 text-sm font-semibold text-[#2C1A10] hover:bg-[#EFE6D8]"
          >
            <Download className="h-4 w-4 text-[#7C471E]" />
            {tr('export_backup')}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E6DACA] bg-white px-5 py-2.5 text-sm font-semibold text-[#2C1A10] hover:bg-[#FAF6F0]"
          >
            <Upload className="h-4 w-4 text-[#7C471E]" />
            {tr('import_backup')}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>

      {/* Sample & Reset Zone */}
      <div className="rounded-2xl border border-red-200 bg-white p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-red-900">Data Management</h2>
        <div className="flex flex-wrap gap-3">
          {data.isSampleData && (
            <button
              type="button"
              onClick={() => setConfirmClearSample(true)}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-5 py-2.5 text-sm font-semibold text-[#4A2810] hover:bg-amber-100"
            >
              <RotateCcw className="h-4 w-4" />
              {tr('clear_sample')}
            </button>
          )}

          <button
            type="button"
            onClick={() => setConfirmResetAll(true)}
            className="flex min-h-[44px] items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-5 py-2.5 text-sm font-semibold text-red-800 hover:bg-red-100"
          >
            <Trash2 className="h-4 w-4" />
            {tr('reset_all')}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingImportJson)}
        title="Restore JSON Backup"
        message="Importing this backup will replace all current products, shops, sales, payments, and expenses on this device. Continue?"
        confirmLabel="Restore Backup"
        danger={false}
        onCancel={() => setPendingImportJson(null)}
        onConfirm={() => {
          if (pendingImportJson) {
            const res = onImportBackup(pendingImportJson);
            if (res.ok) {
              onNotify('success', 'Backup restored successfully');
            } else {
              onNotify('error', res.error || 'Failed to restore backup');
            }
            setPendingImportJson(null);
          }
        }}
      />

      <ConfirmDialog
        open={confirmClearSample}
        title="Clear Sample Data"
        message="Remove the pre-loaded sample products, shops, sales, and expenses while keeping your business settings?"
        confirmLabel={tr('clear_sample')}
        onCancel={() => setConfirmClearSample(false)}
        onConfirm={() => {
          onClearSampleData();
          onNotify('success', 'Sample data cleared');
          setConfirmClearSample(false);
        }}
      />

      <ConfirmDialog
        open={confirmResetAll}
        title="Reset All Data"
        message="This will permanently erase all products, shops, invoices, payments, expenses, and settings from this browser. Export a JSON backup first if needed."
        confirmLabel={tr('reset_all')}
        onCancel={() => setConfirmResetAll(false)}
        onConfirm={() => {
          onResetAllData();
          onNotify('success', 'All business data reset');
          setConfirmResetAll(false);
        }}
      />
    </div>
  );
}
