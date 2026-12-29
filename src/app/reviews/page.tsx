"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Edit3,
  Eye,
  EyeOff,
  Home,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { ProductReview } from "@/lib/types";

type ReviewFilter = "ALL" | "HOME" | "PRODUCT" | "HIDDEN";

export default function AdminReviewsPage() {
  const { isAdmin, permissions, products, showToast } = useAdminState();
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [filter, setFilter] = useState<ReviewFilter>("ALL");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [editing, setEditing] = useState<ProductReview | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProductReview | null>(null);

  const [formReviewerName, setFormReviewerName] = useState("");
  const [formProductId, setFormProductId] = useState("");
  const [formRating, setFormRating] = useState(5);
  const [formComment, setFormComment] = useState("");
  const [formShowOnProduct, setFormShowOnProduct] = useState(true);
  const [formShowOnHome, setFormShowOnHome] = useState(false);
  const [formSortOrder, setFormSortOrder] = useState(0);
  const [savingModal, setSavingModal] = useState(false);

  const canManage = isAdmin || permissions.canManageMarketing;

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        reviews: ProductReview[];
        migrationRequired?: boolean;
      }>("/reviews");
      setReviews(Array.isArray(res.reviews) ? res.reviews : []);
      setMigrationRequired(Boolean(res.migrationRequired));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load reviews");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (canManage) {
      void loadReviews();
    } else {
      setLoading(false);
    }
  }, [canManage, loadReviews]);

  if (!canManage) {
    return (
      <div className="border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        <p className="flex items-center gap-2 font-semibold">
          <Lock className="h-4 w-4" /> Reviews Access Restricted
        </p>
      </div>
    );
  }

  const openEditModal = (rev: ProductReview) => {
    setEditing(rev);
    setCreateOpen(false);
    setFormReviewerName(rev.reviewerName);
    setFormProductId(rev.productId || "");
    setFormRating(rev.rating);
    setFormComment(rev.comment);
    setFormShowOnProduct(rev.showOnProduct);
    setFormShowOnHome(rev.showOnHome);
    setFormSortOrder(rev.sortOrder);
  };

  const openCreateModal = () => {
    setEditing(null);
    setCreateOpen(true);
    setFormReviewerName("");
    setFormProductId(products[0]?.id || "");
    setFormRating(5);
    setFormComment("");
    setFormShowOnProduct(true);
    setFormShowOnHome(true);
    setFormSortOrder(0);
  };

  const closeModal = () => {
    setEditing(null);
    setCreateOpen(false);
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formReviewerName.trim() || !formComment.trim()) {
      showToast("Name and review text are required.");
      return;
    }
    setSavingModal(true);
    try {
      const payload = {
        reviewerName: formReviewerName.trim(),
        productId: formProductId || null,
        rating: formRating,
        comment: formComment.trim(),
        showOnProduct: formShowOnProduct,
        showOnHome: formShowOnHome,
        sortOrder: Number(formSortOrder) || 0,
      };
      if (editing) {
        const updated = await apiFetch<ProductReview>(
          `/reviews/${editing.id}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );
        setReviews((prev) =>
          prev.map((r) => (r.id === updated.id ? updated : r))
        );
        showToast("Review updated");
      } else {
        const created = await apiFetch<ProductReview>("/reviews", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setReviews((prev) => [created, ...prev]);
        showToast("Review added");
      }
      closeModal();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save review");
    } finally {
      setSavingModal(false);
    }
  };

  const toggleField = async (
    rev: ProductReview,
    field: "showOnHome" | "showOnProduct"
  ) => {
    setBusyId(rev.id);
    try {
      const updated = await apiFetch<ProductReview>(`/reviews/${rev.id}`, {
        method: "PATCH",
        body: JSON.stringify({ [field]: !rev[field] }),
      });
      setReviews((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r))
      );
      showToast(
        field === "showOnHome"
          ? updated.showOnHome
            ? "Enabled on Main Page"
            : "Removed from Main Page"
          : updated.showOnProduct
          ? "Visible on Product Page"
          : "Hidden from Product Page"
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await apiFetch(`/reviews/${deleteTarget.id}`, { method: "DELETE" });
      setReviews((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      showToast("Review deleted");
      setDeleteTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusyId(null);
    }
  };

  const homeCount = reviews.filter((r) => r.showOnHome).length;
  const productCount = reviews.filter((r) => r.showOnProduct).length;

  const filtered = reviews.filter((r) => {
    if (filter === "HOME" && !r.showOnHome) return false;
    if (filter === "PRODUCT" && !r.showOnProduct) return false;
    if (filter === "HIDDEN" && (r.showOnHome || r.showOnProduct)) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.reviewerName.toLowerCase().includes(q) ||
      r.productName.toLowerCase().includes(q) ||
      r.comment.toLowerCase().includes(q) ||
      (r.orderNo ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-[#141414] sm:text-3xl">
            Customer Reviews &amp; Home Testimonials
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            Review verified customer feedback, edit wording, and choose which
            reviews display on the Main Page slider or product pages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadReviews()}
            className="inline-flex items-center gap-1.5 border border-[#E8E2D7] bg-white px-3.5 py-2 text-xs font-semibold text-[#141414] hover:border-[#B88933]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 bg-[#141414] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#654D3E]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Review
          </button>
        </div>
      </div>

      {migrationRequired && (
        <div className="border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          Database table <strong>ProductReview</strong> is not created yet. Run{" "}
          <code>025_product_reviews.sql</code> in Supabase SQL Editor, then click
          Refresh.
        </div>
      )}

      {/* Main Page Mode Indicator */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="border border-[#E8E2D7] bg-white p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
            Total Reviews
          </p>
          <p className="mt-1 font-serif text-2xl font-semibold text-[#141414]">
            {reviews.length}
          </p>
        </div>
        <div className="border border-[#E8E2D7] bg-white p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
            Shown on Main Page
          </p>
          <p className="mt-1 font-serif text-2xl font-semibold text-[#B88933]">
            {homeCount}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            {homeCount === 0
              ? "Section hidden until you enable 1+ review"
              : homeCount === 1
              ? "Displays as a single static review"
              : `Auto-sliding carousel (${homeCount} reviews)`}
          </p>
        </div>
        <div className="border border-[#E8E2D7] bg-white p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
            Visible on Product Pages
          </p>
          <p className="mt-1 font-serif text-2xl font-semibold text-emerald-700">
            {productCount}
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#E8E2D7] bg-white p-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "ALL", label: `All (${reviews.length})` },
              { id: "HOME", label: `Main Page (${homeCount})` },
              { id: "PRODUCT", label: `Product Pages (${productCount})` },
              {
                id: "HIDDEN",
                label: `Hidden (${
                  reviews.filter((r) => !r.showOnHome && !r.showOnProduct)
                    .length
                })`,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`border px-3 py-1.5 text-xs font-semibold uppercase tracking-wider ${
                filter === t.id
                  ? "border-[#141414] bg-[#141414] text-white"
                  : "border-[#E8E2D7] bg-[#FAF8F4] text-neutral-600"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reviewer, perfume, order..."
            className="w-full border border-[#E8E2D7] py-2 pl-9 pr-3 text-xs outline-none focus:border-[#141414]"
          />
        </div>
      </div>

      {/* Reviews List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-28 animate-pulse bg-white" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-[#E8E2D7] bg-white py-14 text-center text-xs text-neutral-500">
          No reviews match the current filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rev) => (
            <div
              key={rev.id}
              className="border border-[#E8E2D7] bg-white p-5 transition-colors hover:border-[#B88933]"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-lg font-semibold text-[#141414]">
                      {rev.reviewerName}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`h-3.5 w-3.5 ${
                            n <= rev.rating
                              ? "fill-[#B88933] text-[#B88933]"
                              : "text-neutral-300"
                          }`}
                        />
                      ))}
                    </div>
                    {rev.productName && (
                      <span className="border border-[#E8E2D7] bg-[#FAF8F4] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#654D3E]">
                        {rev.productName}
                      </span>
                    )}
                    {rev.orderNo && (
                      <span className="bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        Verified • {rev.orderNo}
                      </span>
                    )}
                    <span className="text-[11px] text-neutral-400">
                      {new Date(rev.createdAt).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm leading-relaxed text-neutral-700 whitespace-pre-line">
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                </div>

                {/* Controls */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === rev.id}
                    onClick={() => void toggleField(rev, "showOnHome")}
                    className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                      rev.showOnHome
                        ? "border-[#B88933] bg-[#B88933] text-white"
                        : "border-[#E8E2D7] bg-[#FAF8F4] text-neutral-600 hover:border-[#B88933]"
                    }`}
                  >
                    <Home className="h-3.5 w-3.5" />
                    {rev.showOnHome ? "On Main Page" : "Add to Main Page"}
                  </button>

                  <button
                    type="button"
                    disabled={busyId === rev.id}
                    onClick={() => void toggleField(rev, "showOnProduct")}
                    className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                      rev.showOnProduct
                        ? "border-emerald-700 bg-emerald-50 text-emerald-800"
                        : "border-[#E8E2D7] bg-white text-neutral-500 hover:border-neutral-400"
                    }`}
                  >
                    {rev.showOnProduct ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                    {rev.showOnProduct ? "On Product" : "Hidden on Product"}
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditModal(rev)}
                    className="inline-flex items-center gap-1 border border-[#E8E2D7] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#141414] hover:border-[#141414] cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(rev)}
                    className="inline-flex items-center gap-1 border border-red-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Review Modal */}
      {(editing || createOpen) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-lg border border-[#E8E2D7] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3">
              <h2 className="font-serif text-xl font-semibold text-[#141414]">
                {editing ? "Edit Customer Review" : "Add Review"}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="p-1 text-neutral-500 hover:text-black"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="mt-4 space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-neutral-600">
                    Reviewer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formReviewerName}
                    onChange={(e) => setFormReviewerName(e.target.value)}
                    className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 outline-none focus:border-[#141414]"
                  />
                </div>
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-neutral-600">
                    Product
                  </label>
                  <select
                    value={formProductId}
                    onChange={(e) => setFormProductId(e.target.value)}
                    className="mt-1 w-full border border-[#E8E2D7] bg-white px-3 py-2 outline-none focus:border-[#141414]"
                  >
                    <option value="">General Store Review</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-neutral-600">
                    Rating
                  </label>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setFormRating(n)}
                        className="p-0.5 cursor-pointer"
                      >
                        <Star
                          className={`h-5 w-5 ${
                            n <= formRating
                              ? "fill-[#B88933] text-[#B88933]"
                              : "text-neutral-300"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-neutral-600">
                    Home Slider Order
                  </label>
                  <input
                    type="number"
                    value={formSortOrder}
                    onChange={(e) =>
                      setFormSortOrder(Number(e.target.value) || 0)
                    }
                    className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 outline-none focus:border-[#141414]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold uppercase tracking-wider text-neutral-600">
                  Review Text *
                </label>
                <textarea
                  required
                  rows={4}
                  value={formComment}
                  onChange={(e) => setFormComment(e.target.value)}
                  className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 outline-none focus:border-[#141414]"
                />
              </div>

              <div className="flex flex-wrap gap-4 border-t border-[#E8E2D7] pt-3">
                <label className="inline-flex items-center gap-2 font-semibold text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formShowOnProduct}
                    onChange={(e) => setFormShowOnProduct(e.target.checked)}
                    className="h-4 w-4 accent-[#141414]"
                  />
                  Show on Product Page
                </label>

                <label className="inline-flex items-center gap-2 font-semibold text-[#B88933] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formShowOnHome}
                    onChange={(e) => setFormShowOnHome(e.target.checked)}
                    className="h-4 w-4 accent-[#B88933]"
                  />
                  Show on Main Page
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="border border-[#E8E2D7] px-4 py-2 font-semibold text-neutral-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingModal}
                  className="inline-flex items-center gap-1.5 bg-[#141414] px-5 py-2 font-semibold uppercase tracking-wider text-white hover:bg-[#654D3E] disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  {savingModal ? "Saving..." : "Save Review"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-sm border border-[#E8E2D7] bg-white p-6 shadow-2xl">
            <h3 className="font-serif text-lg font-semibold text-[#141414]">
              Delete Review?
            </h3>
            <p className="mt-2 text-xs text-neutral-600">
              Remove the review by <strong>{deleteTarget.reviewerName}</strong>?
              This cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="border border-[#E8E2D7] px-4 py-2 font-semibold text-neutral-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget.id}
                onClick={() => void confirmDelete()}
                className="bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busyId === deleteTarget.id ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

