import React from 'react';
import { Search, Plus, ChevronDown, ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { toast } from 'react-toastify';
/**
 * Reusable dynamic data table providing integrated search, actions, 
 * responsive layouts, and automatic internal pagination with accurate 
 * continuous row numbering and visible record range boundaries across pages.
 */
const DynamicTable = ({
  columns = [],
  dataSource = [],
  rowKey = "id",
  onRowClick,
  showSearch = false,
  searchPlaceholder = "Search ...",
  onSearch,
  filters = [],
  showAddButton = false,
  addButtonLabel = "Add",
  addButtonIcon,
  addButtonDisabled = false,
  disabledAddMessage = "Profile needs to be completed to post.",
  onAdd,
  showExportButton = false,
  exportButtonLabel = "Export CSV",
  onExport,
  loading = false,
  showPagination = false,
  currentPage = 1,
  pageSize = 10,
  onPageChange,
  plain = false,
  extraActions = null,
}) => {
  const hasActionBar = showSearch || filters.length > 0 || showAddButton || showExportButton || Boolean(extraActions);

  // Internal Pagination Logic: Automatically slices to 10 rows per page if showPagination is true
  const totalItems = dataSource.length;
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const displayData = showPagination ? dataSource.slice(startIndex, endIndex) : dataSource;
  const totalPages = Math.ceil(totalItems / pageSize);
  const fromRecord = totalItems === 0 ? 0 : startIndex + 1;
  const toRecord = totalItems === 0 ? 0 : Math.min(startIndex + displayData.length, totalItems);

  // Table Heading Style
  const headerStyle = {
    fontFamily: "'Source Sans 3', sans-serif",
    fontWeight: 600,
    fontSize: '16px',
    lineHeight: '100%',
  };

  // Table Body Text Style
  const rowTextStyle = {
    fontFamily: "'Source Sans 3', sans-serif", // Matches Source Sans Pro fallback
    fontWeight: 400,
    fontSize: '14px',
    lineHeight: '100%',
  };

  return (
    <div className={`w-full overflow-hidden ${plain ? '' : 'bg-white rounded-[10px] shadow-sm border border-gray-100'}`}>

      {/* 1. Action Bar */}
      {hasActionBar && (
        <div className="p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex-1 min-w-[220px]">
            {showSearch && (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input
                  type="text"
                  placeholder={searchPlaceholder}
                  onChange={(e) => onSearch?.(e.target.value)}
                  className="w-full sm:max-w-[200px] pl-10 pr-4 py-2.5 bg-[#F9FAFB] border border-gray-200 rounded-xl focus:outline-none focus:border-[#171717] transition-all text-sm"
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {filters.map((f) => (
              <div key={f.key} className="relative min-w-[160px]">
                <select
                  value={f.value}
                  onChange={(e) => f.onChange?.(e.target.value)}
                  className="appearance-none w-full bg-[#F9FAFB] border border-gray-200 text-gray-700 py-2.5 px-4 pr-10 rounded-xl text-sm focus:outline-none cursor-pointer"
                >
                  <option value="">{f.placeholder}</option>
                  {f.options?.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
              </div>
            ))}

            {showAddButton && (
              <button
                type="button"
                aria-disabled={addButtonDisabled}
                onClick={() => {
                  if (addButtonDisabled) {
                    toast.warning(disabledAddMessage, { toastId: "incomplete-profile-post" });
                    return;
                  }
                  onAdd?.();
                }}
                title={addButtonDisabled ? disabledAddMessage : addButtonLabel}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all ${
                  addButtonDisabled
                    ? "bg-gray-300 text-gray-500 cursor-not-allowed opacity-60 shadow-none"
                    : "bg-[#171717] text-white hover:bg-black active:scale-95 cursor-pointer shadow-md shadow-blue-100"
                }`}
              >
                {addButtonIcon || <Plus size={18} />}
                {addButtonLabel}
              </button>
            )}

            {showExportButton && (
              <button
                onClick={onExport}
                className="flex items-center gap-2 bg-[#12B76A] hover:bg-[#0E9F5B] text-white px-4 py-2.5 rounded-xl font-semibold transition-all active:scale-95 text-sm shadow-sm"
              >
                <Download size={16} />
                {exportButtonLabel}
              </button>
            )}

            {extraActions}
          </div>
        </div>
      )}

      {/* 2. Table Area */}
      <div className="overflow-x-auto md:px-6 ">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-white border-y border-gray-100">
              {columns.map((col, index) => (
                <th
                  key={col.key || col.dataIndex}
                  className={`
                  px-6 py-4 whitespace-nowrap bg-gray-50 text-primary border-y border-gray-200
                  ${index !== 0 ? "border-l" : ""}
                  ${index !== columns.length - 1 ? "border-r" : ""}
                `}
                  style={headerStyle}
                >
                  {col.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr><td colSpan={columns.length} className="text-center py-20 text-gray-400">Loading...</td></tr>
            ) : displayData.length > 0 ? (
              displayData.map((record, index) => (
                <tr
                  key={record[rowKey] || index}
                  onClick={() => onRowClick?.(record)}
                  className={`transition-colors  ${onRowClick ? 'hover:bg-gray-50/50 cursor-pointer' : ''}`}
                >
                  {columns.map((col, colIndex) => (
                    <td
                      key={col.key || col.dataIndex}
                      className={`
                        px-6 py-3 whitespace-nowrap text-secondary border-y border-gray-200
                        ${colIndex !== 0 ? "border-l" : ""}
                        ${colIndex !== columns.length - 1 ? "border-r" : ""}
                      `}
                      style={rowTextStyle}
                    >
                      {col.render
                        ? col.render(record[col.dataIndex], record, index)
                        : (col.title === '#' || col.dataIndex === 'index' || col.dataIndex === 'sNo') && record[col.dataIndex] === undefined
                          ? (showPagination ? startIndex + index + 1 : index + 1)
                          : record[col.dataIndex]}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr><td colSpan={columns.length} className="text-center py-20 text-gray-400">No records found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* 3. Pagination Footer */}
      {showPagination && (
        <div className="p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 bg-white">
          <p className="text-base sm:text-[20px] text-gray-500 font-medium">
            Showing <span className="text-gray-900 text-lg sm:text-[22px] font-bold">{displayData.length} Out of {totalItems}</span>
          </p>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onPageChange?.(currentPage - 1)}
              disabled={currentPage === 1}
              className="p-2 rounded-lg border border-gray-200 text-gray-400 hover:bg-gray-50 disabled:opacity-30"
            >
              <ChevronLeft size={20} />
            </button>

            {[...Array(totalPages)].map((_, i) => (
              <button
                key={i + 1}
                onClick={() => onPageChange?.(i + 1)}
                className={`w-9 h-9 rounded-lg text-sm font-bold transition-all ${currentPage === i + 1
                  ? 'bg-[#171717] text-white shadow-md'
                  : 'border border-gray-200 text-secondary hover:bg-gray-50'
                  }`}
              >
                {i + 1}
              </button>
            ))}

            <button
              onClick={() => onPageChange?.(currentPage + 1)}
              disabled={currentPage >= totalPages}
              className="p-2 rounded-lg border border-gray-200 text-gray-400 hover:bg-gray-50 disabled:opacity-30"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DynamicTable;
