import React, { useState, useEffect } from "react";
import { X, CheckCircle2, Loader2 } from "lucide-react";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5001").replace(/\/+$/, "");

/**
 * Responsive lead-capture modal for upcoming mobile app launches (e.g., iOS App Store).
 * Collects visitor name, phone, and email into the backend waitlist for conversion follow-up
 * without redirecting to an unpublished store listing.
 */
const AppWaitlistModal = ({ isOpen, onClose, platform = "ios" }) => {
  const [formData, setFormData] = useState({ name: "", phone: "", email: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    setSubmitted(false);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = formData.name.trim();
    const trimmedPhone = formData.phone.trim();
    const trimmedEmail = formData.email.trim();

    if (!trimmedName) {
      setError("Please enter your name.");
      return;
    }
    if (trimmedPhone.replace(/\D/g, "").length < 10) {
      setError("Please enter a valid 10-digit phone number.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const response = await fetch(`${API_BASE}/api/common/app-waitlist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          phone: trimmedPhone,
          email: trimmedEmail,
          platform,
          source: "landing_page",
        }),
      });

      const data = await response.json();
      if (!response.ok || !data?.success) {
        throw new Error(data?.message || "Failed to save your details. Please try again.");
      }

      setSubmitted(true);
      setFormData({ name: "", phone: "", email: "" });
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="waitlist-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl bg-[#0F172A] border border-white/15 p-6 sm:p-7 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors"
        >
          <X size={20} />
        </button>

        {submitted ? (
          <div className="py-4 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
            <h3 id="waitlist-modal-title" className="text-xl font-semibold">
              You're on the iOS Waitlist!
            </h3>
            <p className="text-sm text-gray-300 leading-relaxed">
              Thanks for registering. We'll reach out to you as soon as the Grad Envy iOS app goes live on the App Store.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-white text-black font-semibold text-sm hover:bg-gray-100 transition-colors"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="mb-5 pr-6">
              <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-blue-400 bg-blue-500/10 border border-blue-500/20 px-2.5 py-0.5 rounded-full mb-2">
                Coming Soon on iOS
              </span>
              <h3 id="waitlist-modal-title" className="text-xl sm:text-2xl font-semibold">
                Get Early Access
              </h3>
              <p className="text-sm text-gray-300 mt-1">
                Leave your details and we'll notify you as soon as our App Store release is live.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="waitlist-name" className="block text-xs font-medium text-gray-300 mb-1.5">
                  Full Name
                </label>
                <input
                  id="waitlist-name"
                  name="name"
                  type="text"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Enter your name"
                  required
                  className="w-full rounded-xl bg-[#1E293B] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label htmlFor="waitlist-phone" className="block text-xs font-medium text-gray-300 mb-1.5">
                  Phone Number
                </label>
                <input
                  id="waitlist-phone"
                  name="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="Enter your phone number"
                  required
                  className="w-full rounded-xl bg-[#1E293B] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label htmlFor="waitlist-email" className="block text-xs font-medium text-gray-300 mb-1.5">
                  Email Address
                </label>
                <input
                  id="waitlist-email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  required
                  className="w-full rounded-xl bg-[#1E293B] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:border-blue-500"
                />
              </div>

              {error && (
                <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-white text-black font-semibold text-sm hover:bg-gray-100 disabled:opacity-60 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 size={16} className="animate-spin" />}
                {submitting ? "Submitting..." : "Notify Me"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

export default AppWaitlistModal;

