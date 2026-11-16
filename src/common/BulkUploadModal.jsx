import React, { useState, useEffect, useRef } from "react";
import { X, UploadCloud, Download, Loader2, FileSpreadsheet, CheckCircle2, AlertCircle } from "lucide-react";
import API from "../utils/api";
import { toast } from "react-toastify";

/**
 * Human-readable byte formatting helper for uploaded spreadsheets.
 * Formats file sizes into readable B, KB, or MB units.
 */
const formatFileSize = (bytes) => {
  if (!bytes || isNaN(bytes)) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/**
 * Default CSV template headers & sample row matching backend Job schema.
 */
const DEFAULT_HEADERS = [
  "Job Title",
  "Company Name",
  "Mode",
  "Location",
  "Job Type",
  "Job Category",
  "Total Openings",
  "Experience From",
  "Experience To",
  "Salary Type",
  "Salary Min",
  "Salary Max",
  "Salary",
  "Application Deadline",
  "Job Start Date",
  "Skills",
  "Domains",
  "Responsibilities",
  "Eligibility",
  "Description",
  "External Link",
];

const DEFAULT_SAMPLE_ROW = [
  "Full Stack Developer",
  "Nulinz Technologies",
  "Offline",
  "Chennai, Tamil Nadu",
  "Full Time",
  "Jobs",
  "3",
  "1",
  "3",
  "Range",
  "4",
  "8",
  "0",
  "12/31/2026",
  "1/15/2027",
  "React, Node.js, MongoDB",
  "Software Development",
  "Build and maintain web apps, Collaborate with team",
  "B.E / B.Tech / MCA or equivalent",
  "Exciting career opportunity for talented full stack engineers.",
  "https://nulinz.com/careers",
];

/**
 * BulkUploadModal
 *
 * Dedicated modal dialog for importing records (e.g. Jobs) in bulk
 * via standard XLSX, XLS, or CSV spreadsheet templates.
 *
 * Purpose & Architecture:
 * - Matches the enterprise bulk import modal UX.
 * - Provides 1-click template generation/download with expected schema headers.
 * - Supports drag/drop or native file selection with instant validation.
 * - Uploads via multipart/form-data to configurable endpoint (default: /job/bulk-upload).
 * - Displays success count and detailed row-level error feedback.
 * - Keyboard accessible (Esc key), backdrop click dismissal, and responsive on mobile.
 */
const BulkUploadModal = ({
  isOpen = false,
  onClose,
  onUpload,
  onSuccess,
  title = "Bulk Upload Jobs",
  subtitle = "Upload an Excel or CSV spreadsheet to add records in bulk",
  templateFileName = "Job_Bulk_Upload_Template.csv",
  apiEndpoint = "/job/bulk-upload",
  onDownloadTemplate,
}) => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const fileInputRef = useRef(null);

  // Reset internal states on modal open
  useEffect(() => {
    if (isOpen) {
      setSelectedFile(null);
      setErrorMessage("");
      setIsUploading(false);
      setUploadResult(null);
    }
  }, [isOpen]);

  // Keyboard Escape listener for accessible modal dismissal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen && onClose && !isUploading) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, isUploading]);

  if (!isOpen) return null;

  // Generates and triggers download of CSV template with exact backend column headers
  const handleDownloadTemplate = () => {
    if (typeof onDownloadTemplate === "function") {
      onDownloadTemplate();
      return;
    }

    try {
      const escapeCsv = (val) => {
        if (val === null || val === undefined) return '""';
        const str = String(val).replace(/"/g, '""');
        return `"${str}"`;
      };

      const csvContent = [
        DEFAULT_HEADERS.map(escapeCsv).join(","),
        DEFAULT_SAMPLE_ROW.map(escapeCsv).join(","),
      ].join("\r\n");

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", templateFileName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to generate template:", err);
      toast.error("Failed to download template. Please try again.");
    }
  };

  // Validates file format (.xlsx, .xls, .csv)
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const ext = file.name.split(".").pop().toLowerCase();
      if (!["xlsx", "xls", "csv"].includes(ext)) {
        setErrorMessage("Please select a valid Excel or CSV file (.xlsx, .xls, .csv)");
        setSelectedFile(null);
        return;
      }
      setSelectedFile(file);
      setErrorMessage("");
      setUploadResult(null);
    }
  };

  // Submit file to backend
  const handleUploadClick = async () => {
    if (!selectedFile) {
      setErrorMessage("Please choose a file to upload.");
      return;
    }

    setErrorMessage("");
    setIsUploading(true);
    setUploadResult(null);

    try {
      let resData = null;

      // Use custom onUpload if provided, otherwise default to direct API call
      if (typeof onUpload === "function") {
        resData = await onUpload(selectedFile);
      } else {
        const formData = new FormData();
        formData.append("file", selectedFile);

        const response = await API.post(apiEndpoint, formData, {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        });
        resData = response.data;
      }

      const createdCount = resData?.data?.createdCount ?? 0;
      const failedCount = resData?.data?.failedCount ?? 0;
      const errors = resData?.data?.errors || [];

      setUploadResult({
        success: true,
        createdCount,
        failedCount,
        errors,
        message: resData?.message || "Upload completed successfully.",
      });

      toast.success(
        resData?.message || `Bulk upload completed: ${createdCount} records created.`
      );

      if (typeof onSuccess === "function") {
        onSuccess(resData);
      }

      // Close modal automatically if no row errors occurred
      if (failedCount === 0) {
        setTimeout(() => {
          onClose();
        }, 1200);
      }
    } catch (err) {
      console.error("Bulk upload error:", err);
      const serverMsg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Failed to upload spreadsheet. Please verify file format and try again.";
      setErrorMessage(serverMsg);
      toast.error(serverMsg);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs transition-opacity animate-in fade-in duration-150"
      onClick={() => {
        if (!isUploading && onClose) onClose();
      }}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-[500px] p-6 text-left relative animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Modal Header: Icon, Title & Close */}
        <div className="flex items-center justify-between pb-1">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl border border-slate-200/80 bg-slate-50 flex items-center justify-center shadow-2xs shrink-0">
              <UploadCloud className="w-5 h-5 text-[#0F172A]" strokeWidth={1.8} />
            </div>
            <div>
              <h2 className="text-[18px] sm:text-[20px] font-semibold text-[#0F172A] tracking-tight">
                {title}
              </h2>
              {subtitle && (
                <p className="text-[12px] text-slate-500 line-clamp-1">{subtitle}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title="Close"
          >
            <X className="w-5 h-5" strokeWidth={2} />
          </button>
        </div>

        {/* 2. Modal Body */}
        <div className="mt-5 space-y-5">
          {/* Template Download Section */}
          <div>
            <label className="block text-[13px] sm:text-[14px] font-medium text-slate-700 mb-2">
              Template file
            </label>
            <div
              onClick={handleDownloadTemplate}
              className="border border-slate-200 rounded-xl p-3.5 sm:px-4 sm:py-3.5 flex items-center justify-between bg-white hover:border-slate-300 hover:bg-slate-50/70 transition-colors cursor-pointer group shadow-2xs"
            >
              {/* Left: Green Spreadsheet Icon + Label */}
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-100 shrink-0 flex items-center justify-center text-emerald-600">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div className="text-left overflow-hidden">
                  <span className="text-[14px] font-medium text-slate-900 block truncate group-hover:text-gray-900 transition-colors">
                    Bulk Upload Template
                  </span>
                  <span className="text-[12px] text-slate-500 block">
                    Pre-formatted template (.csv)
                  </span>
                </div>
              </div>

              {/* Right: Download Action Button */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDownloadTemplate();
                }}
                title="Download Template"
                className="text-slate-700 hover:text-[#003D7A] p-2 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer shrink-0 ml-2"
              >
                <Download className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* File Picker Section */}
          <div>
            <label className="block text-[13px] sm:text-[14px] font-medium text-slate-700 mb-2">
              Choose the file to be uploaded
            </label>
            <div className="w-full h-[46px] sm:h-[48px] rounded-xl border border-slate-200 bg-white flex items-center overflow-hidden hover:border-slate-300 focus-within:border-[#003D7A] transition-colors shadow-2xs">
              {/* Choose File Button */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-full px-5 bg-[#171717] hover:bg-[#171717] text-[13px] sm:text-[14px] font-semibold text-white cursor-pointer transition-colors shrink-0 whitespace-nowrap flex items-center justify-center"
              >
                Choose File
              </button>

              {/* Selected File Name / Placeholder */}
              {selectedFile ? (
                <div className="flex items-center gap-2 overflow-hidden flex-1 min-w-0 px-3.5 sm:px-4">
                  <span
                    className="text-[13px] font-medium text-slate-900 truncate"
                    title={selectedFile.name}
                  >
                    {selectedFile.name}
                  </span>
                  <span className="text-[11px] text-slate-500 shrink-0">
                    ({formatFileSize(selectedFile.size)})
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="text-slate-400 hover:text-rose-500 cursor-pointer p-0.5 ml-auto shrink-0 transition-colors"
                    title="Remove selected file"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <span
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 px-3.5 sm:px-4 text-[13px] sm:text-[14px] text-slate-400 select-none cursor-pointer truncate"
                >
                  No file chosen
                </span>
              )}

              {/* Hidden Native File Input */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx, .xls, .csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {/* Error Message */}
            {errorMessage && (
              <p className="mt-1.5 text-[12px] font-medium text-rose-600 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{errorMessage}</span>
              </p>
            )}
          </div>

          {/* Row-Level Errors / Results Card (if partial failures occurred) */}
          {uploadResult && (
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-2">
              <div className="flex items-center justify-between font-semibold">
                <span className="text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Created: {uploadResult.createdCount}
                </span>
                {uploadResult.failedCount > 0 && (
                  <span className="text-rose-600 flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" /> Failed rows: {uploadResult.failedCount}
                  </span>
                )}
              </div>

              {uploadResult.errors?.length > 0 && (
                <div className="max-h-28 overflow-y-auto space-y-1 pt-1 border-t border-slate-200">
                  {uploadResult.errors.map((err, i) => (
                    <div key={i} className="text-rose-600">
                      Row {err.row}: {err.error}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 3. Modal Actions Footer */}
        <div className="grid grid-cols-2 gap-3.5 pt-6">
          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            className="h-[42px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[14px] font-medium text-slate-700 cursor-pointer transition-colors flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleUploadClick}
            disabled={isUploading || !selectedFile}
            className="h-[42px] rounded-xl bg-[#171717] hover:bg-[#171717] text-[15px] font-semibold text-white cursor-pointer transition-colors flex items-center justify-center shadow-xs disabled:opacity-60 disabled:cursor-not-allowed gap-2"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Uploading...</span>
              </>
            ) : (
              <span>Upload File</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default BulkUploadModal;

