import React, { useRef, useState } from 'react';
import {
  Upload,
  Download,
  Trash2,
  Lock,
  FileText,
  Eye,
  X
} from 'lucide-react';
import { SharedFileItem } from '../types';
import { formatBytes } from '../utils/crypto';

interface FileVaultPanelProps {
  files: SharedFileItem[];
  currentUserId: string;
  isHost: boolean;
  onShareFile: (file: File) => Promise<void>;
  onDecryptFile: (
    item: SharedFileItem
  ) => Promise<{ url: string; fileName: string; mimeType: string }>;
  onDeleteFile: (fileId: string) => Promise<void>;
}

export const FileVaultPanel: React.FC<FileVaultPanelProps> = ({
  files,
  currentUserId,
  isHost,
  onShareFile,
  onDecryptFile,
  onDeleteFile
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    url: string;
    fileName: string;
    mimeType: string;
  } | null>(null);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      await onShareFile(fileList[0]);
    } catch (err) {
      setError((err as Error).message || 'Failed to encrypt and share file.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleDownload = async (item: SharedFileItem) => {
    setError(null);
    setBusyId(item._id);
    try {
      const { url, fileName } = await onDecryptFile(item);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
      setError((err as Error).message || 'Unable to decrypt file.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePreview = async (item: SharedFileItem) => {
    setError(null);
    setBusyId(item._id);
    try {
      const result = await onDecryptFile(item);
      setPreview(result);
    } catch (err) {
      setError((err as Error).message || 'Unable to decrypt file.');
    } finally {
      setBusyId(null);
    }
  };

  const closePreview = () => {
    if (preview) URL.revokeObjectURL(preview.url);
    setPreview(null);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-800/80 px-4 py-2.5 flex items-center justify-between text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5 text-emerald-400" />
          Encrypted File Vault
        </span>
        <span className="font-mono tabular-nums text-[11px] text-slate-500">Max 10 MB</span>
      </div>

      {/* Drop / Upload Trigger */}
      <div className="p-3 border-b border-slate-800/80">
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          onChange={(e) => handleFilesSelected(e.target.files)}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFilesSelected(e.dataTransfer.files);
          }}
          className="w-full rounded-xl border border-dashed border-slate-700 bg-[#0B0F17] px-4 py-4 text-center hover:border-indigo-500/70 hover:bg-[#101726] transition-colors disabled:opacity-50"
        >
          <Upload className="mx-auto h-5 w-5 text-indigo-400" />
          <p className="mt-1.5 text-xs font-medium text-slate-200">
            {uploading ? 'Encrypting & transmitting…' : 'Drop file or click to encrypt & share'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Encrypted client-side before vault upload & P2P stream
          </p>
        </button>
        {error && <p className="mt-2 text-xs text-rose-400">{error}</p>}
      </div>

      {/* File List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
        {files.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 text-center">
            <FileText className="h-7 w-7 text-slate-600" />
            <p className="mt-2 text-sm font-medium text-slate-300">No shared files</p>
            <p className="mt-1 text-xs text-slate-500">
              Files shared here are encrypted with AES-256-GCM using the active room key.
            </p>
          </div>
        ) : (
          files.map((item) => {
            const displayName = item.decryptedMeta?.name || item.fallbackLabel;
            const sizeBytes = item.decryptedMeta?.originalSize ?? item.encryptedSize;
            const mime = item.decryptedMeta?.mimeType || '';
            const canPreview =
              !item.decryptFailed &&
              (mime.startsWith('image/') || mime === 'application/pdf' || mime.startsWith('text/'));
            const canDelete =
              item.source !== 'p2p' && (item.uploaderId === currentUserId || isHost);

            return (
              <div
                key={item._id}
                className="px-4 py-3 flex items-start justify-between gap-3 hover:bg-slate-900/40 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-100">{displayName}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                    <span>{item.uploaderName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatBytes(sizeBytes)}</span>
                    <span aria-hidden="true">·</span>
                    <span className={item.decryptFailed ? 'text-rose-400' : 'text-emerald-400'}>
                      {item.decryptFailed
                        ? 'Key mismatch'
                        : item.source === 'p2p'
                        ? 'P2P Direct'
                        : 'Vault E2EE'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {canPreview && (
                    <button
                      type="button"
                      disabled={busyId === item._id}
                      onClick={() => handlePreview(item)}
                      title="Decrypt & preview"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === item._id || item.decryptFailed}
                    onClick={() => handleDownload(item)}
                    title="Decrypt & download"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-indigo-600 hover:text-white disabled:opacity-35 transition-colors"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => onDeleteFile(item._id)}
                      title="Delete file"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Decrypted Inline Preview Modal */}
      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#131924]">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{preview.fileName}</p>
                <p className="text-xs text-emerald-400">Decrypted locally via AES-256-GCM</p>
              </div>
              <button
                type="button"
                onClick={closePreview}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-[#0B0F17] p-4 flex items-center justify-center">
              {preview.mimeType.startsWith('image/') ? (
                <img
                  src={preview.url}
                  alt={preview.fileName}
                  className="max-h-[68vh] max-w-full rounded-lg object-contain"
                />
              ) : (
                <iframe
                  src={preview.url}
                  title={preview.fileName}
                  className="h-[68vh] w-full rounded-lg bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
