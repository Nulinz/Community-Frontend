import React, { useState, useEffect, useRef } from "react";
import { Trash2, Plus, ChevronDown, Calendar, ChevronDown as MultiIcon, ChevronLeft, ChevronRight, Search, X, Check, Info, AlertCircle, Clock } from "lucide-react";
import countryCodes from "country-codes-list";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import setFileName from "../utils/setFileName";
import Icon from "../components/icons";
import ImageCropperModal from "../components/ImageCropperModal";


const toCleanString = (value) => String(value || "").trim();

/**
 * Core identity fields that must always remain mandatory across all roles, including Admin.
 * All other event form fields become optional when the user is an Admin.
 */
const ADMIN_MANDATORY_FIELDS = ["eventName", "organizer", "eventType", "eventCategory"];

/**
 * Returns today's local date string formatted as YYYY-MM-DD.
 * Used for date input min constraints to prevent selecting past dates.
 */
export const getTodayDateString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

/**
 * Resolves static or dynamic min/max date constraints against current form data.
 */
export const resolveDateConstraint = (constraint, data) => {
  if (!constraint) return undefined;
  const resolved = typeof constraint === "function" ? constraint(data) : constraint;
  if (!resolved) return undefined;
  if (resolved === "today" || resolved === "current") return getTodayDateString();
  if (typeof resolved === "string" && resolved.includes("T")) return resolved.split("T")[0];
  return resolved;
};

/**
 * Checks whether a conditional showWhen rule is satisfied.
 */
export const isConditionMet = (condition, data) => {
  if (!condition) return true;
  const { field: watchField, value } = condition;
  const currentVal = data?.[watchField];

  // If the target field is an array (e.g. multiselect domains):
  if (Array.isArray(currentVal)) {
    return Array.isArray(value)
      ? value.some((v) => currentVal.includes(v))
      : currentVal.includes(value);
  }

  return Array.isArray(value) ? value.includes(currentVal) : currentVal === value;
};

/**
 * Automatically resets fields that are currently hidden via showWhen (on section
 * or field level) back to their empty initial state to prevent submitting stale data.
 */
export const cleanHiddenFields = (config, data) => {
  const cleaned = { ...data };
  config.forEach((section) => {
    const sectionVisible = isConditionMet(section.showWhen, cleaned);

    if (!sectionVisible && section.type === "static") {
      section.fields.forEach((f) => {
        cleaned[f.name] = getInitialFieldValue(f);
      });
      return;
    }

    if (section.type === "static" && sectionVisible) {
      section.fields.forEach((f) => {
        if (f.showWhen && !isConditionMet(f.showWhen, cleaned)) {
          cleaned[f.name] = getInitialFieldValue(f);
        }
      });
    }
  });
  return cleaned;
};

const getInitialFieldValue = (field) => {
  if (field.defaultValue !== undefined) return field.defaultValue;
  if (field.type === "checkbox" || field.type === "multiselect" || field.type === "searchable-multiselect") return [];
  if (field.type === "dual-range" || field.type === "range-slider") {
    return { from: field.min ?? 0, to: field.defaultTo ?? 3 };
  }
  if (field.type === "toggle") {
    return Array.isArray(field.options) && field.options.length === 2
      ? field.options[1]
      : "No";
  }
  if (field.type === "radio" || field.type === "select") {
    return Array.isArray(field.options) && field.options.length > 0
      ? field.options[0]
      : "";
  }
  return "";
};

const hasMeaningfulValue = (value) => {
  if (Array.isArray(value)) return value.length > 0;
  if (value && typeof value === "object" && ("from" in value || "to" in value)) {
    return value.from !== undefined && value.to !== undefined;
  }
  return toCleanString(value).length > 0;
};

/**
 * Validates that an email address follows standard RFC-compliant formatting.
 * Rejects consecutive dots, missing or malformed domains, and ensures a valid 
 * alphabetic top-level domain (TLD) of at least two characters.
 */
export const isValidEmail = (email) => {
  if (!email || typeof email !== "string") return false;
  const trimmed = email.trim();
  if (!trimmed || trimmed.includes("..")) return false;
  const emailRegex = /^[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]*[a-zA-Z0-9])?@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;
  return emailRegex.test(trimmed);
};

/**
 * Validates Indian bank account numbers.
 * Must be purely numeric and between 9 and 18 digits in length, not all zeros.
 */
export const isValidAccountNumber = (accountNumber) => {
  if (!accountNumber || typeof accountNumber !== "string") return false;
  const clean = accountNumber.trim();
  return /^\d{9,18}$/.test(clean) && !/^0+$/.test(clean);
};

/**
 * Validates Indian Financial System Code (IFSC).
 * Exactly 11 characters: 4 alphabetic letters, followed by 0, and 6 alphanumeric characters.
 */
export const isValidIFSC = (ifsc) => {
  if (!ifsc || typeof ifsc !== "string") return false;
  const clean = ifsc.trim().toUpperCase();
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(clean);
};

const safeParseArray = (val) => {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === "string") return JSON.parse(parsed);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return trimmed.includes(",") ? trimmed.split(",").map((s) => s.trim()).filter(Boolean) : [trimmed];
    }
  }
  return [];
};

const createInitialStaticData = (config, overrides = {}) => {
  const data = {};
  config.filter((s) => s.type === "static").forEach((section) => {
    section.fields.forEach((field) => {
      data[field.name] = getInitialFieldValue(field);
      if (field.type === "tel") {
        const codeKey = field.name === "phoneNumber" ? "countryCode" : `${field.name}CountryCode`;
        data[codeKey] = "+91";
      }
      if (field.conditionalInput) {
        data[field.conditionalInput.name] = field.conditionalInput.defaultValue !== undefined ? field.conditionalInput.defaultValue : "";
      }
    });
  });
  return { ...data, ...overrides };
};

const createEmptyDynamicRow = (section, existingRowsCount = 0) => {
  const values = {};
  section.fields.forEach((field) => {
    values[field.name] = getInitialFieldValue(field);
    if (field.name === "roundNumber" && !values[field.name]) {
      values[field.name] = `Round ${existingRowsCount + 1}`;
    }
  });
  if (section.fields.some((f) => f.type === "tel")) {
    values.countryCode = "+91";
  }
  return { id: `${Date.now()}-${Math.random()}`, values };
};

const createInitialDynamicData = (config) => {
  const data = {};
  config.filter((s) => s.type === "dynamic").forEach((section) => {
    const rowCount = section.initialRows !== undefined ? section.initialRows : 1;
    data[section.key] = Array.from({ length: rowCount }, (_, idx) =>
      createEmptyDynamicRow(section, idx)
    );
  });
  return data;
};

const extractDynamicList = (rows = [], fieldName) =>
  rows.map((row) => toCleanString(row?.values?.[fieldName])).filter(Boolean);

// ─── Label ──────────────────────────────────────────────────
const Label = ({ text, required = true, className = "mb-2", onInfoClick }) => (
  <label className={`block font-source font-semibold text-sm md:text-base leading-none tracking-normal text-primary ${className}`}>
    <span className="inline-flex items-center gap-1.5">
      <span>{text} {required && <span className="text-red-500">*</span>}</span>
      {onInfoClick && (
        <button
          type="button"
          onClick={onInfoClick}
          className="text-gray-400 hover:text-blue-600 transition p-0.5 rounded cursor-pointer"
          title="View notice"
        >
          <Info size={15} />
        </button>
      )}
    </span>
  </label>
);

// ─── Action Button (fixed width) ────────────────────────────
const ACTION_BTN_CLASS = "h-10 w-20 inline-flex items-center justify-center rounded-md text-sm font-bold transition shrink-0";

// ─── Country Calling Codes Configuration ───────────────────
/**
 * Cached list of international dialing codes extracted from country-codes-list.
 * India (+91) is explicitly prioritized at the top for domestic user convenience,
 * followed by all other countries sorted alphabetically.
 */
const rawCountries = (() => {
  try {
    return countryCodes.all() || [];
  } catch (_e) {
    return [];
  }
})();

const indiaCountryEntry = rawCountries.find((c) => c.countryCode === "IN");
const otherCountryEntries = rawCountries
  .filter((c) => c.countryCode !== "IN")
  .sort((a, b) => (a.countryNameEn || "").localeCompare(b.countryNameEn || ""));

const COUNTRY_OPTIONS = [
  ...(indiaCountryEntry
    ? [
        {
          name: indiaCountryEntry.countryNameEn,
          code: `+${indiaCountryEntry.countryCallingCode}`,
          flag: indiaCountryEntry.flag,
          iso: indiaCountryEntry.countryCode,
        },
      ]
    : [{ name: "India", code: "+91", flag: "🇮🇳", iso: "IN" }]),
  ...otherCountryEntries.map((c) => ({
    name: c.countryNameEn,
    code: `+${c.countryCallingCode}`,
    flag: c.flag,
    iso: c.countryCode,
  })),
];

// ─── CountryCodeSelect (Searchable Calling Code Popover) ──────
/**
 * Reusable country code picker for phone number inputs across all application forms.
 * Solves international calling code selection while keeping the country code completely
 * decoupled from the 10-digit national number. This architecture avoids breakages in SMS
 * gateways, third-party validation, backend Schemas, and mobile apps.
 */
const CountryCodeSelect = ({ value = "+91", onChange, readOnly = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setSearch("");
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  // Focus search input on open
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen]);

  const normalizedValue = value ? (value.startsWith("+") ? value : `+${value}`) : "+91";
  const selectedCountry = COUNTRY_OPTIONS.find((c) => c.code === normalizedValue) || COUNTRY_OPTIONS[0];

  const filteredCountries = search.trim()
    ? COUNTRY_OPTIONS.filter((c) => {
        const q = search.toLowerCase().trim();
        return (
          c.name.toLowerCase().includes(q) ||
          c.code.includes(q) ||
          c.iso.toLowerCase().includes(q)
        );
      })
    : COUNTRY_OPTIONS;

  return (
    <div className="relative shrink-0 h-full" ref={containerRef}>
      <button
        type="button"
        disabled={readOnly}
        onClick={() => !readOnly && setIsOpen(!isOpen)}
        className="h-full px-2.5 flex items-center gap-1 text-xs md:text-sm font-medium text-gray-700 bg-gray-50 border-r border-gray-200 hover:bg-gray-100 rounded-l transition-colors cursor-pointer select-none"
        title="Select Country Code"
      >
        <span className="text-base leading-none select-none">{selectedCountry?.flag || "🌐"}</span>
        <span className="font-semibold text-gray-800 text-xs md:text-sm">{selectedCountry?.code || "+91"}</span>
        <ChevronDown size={14} className={`text-gray-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-1.5 z-50 w-72 bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
          <div className="p-2 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
            <Search size={14} className="text-gray-400 shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search country or code..."
              className="w-full bg-transparent text-xs md:text-sm outline-none text-gray-800 placeholder-gray-400"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="text-gray-400 hover:text-gray-600 p-0.5"
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-gray-50">
            {filteredCountries.length === 0 ? (
              <div className="p-3 text-center text-xs text-gray-400">No countries found</div>
            ) : (
              filteredCountries.map((c) => {
                const isSelected = c.code === normalizedValue && c.iso === selectedCountry?.iso;
                return (
                  <button
                    key={`${c.iso}-${c.code}`}
                    type="button"
                    onClick={() => {
                      onChange?.(c.code);
                      setIsOpen(false);
                      setSearch("");
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-gray-50 transition-colors cursor-pointer ${
                      isSelected ? "bg-blue-50/70 font-semibold" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="text-base leading-none shrink-0">{c.flag}</span>
                      <span className="text-xs md:text-sm text-gray-700 truncate">{c.name}</span>
                    </div>
                    <span className="text-xs font-mono font-medium text-gray-500 ml-2 shrink-0">{c.code}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// ─── TimePickerInput (12-hour AM/PM Interactive Popover) ───────────
/**
 * Reusable custom time picker component for FormLayout.
 * Replaces the native browser `<input type="time">` with an intuitive,
 * 12-hour AM/PM column selector popover matching the project's design system.
 * Emits values strictly in standard 24-hour "HH:mm" format (e.g. "09:30", "14:45")
 * preserving complete backward compatibility with backend, mobile, and validators.
 */
const TimePickerInput = ({ field, value, onChange, hasError = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  // Parse standard "HH:mm" 24h string into 12-hour components
  const parseTime = (timeStr) => {
    if (!timeStr || typeof timeStr !== "string") {
      return { hour12: 9, minute: "00", period: "AM" };
    }
    const parts = timeStr.split(":");
    if (parts.length < 2) return { hour12: 9, minute: "00", period: "AM" };
    const h24 = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (isNaN(h24) || isNaN(m)) return { hour12: 9, minute: "00", period: "AM" };

    const period = h24 >= 12 ? "PM" : "AM";
    let hour12 = h24 % 12;
    if (hour12 === 0) hour12 = 12;
    const minute = String(m).padStart(2, "0");
    return { hour12, minute, period };
  };

  const { hour12, minute, period } = parseTime(value);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Enter key commits the selection and closes the popover, Escape closes
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        handleSelectTime(hour12, minute, period);
        setIsOpen(false);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, hour12, minute, period]);

  const hoursList = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const minutesList = ["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"];

  const handleSelectTime = (newH12, newMin, newPeriod) => {
    let h24 = newH12 % 12;
    if (newPeriod === "PM") h24 += 12;
    const finalH = String(h24).padStart(2, "0");
    const finalM = String(newMin).padStart(2, "0");
    onChange(`${finalH}:${finalM}`);
  };

  // Formatted display string for the user (e.g. "09:30 AM")
  const displayLabel = value
    ? `${String(hour12).padStart(2, "0")}:${minute} ${period}`
    : "";

  return (
    <div className="relative w-full" ref={containerRef}>
      <div
        role="button"
        tabIndex={field.readOnly ? -1 : 0}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => !field.readOnly && setIsOpen(!isOpen)}
        onKeyDown={(e) => {
          if (field.readOnly) return;
          if (e.key === "Enter") {
            e.preventDefault();
            if (isOpen) {
              handleSelectTime(hour12, minute, period);
              setIsOpen(false);
            } else {
              setIsOpen(true);
            }
          } else if (e.key === " " && !isOpen) {
            e.preventDefault();
            setIsOpen(true);
          } else if (e.key === "Escape" && isOpen) {
            e.preventDefault();
            setIsOpen(false);
          }
        }}
        className={`w-full h-10 px-3 pr-9 border rounded-lg bg-[#fcfcfc] hover:bg-white flex items-center cursor-pointer relative transition-colors shadow-sm outline-none focus:ring-1 focus:ring-blue-400 focus:border-blue-400 ${
          hasError
            ? "border-red-400 focus-within:border-red-500 ring-1 ring-red-400"
            : "border-gray-200 hover:border-gray-300"
        } ${field.readOnly ? "opacity-70 cursor-not-allowed" : ""}`}
      >
        {displayLabel ? (
          <span className="text-gray-800 text-sm font-medium">
            {displayLabel}
          </span>
        ) : (
          <span className="text-gray-400 text-sm select-none">
            {field.placeholder || "Select Time (e.g. 09:30 AM)"}
          </span>
        )}

        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400">
          <Clock size={16} />
        </span>
      </div>

      {isOpen && (
        <div className="absolute top-full left-0 z-50 mt-1.5 w-72 bg-white rounded-xl shadow-xl border border-gray-200 p-3 animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-100">
            <span className="text-xs font-bold text-gray-700 tracking-wide uppercase">Select Time</span>
            {value && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange("");
                }}
                className="text-[11px] text-red-500 hover:text-red-700 font-semibold cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {/* AM / PM Toggle */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-gray-100 rounded-lg mb-3">
            <button
              type="button"
              onClick={() => handleSelectTime(hour12, minute, "AM")}
              className={`py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                period === "AM" ? "bg-[#171717] text-white shadow-xs" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              AM
            </button>
            <button
              type="button"
              onClick={() => handleSelectTime(hour12, minute, "PM")}
              className={`py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                period === "PM" ? "bg-[#171717] text-white shadow-xs" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              PM
            </button>
          </div>

          {/* Columns for Hour and Minute */}
          <div className="grid grid-cols-2 gap-2 text-center">
            {/* Hours Column */}
            <div>
              <span className="block text-[11px] font-semibold text-gray-400 mb-1">Hour</span>
              <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
                {hoursList.map((h) => {
                  const isSelected = hour12 === h;
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => handleSelectTime(h, minute, period)}
                      className={`w-full py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[#171717] text-white"
                          : "text-gray-700 hover:bg-gray-100"
                      }`}
                    >
                      {String(h).padStart(2, "0")}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Minutes Column */}
            <div>
              <span className="block text-[11px] font-semibold text-gray-400 mb-1">Minute</span>
              <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
                {minutesList.map((m) => {
                  const isSelected = minute === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleSelectTime(hour12, m, period)}
                      className={`w-full py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[#171717] text-white"
                          : "text-gray-700 hover:bg-gray-100"
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Done Button */}
          <div className="pt-3 mt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={() => {
                if (!value) {
                  handleSelectTime(hour12, minute, period);
                }
                setIsOpen(false);
              }}
              className="w-full py-1.5 bg-[#171717] hover:bg-[#2b2b2b] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── YearPickerInput (Interactive Popover Grid + Direct Typing) ────
const YearPickerInput = ({ field, value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  const currentYear = new Date().getFullYear();
  const maxAllowedYear = field.maxYear || currentYear;
  const minAllowedYear = field.minYear || 1850;

  // Normalized 4-digit string
  const normalizedValue = value ? String(value).match(/\b\d{4}\b/)?.[0] || String(value) : "";
  const numericVal = parseInt(normalizedValue, 10) || currentYear;

  // Start year of the 12-year decade view
  const [viewStartYear, setViewStartYear] = useState(() => {
    return Math.floor(numericVal / 12) * 12;
  });

  // Sync view when value changes or when opened
  useEffect(() => {
    if (isOpen) {
      const target = parseInt(normalizedValue, 10) || currentYear;
      setViewStartYear(Math.floor(target / 12) * 12);
    }
  }, [isOpen, normalizedValue, currentYear]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const yearsInView = Array.from({ length: 12 }, (_, i) => viewStartYear + i);
  const viewEndYear = viewStartYear + 11;

  const handleSelectYear = (yr) => {
    onChange(String(yr));
    setIsOpen(false);
  };

  const handlePrevDecade = (e) => {
    e.stopPropagation();
    setViewStartYear((prev) => Math.max(minAllowedYear, prev - 12));
  };

  const handleNextDecade = (e) => {
    e.stopPropagation();
    setViewStartYear((prev) => prev + 12);
  };

  const handleQuickCurrent = (e) => {
    e.stopPropagation();
    handleSelectYear(currentYear);
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      {/* Input Field */}
      <div className="relative flex items-center">
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={4}
          readOnly={field.readOnly}
          value={normalizedValue}
          placeholder={field.placeholder || "YYYY (e.g. 1998)"}
          onChange={(e) => {
            if (field.readOnly) return;
            const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
            onChange(digits);
          }}
          onFocus={() => {
            if (!field.readOnly) setIsOpen(true);
          }}
          className="w-full p-2 pr-10 border border-gray-200 rounded bg-[#fcfcfc] focus:ring-1 focus:ring-blue-400 outline-none text-sm h-10 transition font-medium text-gray-800 placeholder-gray-400"
        />

        {/* Calendar / Year Icon Trigger */}
        <button
          type="button"
          tabIndex={-1}
          onClick={() => !field.readOnly && setIsOpen((prev) => !prev)}
          className="absolute right-2 p-1 text-gray-400 hover:text-gray-700 transition rounded"
          title="Pick Year"
        >
          <Icon src="/icons/calendar-days.png" size={16} strokeWidth={2} />
        </button>
      </div>

      {/* Interactive Year Grid Popover */}
      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 z-50 w-full min-w-[280px] max-w-[320px] bg-white border border-gray-200 rounded-2xl shadow-xl p-3 animate-in fade-in zoom-in-95 duration-150">
          {/* Header with Decade Navigation */}
          <div className="flex items-center justify-between mb-3 px-1">
            <button
              type="button"
              onClick={handlePrevDecade}
              className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900 transition"
              title="Previous Decade"
            >
              <ChevronLeft size={18} />
            </button>

            <span className="text-sm font-bold text-gray-900">
              {viewStartYear} – {viewEndYear}
            </span>

            <button
              type="button"
              onClick={handleNextDecade}
              className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900 transition"
              title="Next Decade"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          {/* 3x4 Year Grid */}
          <div className="grid grid-cols-3 gap-2">
            {yearsInView.map((yr) => {
              const isSelected = normalizedValue === String(yr);
              const isCurrent = currentYear === yr;
              const isFuture = yr > maxAllowedYear;
              const isTooPast = yr < minAllowedYear;
              const isDisabled = isFuture || isTooPast;

              return (
                <button
                  key={yr}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => handleSelectYear(yr)}
                  className={`py-2 text-sm font-semibold rounded-xl transition-all ${
                    isSelected
                      ? "bg-[#171717] text-white shadow-sm"
                      : isCurrent
                      ? "border border-blue-500 text-blue-600 hover:bg-blue-50"
                      : isDisabled
                      ? "text-gray-300 cursor-not-allowed"
                      : "text-gray-700 hover:bg-gray-100 active:bg-gray-200"
                  }`}
                >
                  {yr}
                </button>
              );
            })}
          </div>

          {/* Footer Quick Actions */}
          <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={handleQuickCurrent}
              className="text-blue-600 font-semibold hover:underline"
            >
              Current Year ({currentYear})
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-gray-500 font-medium hover:text-gray-800"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Reusable searchable multi-select input component with tag chips, popover dropdown,
 * and live search filtering.
 * Solves dense option selection UX by allowing real-time filtering without cluttering the screen.
 * Handles single toggles, 'All' options, and chip removals with complete event isolation.
 */
const MultiSelectInput = ({ field, value, onChange, hasError = false }) => {
  const selectedValues = Array.isArray(value) ? value : [];
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  // Close popover when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setSearchTerm("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Auto-focus search field on popover open
  useEffect(() => {
    if (open && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [open]);

  const allOptions = Array.isArray(field.options) ? field.options : [];

  // Determine if search input should be visible (searchable prop, searchable-multiselect type, or lists > 5 items)
  const isSearchable = field.searchable !== false && (field.searchable === true || field.type === "searchable-multiselect" || allOptions.length > 5);

  const filteredOptions = isSearchable && searchTerm.trim()
    ? allOptions.filter((opt) => opt.toLowerCase().includes(searchTerm.toLowerCase().trim()))
    : allOptions;

  const toggleValue = (opt) => {
    let newSelected;
    if (selectedValues.includes(opt)) {
      newSelected = selectedValues.filter((i) => i !== opt);
    } else {
      newSelected = [...selectedValues, opt];
    }
    onChange(newSelected);
  };

  const removeValue = (val, e) => {
    e.stopPropagation();
    onChange(selectedValues.filter((i) => i !== val));
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      <div
        onClick={() => setOpen(!open)}
        className={`w-full min-h-10 px-2.5 pr-9 py-1.5 border rounded-lg bg-[#fcfcfc] hover:bg-white flex flex-wrap gap-1.5 cursor-pointer relative transition-colors shadow-sm ${
          hasError
            ? "border-red-400 focus-within:border-red-500 ring-1 ring-red-400"
            : "border-gray-200 hover:border-gray-300 focus-within:border-gray-400"
        }`}
      >
        {selectedValues.length === 0 ? (
          <span className="text-gray-400 text-sm self-center">
            {field.placeholder || "Select options"}
          </span>
        ) : (
          <>
            {selectedValues.slice(0, 2).map((val) => (
              <span
                key={val}
                className="bg-blue-50 border border-blue-200 text-blue-700 px-2 py-0.5 rounded text-xs font-medium flex items-center gap-1 shrink-0"
              >
                <span className="max-w-[120px] truncate" title={val}>{val}</span>
                <button
                  type="button"
                  onClick={(e) => removeValue(val, e)}
                  className="cursor-pointer text-blue-500 hover:text-red-500 font-bold leading-none p-0.5 ml-0.5"
                  title={`Remove ${val}`}
                >
                  ×
                </button>
              </span>
            ))}
            {selectedValues.length > 2 && (
              <span
                className="bg-blue-50 border border-blue-200 text-blue-700 px-2 py-0.5 rounded text-xs font-semibold flex items-center shrink-0"
                title={selectedValues.slice(2).join(", ")}
              >
                +{selectedValues.length - 2}
              </span>
            )}
          </>
        )}

        {/* Custom chevron icon */}
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400">
          <Icon
            src="/icons/arrow_drop_down.png"
            size={20}
            strokeWidth={2}
            className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          />
        </span>
      </div>

      {open && (
        <div className="absolute z-50 mt-1.5 w-full bg-white border border-gray-200 rounded-lg shadow-xl overflow-hidden flex flex-col">
          {isSearchable && (
            <div className="p-2 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
              <Search size={15} className="text-gray-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                placeholder={field.searchPlaceholder || "Search options..."}
                className="w-full bg-transparent text-sm outline-none text-gray-800 placeholder-gray-400"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSearchTerm("");
                  }}
                  className="text-gray-400 hover:text-gray-600 p-0.5"
                  title="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          )}

          <div className="max-h-60 overflow-y-auto divide-y divide-gray-50">
            {filteredOptions.length === 0 ? (
              <div className="p-4 text-center text-xs text-gray-400">
                No options found
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = selectedValues.includes(opt);
                return (
                  <label
                    key={opt}
                    onClick={(e) => e.stopPropagation()}
                    className={`flex items-center gap-2.5 px-3 py-2 hover:bg-gray-50 cursor-pointer text-sm transition-colors ${
                      isSelected ? "bg-blue-50/40 text-blue-900 font-medium" : "text-gray-700"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleValue(opt)}
                      className="rounded border-gray-300 text-[#171717] focus:ring-0 cursor-pointer"
                    />
                    <span className="truncate">{opt}</span>
                  </label>
                );
              })
            )}
          </div>

          {selectedValues.length > 0 && (
            <div className="p-2 border-t border-gray-100 bg-gray-50/80 flex items-center justify-between text-xs text-gray-500">
              <span>{selectedValues.length} selected</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange([]);
                }}
                className="text-red-500 hover:underline font-semibold"
              >
                Clear all
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Reusable custom single-select dropdown component.
 * Replaces native browser `<select>` with a refined popover interface matching
 * the design system and aesthetic of the MultiSelect component.
 * Provides live search filtering for long option sets, smooth chevron rotation,
 * clear visual indicators for selected items, and responsive container layout.
 */
const SingleSelectInput = ({ field, value, onChange, hasError = false }) => {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setSearchTerm("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Auto-focus search input when opened
  useEffect(() => {
    if (open && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [open]);

  const allOptions = Array.isArray(field.options) ? field.options : [];

  // Helper to safely extract label and value if options are string or object
  const getOptLabel = (opt) => (typeof opt === "object" && opt !== null ? opt.label ?? opt.value : String(opt));
  const getOptValue = (opt) => (typeof opt === "object" && opt !== null ? opt.value ?? opt.label : opt);

  // Search is activated if field explicitly enables it, or list is longer than 5 items
  const isSearchable = field.searchable !== false && (field.searchable === true || allOptions.length > 5);

  const filteredOptions = isSearchable && searchTerm.trim()
    ? allOptions.filter((opt) => getOptLabel(opt).toLowerCase().includes(searchTerm.toLowerCase().trim()))
    : allOptions;

  const handleSelect = (opt) => {
    onChange(getOptValue(opt));
    setOpen(false);
    setSearchTerm("");
  };

  const selectedOpt = allOptions.find((opt) => getOptValue(opt) === value);
  const displayLabel = selectedOpt ? getOptLabel(selectedOpt) : (value || "");

  return (
    <div className="relative w-full" ref={containerRef}>
      <div
        onClick={() => setOpen(!open)}
        className={`w-full h-10 px-3 pr-9 border rounded-lg bg-[#fcfcfc] hover:bg-white flex items-center cursor-pointer relative transition-colors shadow-sm ${
          hasError
            ? "border-red-400 focus-within:border-red-500 ring-1 ring-red-400"
            : "border-gray-200 hover:border-gray-300 focus-within:border-gray-400"
        }`}
      >
        {displayLabel ? (
          <span className="text-gray-800 text-sm font-medium truncate">
            {displayLabel}
          </span>
        ) : (
          <span className="text-gray-400 text-sm select-none">
            {field.placeholder || "Select Option"}
          </span>
        )}

        {/* Custom chevron icon */}
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400">
          <Icon
            src="/icons/arrow_drop_down.png"
            size={20}
            strokeWidth={2}
            className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          />
        </span>
      </div>

      {open && (
        <div className="absolute z-50 mt-1.5 w-full bg-white border border-gray-200 rounded-lg shadow-xl overflow-hidden flex flex-col">
          {isSearchable && (
            <div className="p-2 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
              <Search size={15} className="text-gray-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                placeholder={field.searchPlaceholder || "Search options..."}
                className="w-full bg-transparent text-sm outline-none text-gray-800 placeholder-gray-400"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSearchTerm("");
                  }}
                  className="text-gray-400 hover:text-gray-600 p-0.5"
                  title="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          )}

          <div className="max-h-60 overflow-y-auto divide-y divide-gray-50">
            {filteredOptions.length === 0 ? (
              <div className="p-4 text-center text-xs text-gray-400">
                No options found
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const optVal = getOptValue(opt);
                const optLab = getOptLabel(opt);
                const isSelected = value === optVal;
                return (
                  <div
                    key={optVal}
                    onClick={() => handleSelect(opt)}
                    className={`flex items-center justify-between px-3 py-2.5 hover:bg-gray-50 cursor-pointer text-sm transition-colors ${
                      isSelected
                        ? "bg-blue-50/50 text-blue-900 font-semibold"
                        : "text-gray-700"
                    }`}
                  >
                    <span className="truncate">{optLab}</span>
                    {isSelected && (
                      <Check size={16} className="text-blue-600 shrink-0" />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * FileInput
 *
 * Dedicated file uploader for FormLayout with built-in interactive cropping.
 * When an image field specifies dimensions or represents a logo/avatar, selecting
 * an image opens ImageCropperModal with a movable, fixed-aspect crop box.
 * Upon cropping, exports an authentic 512x512 File object directly to form state.
 */
const FileInput = ({ field, value, onChange, hasError }) => {
  const [isCropperOpen, setIsCropperOpen] = useState(false);
  const [pendingFile, setPendingFile] = useState(null);
  const fileInputRef = useRef(null);

  const isExisting = typeof value === "string" && value !== "";
  const isNew = Boolean(value && (value instanceof File || (typeof value === "object" && value.name)));
  const isLogo = field.name === "collegeLogo" || field.name === "companyLogo" || field.name?.toLowerCase().includes("logo") || field.label?.toLowerCase().includes("logo");
  const isCover = field.name === "coverImage" || field.name?.toLowerCase().includes("cover") || field.label?.toLowerCase().includes("cover");
  const isImage = isCover || isLogo || field.name === "signatureUrl" || !!field.dimensions;

  const targetW = field.dimensions?.width || (isLogo ? 512 : (isCover ? 1200 : undefined));
  const targetH = field.dimensions?.height || (isLogo ? 512 : (isCover ? 400 : undefined));
  const shouldCrop = field.crop !== false && isImage && Boolean(targetW && targetH);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0] || null;
    if (!selectedFile) {
      onChange(null);
      return;
    }

    // If file requires cropping and is an image, open the interactive cropper modal
    if (shouldCrop && selectedFile.type?.startsWith("image/")) {
      setPendingFile(selectedFile);
      setIsCropperOpen(true);
      // Reset input value so re-selecting the same file triggers change
      e.target.value = "";
      return;
    }

    onChange(selectedFile);
    e.target.value = "";
  };

  const handleCropComplete = (croppedFile) => {
    onChange(croppedFile);
    setPendingFile(null);
    setIsCropperOpen(false);
  };

  const handleCropperClose = () => {
    setIsCropperOpen(false);
    setPendingFile(null);
  };

  const handleReCrop = () => {
    if (value instanceof Blob) {
      setPendingFile(value);
      setIsCropperOpen(true);
    }
  };

  let displayFileName = "No File Chosen";
  if (isNew && value?.name) {
    displayFileName = value.name;
  } else if (isExisting) {
    displayFileName = value.split("/").pop();
  }

  let previewSrc = null;
  if (isNew && value instanceof Blob) {
    try {
      previewSrc = URL.createObjectURL(value);
    } catch (_e) {
      previewSrc = null;
    }
  } else if (isExisting) {
    previewSrc = setFileName(value);
  }

  return (
    <div className="space-y-1.5">
      <div className={`flex relative border rounded overflow-hidden h-10 w-full font-source transition focus-within:border-blue-400 ${
        hasError ? "border-red-400" : "border-gray-200"
      }`}>
        <label className="bg-[#171717] text-xs md:text-sm text-white px-3 md:px-5 py-2.5 font-medium cursor-pointer whitespace-nowrap hover:bg-[#171717] transition">
          Choose File
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={handleFileChange}
            accept={isImage ? "image/*" : undefined}
          />
        </label>
        <span className="flex-1 min-w-0 bg-[#fcfcfc] px-3 md:px-4 py-2.5 text-gray-400 text-xs truncate">
          {displayFileName}
        </span>
        {previewSrc && (
          <div
            onClick={shouldCrop && isNew ? handleReCrop : undefined}
            className={`h-8 absolute right-1 top-1 rounded-lg border border-gray-200 bg-gray-50 overflow-hidden shadow-xs ${
              shouldCrop && isNew ? "cursor-pointer hover:ring-2 hover:ring-blue-400" : ""
            }`}
            style={{ width: targetW && targetH ? `${Math.min(56, Math.max(32, Math.round(32 * (targetW / targetH))))}px` : "32px" }}
            title={shouldCrop && isNew ? "Click to re-crop image" : "Image preview"}
          >
            <img
              src={previewSrc}
              alt="Preview"
              className="w-full h-full object-cover"
            />
          </div>
        )}
      </div>

      {isCropperOpen && pendingFile && (
        <ImageCropperModal
          isOpen={isCropperOpen}
          onClose={handleCropperClose}
          imageFile={pendingFile}
          targetDimensions={{ width: targetW, height: targetH }}
          aspectRatio={targetW / targetH}
          title={`Crop & Frame ${field.label || "Image"}`}
          description={`Drag the crop box to frame your logo. Output will be saved as ${targetW} × ${targetH} px.`}
          onCropComplete={handleCropComplete}
        />
      )}
    </div>
  );
};

/**
 * Dual-Thumb Dragging Range Slider
 * Enables selecting a numeric bounded range (e.g. Experience From & To in years).
 * Displays a live descriptive tag, draggable dual handles with min/max safety clamping,
 * and an active visual progress bar between the two thumbs.
 */
const DualRangeInput = ({ field, value, onChange, hasError }) => {
  const min = field.min ?? 0;
  const max = field.max ?? 10;
  const step = field.step ?? 1;

  let resolvedVal = value;
  if (typeof resolvedVal === "string" && resolvedVal.trim().startsWith("{")) {
    try {
      resolvedVal = JSON.parse(resolvedVal);
    } catch (_e) {
      resolvedVal = null;
    }
  }

  const rawFrom = resolvedVal && typeof resolvedVal === "object" && resolvedVal.from !== undefined ? Number(resolvedVal.from) : (field.defaultValue?.from ?? min);
  const rawTo = resolvedVal && typeof resolvedVal === "object" && resolvedVal.to !== undefined ? Number(resolvedVal.to) : (field.defaultValue?.to ?? Math.min(max, min + 3));

  const fromVal = Math.max(min, Math.min(max, isNaN(rawFrom) ? min : rawFrom));
  const toVal = Math.max(fromVal, Math.min(max, isNaN(rawTo) ? Math.min(max, min + 3) : rawTo));

  const handleFromChange = (e) => {
    const nextFrom = Number(e.target.value);
    const clampedFrom = Math.min(nextFrom, toVal);
    onChange({ from: clampedFrom, to: toVal });
  };

  const handleToChange = (e) => {
    const nextTo = Number(e.target.value);
    const clampedTo = Math.max(nextTo, fromVal);
    onChange({ from: fromVal, to: clampedTo });
  };

  const leftPercent = ((fromVal - min) / (max - min)) * 100;
  const rightPercent = 100 - ((toVal - min) / (max - min)) * 100;

  const getRangeDescriptor = () => {
    if (fromVal === 0 && toVal === 0) return "Fresher (0 Years)";
    if (fromVal === 0) return `0 - ${toVal} Years (Freshers & Experienced)`;
    if (fromVal === toVal) return `${fromVal} Year${fromVal === 1 ? "" : "s"}`;
    return `${fromVal} - ${toVal} Years`;
  };

  return (
    <div className={`p-4 rounded-xl border bg-gray-50/70 transition-all ${hasError ? "border-red-500 bg-red-50/20" : "border-gray-200"}`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Experience Range</span>
        <span className="px-3 py-1 bg-[#171717] text-white text-xs font-bold rounded-full shadow-sm">
          {getRangeDescriptor()}
        </span>
      </div>

      <div className="relative h-7 flex items-center my-2">
        <div className="absolute w-full h-2.5 bg-gray-200 rounded-full" />
        <div
          className="absolute h-2.5 bg-[#171717] rounded-full transition-all"
          style={{ left: `${leftPercent}%`, right: `${rightPercent}%` }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={fromVal}
          onChange={handleFromChange}
          className="absolute w-full appearance-none bg-transparent pointer-events-none accent-[#171717] z-20 cursor-pointer h-2.5 [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#171717] [&::-webkit-slider-thumb]:shadow-md [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#171717]"
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={toVal}
          onChange={handleToChange}
          className="absolute w-full appearance-none bg-transparent pointer-events-none accent-[#171717] z-20 cursor-pointer h-2.5 [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#171717] [&::-webkit-slider-thumb]:shadow-md [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#171717]"
        />
      </div>

      <div className="flex justify-between text-[11px] text-gray-400 font-medium px-0.5 mt-1">
        <span>0 Yrs (Fresher)</span>
        <span>5 Yrs</span>
        <span>10+ Yrs</span>
      </div>
    </div>
  );
};

// ─── FormInput ──────────────────────────────────────────────
const FormInput = ({
  field,
  value,
  onChange,
  inputName,
  staticData,
  hasError = false,
  onFieldClick,
  countryCode,
  onCountryCodeChange,
}) => {
  if (field.type === "dual-range" || field.type === "range-slider") {
    return <DualRangeInput field={field} value={value} onChange={onChange} hasError={hasError} />;
  }

  if (field.type === "checkbox") {
    const selectedValues = Array.isArray(value) ? value : [];
    return (
      <div className="flex flex-wrap gap-x-6 gap-y-2 items-center min-h-10">
        {field.options.map((opt) => (
          <label key={opt} className="group flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
            <div className="relative flex items-center justify-center">
              <input
                type="checkbox"
                name={`${inputName}-${opt}`}
                checked={selectedValues.includes(opt)}
                onChange={(e) =>
                  onChange(
                    e.target.checked
                      ? [...selectedValues, opt]
                      : selectedValues.filter((i) => i !== opt)
                  )
                }
                className="peer appearance-none w-5 h-5 border-2 border-gray-300 rounded-[6px] checked:bg-[#171717] checked:border-[#171717] transition-all"
              />
              <svg className="absolute w-3 h-3 text-white opacity-0 peer-checked:opacity-100 transition-opacity pointer-events-none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <span>{opt}</span>
          </label>
        ))}
      </div>
    );
  }

  // ── multiselect / searchable-multiselect ──────────────────
  if (field.type === "multiselect" || field.type === "searchable-multiselect") {
    return <MultiSelectInput field={field} value={value} onChange={onChange} hasError={hasError} />;
  }

  if (field.type === "toggle") {
    const options = Array.isArray(field.options) && field.options.length === 2 ? field.options : ["Yes", "No"];
    const isFirstOptionActive = value === options[0];
    return (
      <button
        type="button"
        role="switch"
        aria-checked={isFirstOptionActive}
        onClick={() => onChange(isFirstOptionActive ? options[1] : options[0])}
        className={`relative inline-flex h-10 min-w-[110px] items-center rounded-full px-1 transition-colors ${isFirstOptionActive ? "bg-[#171717]" : "bg-gray-300"}`}
      >
        <span className={`absolute top-1 h-8 w-8 rounded-full bg-white shadow-sm transition-transform ${isFirstOptionActive ? "translate-x-0" : "translate-x-[70px]"}`} />
        <span className="relative z-10 flex w-full justify-between px-3 text-xs font-semibold text-white">
          <span>{options[0]}</span>
          <span>{options[1]}</span>
        </span>
      </button>
    );
  }

  if (field.type === "radio") {
    return (
      <div className="flex flex-wrap gap-x-6 gap-y-2 items-center min-h-10">
        {field.options.map((opt) => (
          <label key={opt} className="group flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
            <div className="relative flex items-center justify-center">
              <input
                type="radio"
                name={inputName}
                value={opt}
                checked={value === opt}
                onChange={(e) => onChange(e.target.value)}
                className="peer appearance-none w-5 h-5 border-2 border-gray-300 rounded-[6px] checked:bg-[#171717] checked:border-[#171717] transition-all"
              />
              <svg className="absolute w-3 h-3 text-white opacity-0 peer-checked:opacity-100 transition-opacity pointer-events-none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <span>{opt}</span>
          </label>
        ))}
      </div>
    );
  }

  // ── select (single-select with search and custom UI) ──────
  if (field.type === "select") {
    return <SingleSelectInput field={field} value={value} onChange={onChange} hasError={hasError} />;
  }

  if (field.type === "file") {
    return <FileInput field={field} value={value} onChange={onChange} hasError={hasError} />;
  }

  if (field.type === "textarea") {
    return (
      <textarea
        rows={4}
        value={value ?? ""}
        placeholder={typeof field.placeholder === "function" ? field.placeholder(staticData) : field.placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full p-3 border rounded bg-[#fcfcfc] outline-none text-sm resize-none transition-colors ${
          hasError
            ? "border-red-400 focus:ring-1 focus:ring-red-400 focus:border-red-500"
            : "border-gray-200 focus:ring-1 focus:ring-blue-400"
        }`}
      />
    );
  }

  // ── interactive year picker ───────────────────────────────
  if (field.type === "year") {
    return <YearPickerInput field={field} value={value} onChange={onChange} />;
  }

  // ── interactive custom time picker ────────────────────────
  if (field.type === "time") {
    return <TimePickerInput field={field} value={value} onChange={onChange} hasError={hasError} />;
  }

  // ── date with custom calendar icon ────────────────────────
  if (field.type === "date") {
    const inputRef = useRef(null);
    const todayStr = getTodayDateString();

    let resolvedMin = resolveDateConstraint(field.min, staticData);
    if (resolvedMin === undefined && (field.name === "eventDate" || field.name === "eventEndDate") && !field.allowPast) {
      resolvedMin = todayStr;
    }

    let resolvedMax = resolveDateConstraint(field.max, staticData);

    const isRegDateWithoutEvent =
      field.name === "registrationEndDate" &&
      field.max &&
      !staticData?.eventDate;

    return (
      <div
        onClick={() => {
          if (isRegDateWithoutEvent) {
            toast.warning("Please select Event Date first");
            return;
          }
          inputRef.current?.showPicker?.();
        }}
        className="relative w-full"
      >
        <input
          ref={inputRef}
          type="date"
          value={value ? (String(value).includes("T") ? String(value).split("T")[0] : String(value)) : ""}
          min={field.name === "registrationStartDate" ? undefined : resolvedMin}
          max={field.name === "registrationStartDate" ? undefined : resolvedMax}
          readOnly={field.readOnly}
          onChange={(e) => {
            if (field.readOnly) return;
            const selectedVal = e.target.value;
            if (isRegDateWithoutEvent && selectedVal) {
              toast.warning("Please select Event Date first");
              return;
            }
            if (field.name !== "registrationStartDate") {
              if (resolvedMin && selectedVal && selectedVal < resolvedMin) {
                const minLabel = resolvedMin === todayStr
                  ? "the current date"
                  : (field.name === "registrationEndDate" && staticData?.registrationStartDate ? "Registration Start Date" : resolvedMin);
                toast.error(`${field.label || "Date"} cannot be earlier than ${minLabel}`);
                return;
              }
              if (resolvedMax && selectedVal && selectedVal > resolvedMax) {
                const maxLabel = field.name === "registrationEndDate" && staticData?.eventDate
                  ? "the Event Date"
                  : resolvedMax;
                toast.error(`${field.label || "Date"} cannot be later than ${maxLabel}`);
                return;
              }
            }
            onChange(selectedVal);
          }}
          className={`w-full p-2 pr-9 border rounded bg-[#fcfcfc] outline-none text-sm h-10 transition-colors [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer ${
            hasError
              ? "border-red-400 focus:ring-1 focus:ring-red-400 focus:border-red-500"
              : "border-gray-200 focus:ring-1 focus:ring-blue-400"
          }`}
        />
        {/* Custom calendar icon */}
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400">
          <Icon src="/icons/calendar-days.png" size={16} strokeWidth={2} />
        </span>
      </div>
    );
  }

  // ── tel (interactive Country Code dropdown + 10-digit phone) ─
  if (field.type === "tel") {
    return (
      <div
        className={`flex items-center w-full h-10 border rounded transition-colors ${
          field.readOnly ? "bg-gray-100 cursor-not-allowed opacity-90" : "bg-[#fcfcfc]"
        } ${
          hasError
            ? "border-red-400 focus-within:border-red-500 focus-within:ring-red-400"
            : "border-gray-200 focus-within:border-blue-400 focus-within:ring-blue-400"
        }`}
      >
        <CountryCodeSelect
          value={countryCode || "+91"}
          onChange={onCountryCodeChange}
          readOnly={field.readOnly}
        />
        <input
          type="tel"
          value={value || ""}
          readOnly={field.readOnly}
          placeholder={typeof field.placeholder === "function" ? field.placeholder(staticData) : (field.placeholder || "Enter 10-digit number")}
          maxLength={10}
          inputMode="numeric"
          onChange={(e) => {
            if (field.readOnly) return;
            const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 10);
            onChange(digitsOnly);
          }}
          className={`flex-1 h-full px-3 bg-transparent outline-none text-sm text-gray-800 placeholder-gray-400 min-w-0 ${
            field.readOnly ? "cursor-not-allowed text-gray-500" : ""
          }`}
        />
      </div>
    );
  }

  const isExternalReg = field.name === "externalRegistrationLink";
  // Only treat as a fee/integer numeric input if the field is actually numeric or explicitly marked integer
  const isNumericField = field.type === "number" || field.sanitize === "integer";
  const isFeeField = isNumericField && (field.name?.toLowerCase().includes("fee") || field.sanitize === "integer" || field.allowDecimals === false);
  const disallowNegative = isNumericField && field.allowNegative !== true;
  const disallowDecimals = isFeeField || (isNumericField && field.allowDecimals === false);

  const inputElem = (
    <input
      type={field.type}
      value={value ?? ""}
      readOnly={field.readOnly}
      placeholder={typeof field.placeholder === "function" ? field.placeholder(staticData) : field.placeholder}
      min={field.min !== undefined ? field.min : (isNumericField ? 0 : undefined)}
      step={field.step || (isNumericField ? (disallowDecimals ? "1" : "any") : undefined)}
      onClick={(e) => onFieldClick?.(field, e)}
      onFocus={(e) => onFieldClick?.(field, e)}
      onKeyDown={(e) => {
        if (isNumericField) {
          // Disallow negative sign, plus sign, and scientific notation
          if (disallowNegative && (e.key === "-" || e.key === "+" || e.key === "e" || e.key === "E")) {
            e.preventDefault();
          }
          // Disallow decimal point and comma for fee and integer fields
          if (disallowDecimals && (e.key === "." || e.key === ",")) {
            e.preventDefault();
          }
        }
      }}
      onChange={(e) => {
        if (field.readOnly) return;
        let nextValue = e.target.value;
        if (field.type === "tel") nextValue = nextValue.replace(/\D/g, "").slice(0, 10);
        if (isNumericField) {
          if (disallowDecimals) {
            // Strip any non-digit characters including decimal points and negative signs
            nextValue = nextValue.replace(/\D/g, "");
          } else if (disallowNegative) {
            nextValue = nextValue.replace(/-/g, "");
          }
        }
        if (field.sanitize === "noSpecialChars") nextValue = nextValue.replace(/[^a-zA-Z0-9\s.\-]/g, "");
        if (field.sanitize === "noExtraNum") nextValue = nextValue.replace(/\D/g, "").slice(0, 6);
        if (field.sanitize === "noAlphabets" || field.sanitize === "accountNumber" || field.name === "accountNumber") {
          nextValue = nextValue.replace(/\D/g, "").slice(0, 18);
        }
        if (field.sanitize === "ifsc" || field.name === "ifscCode" || field.name === "ifsc") {
          nextValue = nextValue.replace(/[^A-Z0-9]/gi, "").slice(0, 11).toUpperCase();
        }
        if (field.sanitize === "validMail" || field.type === "email" || field.name === "mailId") {
          nextValue = nextValue.replace(/\s+/g, "");
        }
        onChange(nextValue);
      }}
      inputMode={
        field.type === "tel" ||
        isNumericField ||
        field.name === "accountNumber" ||
        field.sanitize === "accountNumber" ||
        field.sanitize === "noAlphabets"
          ? "numeric"
          : undefined
      }
      maxLength={field.type === "tel" ? 10 : undefined}
      className={`w-full p-2 ${isExternalReg ? "pr-9" : ""} border rounded ${
        field.readOnly ? "bg-gray-100 cursor-not-allowed text-gray-500" : "bg-[#fcfcfc]"
      } outline-none text-sm h-10 transition-colors ${
        hasError
          ? "border-red-400 focus:ring-1 focus:ring-red-400 focus:border-red-500"
          : "border-gray-200 focus:ring-1 focus:ring-blue-400"
      }`}
    />
  );

  if (isExternalReg) {
    return (
      <div className="relative w-full">
        {inputElem}
        
      </div>
    );
  }

  return inputElem;
};

// ─── FormLayout ─────────────────────────────────────────────
const FormLayout = ({
  config,
  editData,
  onSubmit,
  staticOverrides,
  submitLabel,
  dateFields,
  onFieldChange,
  errors: externalErrors = {},
  isAdmin = false,
}) => {
  const navigate = useNavigate();

  // Helper to run field validators across all static sections
  const runStaticValidators = (data) => {
    const errs = {};
    if (!data) return errs;
    config
      .filter((s) => s.type === "static")
      .forEach((section) => {
        section.fields.forEach((field) => {
          if (typeof field.validate === "function") {
            const err = field.validate(data[field.name], data);
            if (err) {
              errs[field.name] = err;
            }
          }
        });
      });
    return errs;
  };

  const [validationErrors, setValidationErrors] = useState({});

  const [staticData, setStaticData] = useState(() => {
    if (editData) {
      const data = {};
      config.filter((s) => s.type === "static").forEach((section) => {
        section.fields.forEach((field) => {
          if (field.type === "file") {
            data[field.name] = editData[field.name] ?? "";
          } else if (field.type === "multiselect" || field.type === "searchable-multiselect") {
            const rawVal = editData[field.name] ?? (field.name === "domains" ? (editData.domains || editData.domain) : (field.name === "domain" ? (editData.domain || editData.domains) : undefined));
            data[field.name] = safeParseArray(rawVal);
          } else if (field.type === "year") {
            const val = editData[field.name];
            data[field.name] = val ? (String(val).match(/\b\d{4}\b/)?.[0] || String(val)) : "";
          } else if (field.type === "date") {
            const val = editData[field.name];
            if (val) {
              try { data[field.name] = new Date(val).toISOString().split("T")[0]; }
              catch { data[field.name] = ""; }
            } else {
              data[field.name] = "";
            }
          } else if (field.type === "tel") {
            const codeKey = field.name === "phoneNumber" ? "countryCode" : `${field.name}CountryCode`;
            data[codeKey] = editData[codeKey] || editData.countryCode || "+91";
            data[field.name] = editData[field.name] !== undefined && editData[field.name] !== null
              ? editData[field.name]
              : getInitialFieldValue(field);
          } else {
            const val = editData[field.name];
            data[field.name] = val !== undefined && val !== null
              ? val
              : getInitialFieldValue(field);
            if (field.conditionalInput) {
              const condVal = editData[field.conditionalInput.name];
              data[field.conditionalInput.name] = condVal !== undefined && condVal !== null ? condVal : "";
            }
          }
        });
      });
      if (editData._id || editData.id) data.id = editData._id || editData.id;
      return data;
    }
    return createInitialStaticData(config, staticOverrides);
  });


  // Tracks individual optional fields deleted by the user within a dynamic row or static section
  const [removedRowFields, setRemovedRowFields] = useState({});
  const [removedStaticFields, setRemovedStaticFields] = useState({});

  const [dynamicData, setDynamicData] = useState(() => {
    if (editData) {
      const data = {};
      config.filter((s) => s.type === "dynamic").forEach((section) => {
        const list = editData[section.payloadKey || section.key];
        if (Array.isArray(list) && list.length > 0) {
          data[section.key] = list.map((item) => {
            let values = {};
            if (typeof item === "object" && item !== null && !Array.isArray(item)) {
              if (section.fields.length === 1) {
                const singleField = section.fields[0].name;
                values = {
                  [singleField]: item[singleField] || item.roundName || item.name || item.department || Object.values(item).find(v => typeof v === 'string') || "",
                };
              } else {
                values = { ...item };
              }
            } else {
              values = { [section.fields[0].name]: item };
            }
            if (section.fields.some((f) => f.type === "tel")) {
              values.countryCode = item.countryCode || "+91";
            }
            return {
              id: item?._id || `${Date.now()}-${Math.random()}`,
              values,
            };
          });
        } else {
          const rowCount = section.initialRows !== undefined ? section.initialRows : 1;
          data[section.key] = Array.from(
            { length: rowCount },
            (_, idx) => createEmptyDynamicRow(section, idx)
          );
        }
      });
      return data;
    }
    return createInitialDynamicData(config);
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const activeErrors = { ...validationErrors, ...(externalErrors || {}) };

  // ── External registration notice modal state ──
  const [isExternalNoticeOpen, setIsExternalNoticeOpen] = useState(false);
  const [hasSeenExternalNotice, setHasSeenExternalNotice] = useState(false);

  const handleFieldClick = (field, e, forceOpen = false) => {
    if (field?.name === "externalRegistrationLink") {
      if (forceOpen || !hasSeenExternalNotice) {
        setIsExternalNoticeOpen(true);
      }
    }
  };

  useEffect(() => {
    if (!editData && staticOverrides) {
      setStaticData((prev) => ({ ...prev, ...staticOverrides }));
    }
  }, [JSON.stringify(staticOverrides)]);

  const sectionMap = config.reduce((acc, section) => {
    if (section.type === "dynamic" && section.key) acc[section.key] = section;
    return acc;
  }, {});

  const addRow = (sectionKey) => {
    const section = sectionMap[sectionKey];
    if (!section) return;
    setDynamicData((prev) => {
      const currentRows = prev[sectionKey] || [];
      return {
        ...prev,
        [sectionKey]: [...currentRows, createEmptyDynamicRow(section, currentRows.length)],
      };
    });
  };

  const removeRow = (sectionKey, rowId) => {
    setDynamicData((prev) => ({
      ...prev,
      [sectionKey]: (prev[sectionKey] || []).filter((row) => row.id !== rowId),
    }));
  };

  const updateStaticField = (fieldName, value) =>
    setStaticData((prev) => {
      let updated = { ...prev, [fieldName]: value };
      if (onFieldChange) {
        const sideEffects = onFieldChange(fieldName, value, updated);
        if (sideEffects && typeof sideEffects === "object") {
          Object.assign(updated, sideEffects);
        }
      }

      // Automatically prune hidden dependent fields when a condition field changes
      updated = cleanHiddenFields(config, updated);

      // Re-run real-time static validators
      const nextValidationErrors = runStaticValidators(updated);
      setValidationErrors(nextValidationErrors);

      return updated;
    });

  const updateDynamicField = (sectionKey, rowId, fieldName, value) =>
    setDynamicData((prev) => ({
      ...prev,
      [sectionKey]: (prev[sectionKey] || []).map((row) =>
        row.id === rowId ? { ...row, values: { ...row.values, [fieldName]: value } } : row
      ),
    }));

  const buildPayload = () => {
    const payload = {};
    if (staticData.id) payload.id = staticData.id;

    // Prune any stale values for fields that are currently hidden
    const sanitizedData = cleanHiddenFields(config, staticData);

    config.forEach((section) => {
      const sectionVisible = isConditionMet(section.showWhen, sanitizedData);
      if (!sectionVisible) {
        if (section.type === "static") {
          section.fields.forEach((f) => {
            const payloadKey = f.payloadKey || f.name;
            payload[payloadKey] = Array.isArray(f.defaultValue) ? [] : "";
          });
        }
        return;
      }

      if (section.type === "static") {
        section.fields.forEach((field) => {
          const fieldVisible = !field.showWhen || isConditionMet(field.showWhen, sanitizedData);
          const payloadKey = field.payloadKey || field.name;
          if (!fieldVisible) {
            payload[payloadKey] = Array.isArray(field.defaultValue) ? [] : "";
            return;
          }

          const rawValue = sanitizedData[field.name];
          if (field.type === "tel") {
            const codeKey = field.name === "phoneNumber" ? "countryCode" : `${field.name}CountryCode`;
            payload[codeKey] = sanitizedData[codeKey] || "+91";
          }
          if (field.type === "file") {
            payload[payloadKey] = rawValue;
          } else if (field.type === "multiselect" || field.type === "searchable-multiselect" || Array.isArray(rawValue)) {
            payload[payloadKey] = Array.isArray(rawValue) ? rawValue : [];
          } else if (field.type === "dual-range" || field.type === "range-slider") {
            // Preserve dual-slider composite range object for consumers
            payload[payloadKey] = rawValue && typeof rawValue === "object" ? rawValue : { from: 0, to: 0 };
          } else {
            payload[payloadKey] = toCleanString(rawValue);
          }
          if (field.conditionalInput) {
            const condKey = field.conditionalInput.payloadKey || field.conditionalInput.name;
            const condRaw = sanitizedData[field.conditionalInput.name];
            payload[condKey] = toCleanString(condRaw);
          }
        });
      }

      if (section.type === "dynamic") {
        const rows = dynamicData[section.key] || [];
        if (section.fields.length === 1) {
          const field = section.fields[0];
          const payloadKey = section.payloadKey || field.payloadKey || field.name;
          payload[payloadKey] = extractDynamicList(rows, field.name);
          return;
        }
        const payloadKey = section.payloadKey || section.key;
        payload[payloadKey] = rows
          .map((row) => {
            const rowPayload = {};
            section.fields.forEach((field) => {
              const rowKey = field.payloadKey || field.name;
              const rawValue = row?.values?.[field.name];
              if (field.type === "file") rowPayload[rowKey] = rawValue;
              else if (field.type === "multiselect" || field.type === "searchable-multiselect" || Array.isArray(rawValue))
                rowPayload[rowKey] = Array.isArray(rawValue) ? rawValue : [];
              else rowPayload[rowKey] = toCleanString(rawValue);
            });
            if (section.fields.some((f) => f.type === "tel")) {
              rowPayload.countryCode = row?.values?.countryCode || "+91";
            }
            return rowPayload;
          })
          .filter((rowPayload) => Object.values(rowPayload).some(hasMeaningfulValue));
      }
    });

    return payload;
  };

  const buildFormData = (payload) => {
    const formData = new FormData();
    Object.entries(payload).forEach(([key, value]) => {
      if (value == null) return;
      if (value instanceof File) { formData.append(key, value); return; }
      if (Array.isArray(value)) { formData.append(key, JSON.stringify(value)); return; }
      if (typeof value === "object") { formData.append(key, JSON.stringify(value)); return; }
      formData.append(key, String(value));
    });
    return formData;
  };

  const validateForm = () => {
    const isEdit = !!staticData.id;

    // ── Check real-time field validator errors first ───────────
    const currentActiveErrors = { ...runStaticValidators(staticData), ...validationErrors, ...(externalErrors || {}) };
    const firstActiveErrorKey = Object.keys(currentActiveErrors).find((k) => currentActiveErrors[k]);
    if (firstActiveErrorKey) {
      toast.error(currentActiveErrors[firstActiveErrorKey]);
      return false;
    }

    for (const section of config) {
      if (section.showWhen && !isConditionMet(section.showWhen, staticData)) continue;

      if (section.type === "static") {
        for (const field of section.fields) {
          if (field.showWhen && !isConditionMet(field.showWhen, staticData)) continue;
          const isFieldRequired = isAdmin
            ? ADMIN_MANDATORY_FIELDS.includes(field.name)
            : field.required !== false;
          const value = staticData[field.name];
          if (field.type === "file" && isEdit && typeof value === "string" && value.trim() !== "") continue;
          if (!isFieldRequired && !hasMeaningfulValue(value)) continue;
          if (!hasMeaningfulValue(value)) {
            toast.error(`${field.label} is required`);
            return false;
          }
          if (field.type === "tel" && hasMeaningfulValue(value) && value.length !== 10) {
            toast.error(`${field.label} must be exactly 10 digits`);
            return false;
          }
          const isEmailField = field.sanitize === "validMail" || field.name === "mailId" || field.type === "email";
          if (isEmailField && !isValidEmail(value)) {
            toast.error(`${field.label} must be a valid email`);
            return false;
          }
          if (field.sanitize === "noExtraNum" && hasMeaningfulValue(value) && (value.length < 5 || value.length > 6)) {
            toast.error(`${field.label} must be between 5 and 6 digits`);
            return false;
          }
          const isIfscField = field.sanitize === "ifsc" || field.name === "ifscCode" || field.name === "ifsc";
          if (isIfscField && hasMeaningfulValue(value)) {
            const cleanIfsc = String(value).trim().toUpperCase();
            if (cleanIfsc.length !== 11) {
              toast.error(`${field.label} must be exactly 11 characters`);
              return false;
            }
            if (!isValidIFSC(cleanIfsc)) {
              toast.error(`${field.label} format is invalid. Format: 4 letters, 0, 6 characters (e.g. SBIN0001234)`);
              return false;
            }
          }
          const isAccountNumField = field.sanitize === "accountNumber" || field.sanitize === "noAlphabets" || field.name === "accountNumber";
          if (isAccountNumField && hasMeaningfulValue(value)) {
            const cleanAcc = String(value).trim();
            if (!/^\d+$/.test(cleanAcc)) {
              toast.error(`${field.label} must contain only digits`);
              return false;
            }
            if (!isValidAccountNumber(cleanAcc)) {
              toast.error(`${field.label} must be between 9 and 18 digits`);
              return false;
            }
          }
          const isFeeValidationField = field.name?.toLowerCase().includes("fee") || (field.type === "number" && field.allowDecimals === false);
          if (isFeeValidationField && hasMeaningfulValue(value)) {
            const numVal = Number(value);
            if (isNaN(numVal) || numVal < 0) {
              toast.error(`${field.label} cannot be negative`);
              return false;
            }
            if (!Number.isInteger(numVal) || String(value).includes(".")) {
              toast.error(`${field.label} cannot contain decimal values`);
              return false;
            }
          }
          if (field.type === "date" && field.name !== "registrationStartDate" && hasMeaningfulValue(value)) {
            const todayStr = getTodayDateString();
            let resolvedMin = resolveDateConstraint(field.min, staticData);
            if (resolvedMin === undefined && (field.name === "eventDate" || field.name === "eventEndDate") && !field.allowPast) {
              resolvedMin = todayStr;
            }
            if (resolvedMin && value < resolvedMin) {
              const minLabel = resolvedMin === todayStr
                ? "the current date"
                : (field.name === "registrationEndDate" && staticData?.registrationStartDate ? "Registration Start Date" : resolvedMin);
              toast.error(`${field.label} cannot be earlier than ${minLabel}`);
              return false;
            }
            const resolvedMax = resolveDateConstraint(field.max, staticData);
            if (resolvedMax && value > resolvedMax) {
              const maxLabel = field.name === "registrationEndDate" && staticData?.eventDate
                ? "the Event Date"
                : resolvedMax;
              toast.error(`${field.label} cannot be later than ${maxLabel}`);
              return false;
            }
          }
          if (field.conditionalInput) {
            const isCondActive = staticData[field.name] === (field.conditionalInput.showWhen || "Yes");
            const isCondRequired = isAdmin ? false : (field.conditionalInput.required === true);
            if (isCondActive && isCondRequired) {
              const condValue = staticData[field.conditionalInput.name];
              if (!hasMeaningfulValue(condValue)) {
                toast.error(`Please enter details for ${field.label}`);
                return false;
              }
            }
          }
        }
      }

      if (section.type === "dynamic") {
        const rows = dynamicData[section.key] || [];
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const isFirstRow = i === 0;
          const isRowRequired = section.onlyFirstRowRequired ? isFirstRow : true;
          const hasAnyValue = section.fields.some((f) => hasMeaningfulValue(row?.values?.[f.name]));
          
          if (!isRowRequired && !hasAnyValue) continue;

          for (const field of section.fields) {
            const fieldRequired = isAdmin ? false : (isRowRequired && field.required !== false);
            const value = row.values[field.name];
            
            if (fieldRequired && !hasMeaningfulValue(value)) {
              toast.error(`${section.title} (Row ${i + 1}): ${field.label} is required`);
              return false;
            }
            if (hasMeaningfulValue(value)) {
              if (field.type === "tel" && value.length !== 10) {
                toast.error(`${section.title} (Row ${i + 1}): ${field.label} must be exactly 10 digits`);
                return false;
              }
              const isEmailField = field.sanitize === "validMail" || field.name === "mailId" || field.type === "email";
              if (isEmailField && !isValidEmail(value)) {
                toast.error(`${section.title} (Row ${i + 1}): Please enter a valid Email Id`);
                return false;
              }
              if (field.sanitize === "noExtraNum" && (value.length < 5 || value.length > 6)) {
                toast.error(`${section.title} (Row ${i + 1}): ${field.label} must be between 5 and 6 digits`);
                return false;
              }
              const isIfscField = field.sanitize === "ifsc" || field.name === "ifscCode" || field.name === "ifsc";
              if (isIfscField && hasMeaningfulValue(value)) {
                const cleanIfsc = String(value).trim().toUpperCase();
                if (cleanIfsc.length !== 11) {
                  toast.error(`${section.title} (Row ${i + 1}): ${field.label} must be exactly 11 characters`);
                  return false;
                }
                if (!isValidIFSC(cleanIfsc)) {
                  toast.error(`${section.title} (Row ${i + 1}): ${field.label} format is invalid (e.g. SBIN0001234)`);
                  return false;
                }
              }
              const isAccountNumField = field.sanitize === "accountNumber" || field.sanitize === "noAlphabets" || field.name === "accountNumber";
              if (isAccountNumField && hasMeaningfulValue(value)) {
                const cleanAcc = String(value).trim();
                if (!isValidAccountNumber(cleanAcc)) {
                  toast.error(`${section.title} (Row ${i + 1}): ${field.label} must be between 9 and 18 digits`);
                  return false;
                }
              }
            }
          }
        }
      }
    }

    // ── Global Event & Registration Date Relationship Validations ──────────
    if (hasMeaningfulValue(staticData.eventDate)) {
      if (hasMeaningfulValue(staticData.registrationEndDate) && staticData.registrationEndDate > staticData.eventDate) {
        toast.error("Registration End Date cannot be later than Event Date");
        return false;
      }
      if (hasMeaningfulValue(staticData.eventEndDate) && staticData.eventEndDate < staticData.eventDate) {
        toast.error("Event End Date cannot be earlier than Event Date");
        return false;
      }
    }

    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    try {
      setIsSubmitting(true);
      const payload = buildPayload();
      const formData = buildFormData(payload);
      await onSubmit(formData, payload, staticData);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to save");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full">
      <form
        onSubmit={handleSubmit}
        className="w-full space-y-5 bg-white p-4 md:p-6 lg:p-8 rounded-lg shadow-sm border border-[#EAECF0]"
      >
        {config
          .filter((section) => {
            if (!section.showWhen) return true;
            const { field: watchField, value } = section.showWhen;
            const currentValue = staticData[watchField];
            return Array.isArray(value)
              ? value.includes(currentValue)
              : currentValue === value;
          })
          .map((section, sectionIndex) => {
            const rows = dynamicData[section.key] || [];

            return (
              <div key={sectionIndex} className="space-y-6 border-b pb-6 last:border-b-0">
                <div className="flex flex-col gap-2 md:flex-row md:justify-between md:items-center">
                  <div>
                    <h2 className="font-source font-semibold text-lg md:text-xl leading-none tracking-normal text-[#000000]">
                      {section.title}
                    </h2>
                    {section.subtitle && (
                      <p className="text-xs md:text-sm text-gray-500 font-medium mt-1">
                        {section.subtitle}
                      </p>
                    )}
                  </div>
                  {section.type === "dynamic" && (
                    <button
                      type="button"
                      onClick={() => addRow(section.key)}
                      className="bg-[#171717] hover:bg-[#2b2b2b] text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                    >
                      <Plus size={16} /> Add {section.itemLabel || section.title?.replace(/ Details$/i, "").replace(/s$/i, "") || "Item"}
                    </button>
                  )}
                </div>

                {/* STATIC */}
                {section.type === "static" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6">
                    {section.fields
                      .filter((field) => isConditionMet(field.showWhen, staticData) && !removedStaticFields[field.name])
                      .map((field, fieldIndex) => (
                        <div key={field.name || fieldIndex} className={`${field.span === 2 ? "md:col-span-2" : ""} min-w-0 flex flex-col justify-start`}>
                          <div className="flex items-center justify-between mb-2">
                            <Label
                              text={field.label}
                              required={isAdmin ? ADMIN_MANDATORY_FIELDS.includes(field.name) : field.required !== false}
                              className="mb-0"
                              onInfoClick={field.name === "externalRegistrationLink" ? () => handleFieldClick(field, null, true) : undefined}
                            />
                            {field.deletable && (
                              <button
                                type="button"
                                onClick={() => {
                                  updateStaticField(field.name, "");
                                  setRemovedStaticFields((prev) => ({ ...prev, [field.name]: true }));
                                }}
                                className="text-red-500 hover:text-red-700 hover:bg-red-50 rounded p-1 transition-colors cursor-pointer"
                                title={`Delete ${field.label}`}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                          <FormInput
                            field={field}
                            value={staticData[field.name]}
                            onChange={(value) => updateStaticField(field.name, value)}
                            inputName={field.name}
                            staticData={staticData}
                            hasError={!!activeErrors[field.name]}
                            onFieldClick={handleFieldClick}
                            countryCode={staticData[field.name === "phoneNumber" ? "countryCode" : `${field.name}CountryCode`] || "+91"}
                            onCountryCodeChange={(code) => {
                              const codeKey = field.name === "phoneNumber" ? "countryCode" : `${field.name}CountryCode`;
                              updateStaticField(codeKey, code);
                            }}
                          />
                          {activeErrors[field.name] ? (
                            <p className="text-[12px] text-red-500 mt-1 font-medium flex items-center gap-1.5 animate-in fade-in duration-150">
                              <span className="w-1.5 h-1.5 rounded-full bg-red-500 inline-block shrink-0" />
                              {activeErrors[field.name]}
                            </p>
                          ) : (field.hint || field.description || field.helpText || field.name === "externalRegistrationLink") ? (
                            <p className="text-[12px] text-gray-500 mt-1 font-normal leading-relaxed">
                              {typeof field.hint === "function"
                                ? field.hint(staticData)
                                : (field.hint || field.description || field.helpText)}
                            </p>
                          ) : null}
                          {field.conditionalInput && staticData[field.name] === (field.conditionalInput.showWhen || "Yes") && (
                            <div className="mt-3">
                              <Label
                                text={field.conditionalInput.label || `${field.label.replace(/ Opportunity$/i, "")} Details`}
                                required={isAdmin ? false : (field.conditionalInput.required === true)}
                              />
                              <FormInput
                                field={{
                                  ...field.conditionalInput,
                                  placeholder: field.conditionalInput.placeholder || `Enter ${field.label.toLowerCase()} details...`,
                                }}
                                value={staticData[field.conditionalInput.name]}
                                onChange={(value) => updateStaticField(field.conditionalInput.name, value)}
                                inputName={field.conditionalInput.name}
                                staticData={staticData}
                                hasError={!!activeErrors[field.conditionalInput.name]}
                              />
                              {activeErrors[field.conditionalInput.name] && (
                                <p className="text-[12px] text-red-500 mt-1 font-medium flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-red-500 inline-block shrink-0" />
                                  {activeErrors[field.conditionalInput.name]}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                )}

                {/* DYNAMIC: grid-6 */}
                {section.type === "dynamic" && section.dynamicStyle === "grid-6" && (
                  <div className="space-y-4">
                    {(dynamicData[section.key] || []).length === 0 ? (
                      <div className="border border-dashed border-gray-300 rounded-xl p-6 text-center bg-gray-50/60 flex flex-col items-center justify-center">
                        <p className="text-sm text-gray-500 mb-3">
                          No {section.itemLabel ? `${section.itemLabel.toLowerCase()}s` : "items"} added yet.
                        </p>
                        {/* <button
                          type="button"
                          onClick={() => addRow(section.key)}
                          className="inline-flex items-center gap-2 px-4 py-2 bg-[#171717] hover:bg-[#2b2b2b] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer shadow-sm"
                        >
                          <Plus size={16} /> Add {section.itemLabel || section.fields?.[0]?.label || section.title?.replace(/ Details$/i, "").replace(/s$/i, "") || "Item"}
                        </button> */}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6">
                        {(dynamicData[section.key] || []).map((rowData, index) => {
                          const baseField = section.fields[0];
                          const itemLabelText = section.itemLabel || baseField?.label || section.title;
                          const totalItems = (dynamicData[section.key] || []).length;
                          return (
                            <div key={rowData.id} className="relative min-w-0">
                              <div className="flex items-center justify-between mb-1.5 min-h-[22px]">
                                <Label text={`${itemLabelText} ${index + 1}`} required={isAdmin ? false : (baseField?.required !== false)} className="mb-0" />
                                {totalItems > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => removeRow(section.key, rowData.id)}
                                    className="text-red-500 hover:bg-red-50 p-1 rounded transition-colors cursor-pointer"
                                    title={`Delete ${itemLabelText} ${index + 1}`}
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                )}
                              </div>
                              <FormInput
                                field={baseField}
                                value={rowData.values[baseField.name]}
                                onChange={(value) => updateDynamicField(section.key, rowData.id, baseField.name, value)}
                                inputName={`${section.key}_${rowData.id}_${baseField.name}`}
                                countryCode={rowData.values.countryCode || "+91"}
                                onCountryCodeChange={(code) => updateDynamicField(section.key, rowData.id, "countryCode", code)}
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* DYNAMIC: row-action */}
                {section.type === "dynamic" && section.dynamicStyle === "row-action" && (
                  <div className="space-y-4">
                    {(dynamicData[section.key] || []).length === 0 ? (
                      <div className="border border-dashed border-gray-300 rounded-xl p-6 text-center bg-gray-50/60 flex flex-col items-center justify-center">
                        <p className="text-sm text-gray-500 mb-3">
                          No {section.itemLabel ? `${section.itemLabel.toLowerCase()}s` : "items"} added yet.
                        </p>
                        {/* <button
                          type="button"
                          onClick={() => addRow(section.key)}
                          className="inline-flex items-center gap-2 px-4 py-2 bg-[#171717] hover:bg-[#2b2b2b] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer shadow-sm"
                        >
                          + Add {section.itemLabel || section.title?.replace(/ Details$/i, "").replace(/s$/i, "") || "Item"}
                        </button> */}
                      </div>
                    ) : (
                      (dynamicData[section.key] || []).map((rowData, rowIndex) => {
                        const visibleFields = section.fields.filter(
                          (f) => !removedRowFields[`${section.key}_${rowData.id}_${f.name}`]
                        );
                        return (
                        <div key={rowData.id} className={`grid grid-cols-1 ${visibleFields.length >= 4 ? "md:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]" : visibleFields.length === 2 ? "md:grid-cols-2 lg:grid-cols-[repeat(2,minmax(0,1fr))_auto]" : visibleFields.length === 1 ? "md:grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto]" : "md:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto]"} gap-4 items-end`}>
                          {visibleFields.map((field, fieldIndex) => {
                            const isFieldRequired = isAdmin
                              ? false
                              : (section.onlyFirstRowRequired
                                  ? rowIndex === 0 && field.required !== false
                                  : field.required !== false);
                            const fieldKey = `${section.key}_${rowData.id}_${field.name}`;
                            return (
                              <div key={field.name || fieldIndex}>
                                <div className="flex items-center justify-between mb-2">
                                  <Label text={field.label} required={isFieldRequired} className="mb-0" />
                                  {field.deletable && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        updateDynamicField(section.key, rowData.id, field.name, "");
                                        setRemovedRowFields((prev) => ({ ...prev, [fieldKey]: true }));
                                      }}
                                      className="text-red-500 hover:text-red-700 hover:bg-red-50 rounded p-1 transition-colors cursor-pointer"
                                      title={`Delete ${field.label}`}
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  )}
                                </div>
                                <FormInput
                                  field={field}
                                  value={rowData.values[field.name]}
                                  onChange={(value) => updateDynamicField(section.key, rowData.id, field.name, value)}
                                  inputName={`${section.key}_${rowData.id}_${field.name}`}
                                  countryCode={rowData.values.countryCode || "+91"}
                                  onCountryCodeChange={(code) => updateDynamicField(section.key, rowData.id, "countryCode", code)}
                                />
                              </div>
                            );
                          })}
                          <div className="flex items-end justify-start lg:justify-center">
                            <button
                              type="button"
                              onClick={() => removeRow(section.key, rowData.id)}
                              className={`${ACTION_BTN_CLASS} text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg p-2 transition-colors cursor-pointer`}
                              title="Delete row"
                            >
                              <Trash2 size={18} />
                            </button>
                          </div>
                        </div>
                        );
                      })
                    )}
                  </div>
                )}

                {/* DYNAMIC: default (col-span) */}
                {section.type === "dynamic" && !section.dynamicStyle && (
                  <div className="space-y-4">
                    {rows.map((rowData, rowIndex) => {
                      const isLastRow = rowIndex === rows.length - 1;
                      return (
                        <div key={rowData.id} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                          {section.fields.map((field, fieldIndex) => (
                            <div key={fieldIndex} className={field.colSpan}>
                              <Label text={field.label} required={isAdmin ? false : (field.required !== false)} />
                              <FormInput
                                field={field}
                                value={rowData.values[field.name]}
                                onChange={(value) => updateDynamicField(section.key, rowData.id, field.name, value)}
                                inputName={`${section.key}_${rowData.id}_${field.name}`}
                                countryCode={rowData.values.countryCode || "+91"}
                                onCountryCodeChange={(code) => updateDynamicField(section.key, rowData.id, "countryCode", code)}
                              />
                            </div>
                          ))}
                          {/* spacer col always present; delete icon available whenever more than 1 row */}
                          <div className="md:col-span-1 flex justify-center pb-2 h-10 items-center">
                            {rows.length > 1 && (
                              <Trash2
                                size={18}
                                className="text-red-500 cursor-pointer hover:scale-110 transition"
                                onClick={() => removeRow(section.key, rowData.id)}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

        <div className="flex flex-col-reverse md:flex-row justify-end gap-3 md:gap-4 pt-4 md:pt-6">
          <button type="button" onClick={() => navigate(-1)} className="w-full md:w-auto px-6 md:px-10 py-2 border border-gray-300 rounded text-gray-500 font-bold hover:bg-gray-50">
            Cancel
          </button>
          <button type="submit" disabled={isSubmitting} className="w-full md:w-auto px-6 md:px-10 py-2 bg-[#171717] text-white rounded font-bold shadow-md hover:bg-[#171717] disabled:opacity-70">
            {isSubmitting ? "Saving..." : submitLabel || (editData ? "Update" : "Save")}
          </button>
        </div>
      </form>

      {/* ─── External Registration Notice Modal ──────────────────────── */}
      {isExternalNoticeOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150"
          onClick={() => {
            setIsExternalNoticeOpen(false);
            setHasSeenExternalNotice(true);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="external-notice-title"
            className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden transform transition-all animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between p-5 md:p-6 pb-4 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0 shadow-xs">
                  <AlertCircle size={22} className="stroke-[2.2]" />
                </div>
                <div>
                  <h3 id="external-notice-title" className="text-base md:text-lg font-bold text-gray-900 leading-tight">
                    External Registration Notice
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Important details regarding external forms
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsExternalNoticeOpen(false);
                  setHasSeenExternalNotice(true);
                }}
                className="text-gray-400 hover:text-gray-700 p-1.5 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 md:p-6 space-y-3.5 bg-gray-50/50">
              <div className="bg-white p-4 sm:p-5 rounded-xl border border-amber-100/90 shadow-xs space-y-3">
                <p className="text-gray-800 text-sm leading-relaxed">
                  <span className="font-semibold text-gray-900">Please note:</span> GradEnvy’s direct management features — including attendance tracking, candidate/participant dashboards, application management, certificate generation, and related services — are available for postings managed through GradEnvy and may not apply to externally registered opportunities.
                </p>
                <p className="text-gray-600 text-xs sm:text-sm leading-relaxed pt-3 border-t border-gray-100">
                  Any issues related to the external registration or application website should be addressed with the respective company/organizer.
                </p>
              </div>
            </div>

            {/* Footer Action */}
            <div className="p-4 md:p-5 bg-white border-t border-gray-100 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setIsExternalNoticeOpen(false);
                  setHasSeenExternalNotice(true);
                }}
                className="w-full sm:w-auto px-6 py-2.5 bg-[#171717] hover:bg-black text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer shadow-sm focus:outline-none focus:ring-2 focus:ring-gray-900 focus:ring-offset-2"
              >
                I Understand
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FormLayout;