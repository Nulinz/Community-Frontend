import React from "react";
import { useMain } from "../context/MainContext";

/**
 * Displays a record's admin-assigned `order_count` (Display Order Priority)
 * in module profile views (Jobs, Internships, Events, Seminars, Competitions, Conferences).
 * Restricted to admin users so internal ranking priorities stay private from organizer views.
 */
const OrderCountDisplay = ({ orderCount, variant = "dark", className = "" }) => {
  const { user } = useMain();
  if (String(user?.role || "").trim().toLowerCase() !== "admin") return null;

  const numericCount = Number(orderCount);
  const hasRank =
    orderCount !== null &&
    orderCount !== undefined &&
    orderCount !== "" &&
    Number.isFinite(numericCount) &&
    numericCount > 0;

  const displayValue = hasRank ? `#${numericCount}` : "—";

  if (variant === "badge") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[14px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 ${className}`}
        title="Admin Display Order Priority"
      >
        <span className="text-xs uppercase tracking-wider font-bold">Priority:</span>
        <span>{hasRank ? `#${numericCount}` : "Unranked"}</span>
      </span>
    );
  }

  if (variant === "hero") {
    return (
      <div
        className={`bg-white p-3 sm:p-3.5 md:p-4 xl:p-6 rounded-[14px] sm:rounded-[16px] xl:rounded-[24px] min-w-0 xl:min-w-[155px] flex flex-col justify-center text-gray-900 shadow-xl w-full xl:w-auto ${className}`}
        title="Admin Display Order Priority"
      >
        <p className="font-source text-[8px] sm:text-[9px] md:text-[10px] xl:text-[10px] font-semibold leading-[13px] sm:leading-[14px] tracking-[0.5px] align-middle uppercase text-[#64748B] mb-1">
          Display Order
        </p>
        <p className="text-[18px] sm:text-[20px] md:text-[22px] lg:text-[24px] xl:text-[30px] font-bold leading-[24px] sm:leading-[26px] md:leading-[28px] lg:leading-[30px] xl:leading-[36px] tracking-[0px] align-middle text-[#171717] font-source">
          {displayValue}
        </p>
      </div>
    );
  }

  return (
    <div
      className={`rounded-[18px] bg-[linear-gradient(119.97deg,_#171717_0%,_#171717_100%)] text-white p-4 md:p-5 min-h-[100px] md:min-h-[130px] flex flex-col justify-center sm:min-w-[140px] ${className}`}
      title="Admin Display Order Priority"
    >
      <p className="uppercase tracking-[1px] text-[10px] md:text-[11px] font-bold mb-3">
        Display Order
      </p>
      <p className="text-[28px] md:text-[40px] leading-none font-bold font-outfit">
        {displayValue}
      </p>
    </div>
  );
};

export default OrderCountDisplay;
