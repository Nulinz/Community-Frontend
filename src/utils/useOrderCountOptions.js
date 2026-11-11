import { useEffect, useMemo, useState } from "react";

const MAX_ORDER_COUNT = 500;

/**
 * Normalizes API list responses across admin listing endpoints into an array.
 */
const extractList = (res) => {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  const source = res?.data && typeof res.data === "object" ? res.data : res;
  if (!source || typeof source !== "object") return [];
  const candidateKeys = ["data", "jobs", "internships", "events", "seminars", "competitions", "conferences"];
  for (const key of candidateKeys) {
    if (Array.isArray(source[key])) return source[key];
  }
  return [];
};

/**
 * Fetches all records for a module (admin-only) and computes available 1..500
 * `order_count` options, excluding ranks already used by other items while
 * retaining the current edited item's rank.
 */
export const useOrderCountOptions = (fetchAllFn, editData, isAdmin) => {
  const [existingItems, setExistingItems] = useState([]);

  useEffect(() => {
    if (!isAdmin || typeof fetchAllFn !== "function") return;
    let active = true;

    const loadItems = async () => {
      try {
        const res = await fetchAllFn("all");
        if (!active) return;
        setExistingItems(extractList(res));
      } catch (err) {
        console.error("Failed to fetch records for order_count options:", err);
      }
    };

    loadItems();
    return () => {
      active = false;
    };
  }, [fetchAllFn, isAdmin]);

  return useMemo(() => {
    if (!isAdmin) return [];
    const currentId = editData?._id || editData?.id;

    const takenOrders = new Set(
      existingItems
        .filter((item) => {
          const itemId = item?._id || item?.id;
          const isCurrent = currentId && itemId && String(itemId) === String(currentId);
          return (
            !isCurrent &&
            item?.order_count !== null &&
            item?.order_count !== undefined &&
            Number(item.order_count) > 0
          );
        })
        .map((item) => Number(item.order_count))
    );

    const available = [];
    for (let i = 1; i <= MAX_ORDER_COUNT; i++) {
      if (!takenOrders.has(i)) {
        available.push(String(i));
      }
    }
    return available;
  }, [existingItems, editData, isAdmin]);
};

/**
 * Returns a copy of `editData` with `order_count` normalized to a string
 * expected by `FormLayout` select inputs.
 */
export const withNormalizedOrderCount = (editData) => {
  if (!editData) return undefined;
  const raw = editData.order_count;
  return {
    ...editData,
    order_count: raw !== null && raw !== undefined && raw !== "" ? String(raw) : "",
  };
};

/**
 * Injects the admin-only `order_count` ("Display Order Priority") select field
 * into the first form section without mutating the source config object.
 * Supports both section-array configs (`[...]`) and wrapped configs (`{ sections: [...] }`).
 */
export const injectOrderCountField = (config, orderCountOptions, isAdmin) => {
  if (!isAdmin || !config) return config;

  const orderField = {
    name: "order_count",
    label: "Display Order Priority",
    type: "select",
    options: orderCountOptions,
    defaultValue: "",
    placeholder: "Select display order (1 is top priority)",
    searchable: true,
    required: false,
  };

  if (Array.isArray(config)) {
    return config.map((section, idx) =>
      idx === 0 && Array.isArray(section?.fields)
        ? { ...section, fields: [...section.fields, orderField] }
        : section
    );
  }

  if (Array.isArray(config.sections)) {
    return {
      ...config,
      sections: config.sections.map((section, idx) =>
        idx === 0 && Array.isArray(section?.fields)
          ? { ...section, fields: [...section.fields, orderField] }
          : section
      ),
    };
  }

  return config;
};

/**
 * Convenience hook for static-config forms (Event, Seminar, Competition, Conference):
 * fetches taken orders, injects the `order_count` field for admins, and normalizes `editData`.
 */
export const useOrderCountForm = (baseConfig, fetchAllFn, editData, isAdmin) => {
  const orderCountOptions = useOrderCountOptions(fetchAllFn, editData, isAdmin);
  const resolvedConfig = useMemo(
    () => injectOrderCountField(baseConfig, orderCountOptions, isAdmin),
    [baseConfig, orderCountOptions, isAdmin]
  );
  const normalizedEditData = useMemo(
    () => withNormalizedOrderCount(editData),
    [editData]
  );

  return { resolvedConfig, normalizedEditData };
};
