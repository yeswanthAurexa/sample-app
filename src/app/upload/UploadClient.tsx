"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";

const API_URL = "http://localhost:5248/api";

interface UploadedFile {
  fileName: string;
  originalName: string;
  sizeBytes: number;
  contentType: string;
  downloadUrl: string;
  uploadedAt: string;
}

/**
 * File Upload page with drag-and-drop support.
 * 
 * Upload requires JWT authentication (must be logged in).
 * Viewing/downloading files is public.
 * 
 * Responsive Design:
 *   - Mobile: stacked layout, full-width file cards
 *   - Desktop: side-by-side upload zone + file list
 */
export default function UploadClient() {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchFiles();
  }, []);

  const fetchFiles = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_URL}/files`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data: UploadedFile[] = await response.json();
      setFiles(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch files");
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (selectedFiles: FileList | null) => {
    if (!selectedFiles || selectedFiles.length === 0) return;

    const token = localStorage.getItem("jwt_token");
    if (!token) {
      setError("You must be logged in to upload files. Please sign in first.");
      return;
    }

    setUploading(true);
    setError(null);
    setSuccess(null);

    try {
      const formData = new FormData();
      for (let i = 0; i < selectedFiles.length; i++) {
        formData.append("files", selectedFiles[i]);
      }

      const response = await fetch(`${API_URL}/files/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
        // Note: Do NOT set Content-Type header for FormData — browser sets it automatically with boundary
      });

      if (response.status === 401) {
        setError("Session expired. Please log in again.");
        return;
      }

      if (!response.ok) {
        const errData = await response.json().catch(() => null);
        throw new Error(errData?.message || `HTTP ${response.status}`);
      }

      const uploaded: UploadedFile[] = await response.json();
      setSuccess(`Successfully uploaded ${uploaded.length} file(s)`);
      await fetchFiles();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDelete = async (fileName: string) => {
    const token = localStorage.getItem("jwt_token");
    if (!token) {
      setError("You must be logged in to delete files.");
      return;
    }

    try {
      const response = await fetch(`${API_URL}/files/${fileName}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.status === 401) {
        setError("Session expired. Please log in again.");
        return;
      }

      if (response.ok) {
        setSuccess("File deleted");
        await fetchFiles();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // Drag-and-drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };
  const handleDragLeave = () => setDragOver(false);
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    handleUpload(e.dataTransfer.files);
  };

  return (
    <div className="min-h-[calc(100vh-56px)] py-6 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 mb-1">File Upload</h1>
        <p className="text-gray-500 text-sm mb-6">
          Upload files to the .NET API local folder. Max 10 MB per file.
        </p>

        {/* Alerts */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-md px-4 py-3 mb-4 text-sm flex justify-between items-center">
            <span>{error}</span>
            {error.includes("logged in") && (
              <Link href="/login" className="text-red-800 font-medium underline ml-2">
                Sign In
              </Link>
            )}
          </div>
        )}
        {success && (
          <div className="bg-green-50 border border-green-200 text-green-700 rounded-md px-4 py-3 mb-4 text-sm">
            {success}
          </div>
        )}

        {/* Upload Zone — responsive: full width on mobile */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-lg p-6 sm:p-10 text-center mb-6 transition-colors cursor-pointer ${
            dragOver
              ? "border-blue-500 bg-blue-50"
              : "border-gray-300 hover:border-gray-400 bg-white"
          }`}
          onClick={() => fileInputRef.current?.click()}
        >
          <svg className="mx-auto h-10 w-10 text-gray-400 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          <p className="text-sm text-gray-600 mb-1">
            <span className="font-medium text-blue-600">Click to upload</span> or drag and drop
          </p>
          <p className="text-xs text-gray-400">
            JPG, PNG, GIF, PDF, TXT, CSV, XLSX, DOCX, ZIP (max 10 MB)
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            accept=".jpg,.jpeg,.png,.gif,.pdf,.txt,.csv,.xlsx,.docx,.zip"
            onChange={(e) => handleUpload(e.target.files)}
          />
        </div>

        {uploading && (
          <div className="flex items-center gap-2 mb-4 text-sm text-blue-600">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
            Uploading...
          </div>
        )}

        {/* File List */}
        <h2 className="text-lg font-semibold text-gray-900 mb-3">
          Uploaded Files {!loading && `(${files.length})`}
        </h2>

        {loading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : files.length === 0 ? (
          <div className="bg-white rounded-lg border border-gray-200 p-8 text-center text-gray-500 text-sm">
            No files uploaded yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {files.map((file) => (
              <div
                key={file.fileName}
                className="bg-white rounded-lg border border-gray-200 p-4 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900 truncate" title={file.originalName}>
                    {file.originalName}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    {formatFileSize(file.sizeBytes)} &middot; {file.contentType}
                  </p>
                  <p className="text-xs text-gray-400">
                    {new Date(file.uploadedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <a
                    href={`${API_URL.replace("/api", "")}${file.downloadUrl}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:text-blue-800 text-xs font-medium"
                  >
                    Download
                  </a>
                  <button
                    onClick={() => handleDelete(file.fileName)}
                    className="text-red-600 hover:text-red-800 text-xs font-medium"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
