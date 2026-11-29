"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, WalletCards } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { SummaryCards } from "@/components/SummaryCards";
import { FilterBar, type Filters } from "@/components/FilterBar";
import { TransactionForm } from "@/components/TransactionForm";
import { TransactionList } from "@/components/TransactionList";
import { Modal } from "@/components/Modal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { MonthlyReportTemplate } from "@/components/MonthlyReportTemplate";
import { useToast } from "@/components/ToastProvider";
import { useAuth } from "@/lib/auth-context";
import { useData } from "@/lib/data-context";
import {
  subscribeTransactions,
  addTransaction,
  updateTransaction,
  removeTransaction,
} from "@/lib/transactions";
import { exportTransactionsCsv } from "@/lib/exporters";
import { exportNodeAsPdf } from "@/lib/pdfExport";
import { monthLabel } from "@/lib/week";
import type { NewTransaction, Transaction } from "@/lib/types";

export default function Dashboard() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { notify } = useToast();
  const { labelOf, accountName } = useData();
  const [rows, setRows] = useState<Transaction[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Transaction | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month0, setMonth0] = useState(now.getMonth());
  const [filters, setFilters] = useState<Filters>({
    search: "",
    type: "all",
    category: "",
    accountId: "",
  });

  useEffect(() => {
    if (!loading && !user) router.replace("/");
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    setDataLoading(true);
    return subscribeTransactions(user.uid, (items) => {
      setRows(items);
      setDataLoading(false);
    });
  }, [user]);

  const monthKey = `${year}-${String(month0 + 1).padStart(2, "0")}`;
  const monthRows = useMemo(
    () => rows.filter((row) => row.date.slice(0, 7) === monthKey),
    [rows, monthKey]
  );
  const filtered = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    return monthRows.filter((row) => {
      if (filters.type !== "all" && row.type !== filters.type) return false;
      if (filters.category && row.category !== filters.category) return false;
      if (filters.accountId && row.accountId !== filters.accountId) return false;
      if (query) {
        const haystack = `${row.description} ${row.note ?? ""}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [monthRows, filters]);
  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const row of monthRows) {
      if (row.type === "income") income += row.amount;
      else expense += row.amount;
    }
    return { income, expense, balance: income - expense };
  }, [monthRows]);

  const reportCategories = useMemo(() => {
    const amounts: Record<string, number> = {};
    for (const row of monthRows) {
      if (row.type !== "expense") continue;
      amounts[row.category] = (amounts[row.category] ?? 0) + row.amount;
    }
    return Object.entries(amounts)
      .map(([key, amount]) => ({ label: labelOf(key), amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 8);
  }, [monthRows, labelOf]);

  const exportPdf = async () => {
    if (!reportRef.current) return;
    setExportingPdf(true);
    try {
      await exportNodeAsPdf(
        reportRef.current,
        `rubjai-${monthKey}.pdf`
      );
      notify("ส่งออกรายงาน PDF เรียบร้อย", "success");
    } catch {
      notify("ส่งออกรายงาน PDF ไม่สำเร็จ", "error");
    } finally {
      setExportingPdf(false);
    }
  };

  const changeMonth = (delta: number) => {
    let nextMonth = month0 + delta;
    let nextYear = year;
    if (nextMonth < 0) {
      nextMonth = 11;
      nextYear -= 1;
    } else if (nextMonth > 11) {
      nextMonth = 0;
      nextYear += 1;
    }
    setMonth0(nextMonth);
    setYear(nextYear);
  };

  const add = async (tx: NewTransaction) => {
    if (!user) return;
    try {
      await addTransaction(user.uid, tx);
      setAddOpen(false);
      notify("บันทึกรายการเรียบร้อย", "success");
    } catch {
      notify("บันทึกรายการไม่สำเร็จ", "error");
    }
  };

  const edit = async (tx: NewTransaction) => {
    if (!user || !editing) return;
    try {
      await updateTransaction(user.uid, editing.id, tx);
      setEditing(null);
      notify("แก้ไขรายการเรียบร้อย", "success");
    } catch {
      notify("แก้ไขรายการไม่สำเร็จ", "error");
    }
  };

  const remove = async () => {
    if (!user || !pendingDelete) return;
    try {
      await removeTransaction(user.uid, pendingDelete.id);
      notify("ลบรายการเรียบร้อย", "success");
    } catch {
      notify("ลบรายการไม่สำเร็จ", "error");
    }
  };

  if (loading || !user) {
    return (
      <main className="grid min-h-screen place-items-center">
        <Loader2 className="h-8 w-8 animate-spin text-blush-500" />
      </main>
    );
  }

  return (
    <>
      <Navbar />
      <main className="pb-safe mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-blush-500 dark:text-blush-300">
              ภาพรวมการเงิน
            </p>
            <h1 className="mt-1 text-2xl font-bold text-blush-700 dark:text-blush-100 sm:text-3xl">
              รายรับและรายจ่าย
            </h1>
          </div>
          <button
            onClick={() => setAddOpen(true)}
            className="hidden items-center gap-2 rounded-xl bg-blush-600 px-4 py-2.5 text-sm font-semibold text-white shadow-soft hover:bg-blush-700 sm:flex"
          >
            <Plus className="h-4 w-4" />
            เพิ่มรายการ
          </button>
        </div>

        <SummaryCards {...totals} />

        <div className="mt-5">
          <FilterBar
            year={year}
            month0={month0}
            onMonth={changeMonth}
            filters={filters}
            onFilters={setFilters}
            onExport={() => {
              exportTransactionsCsv(filtered, labelOf, accountName);
              notify("ส่งออกไฟล์ CSV เรียบร้อย", "success");
            }}
            onExportPdf={exportPdf}
            exportingPdf={exportingPdf}
          />
        </div>

        <section className="mt-5" aria-label="รายการธุรกรรม">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <WalletCards className="h-5 w-5 text-blush-500" />
              <h2 className="font-semibold text-blush-700 dark:text-blush-100">
                รายการในเดือนนี้
              </h2>
            </div>
            <span className="text-sm text-blush-500 dark:text-blush-300">
              {filtered.length} รายการ
            </span>
          </div>

          {dataLoading ? (
            <div className="grid min-h-64 place-items-center rounded-2xl border border-blush-100 bg-white/70 dark:border-plum-800 dark:bg-plum-900/60">
              <Loader2 className="h-7 w-7 animate-spin text-blush-500" />
            </div>
          ) : (
            <TransactionList
              rows={filtered}
              onEdit={setEditing}
              onDelete={(id) =>
                setPendingDelete(rows.find((row) => row.id === id) ?? null)
              }
            />
          )}
        </section>

        <button
          onClick={() => setAddOpen(true)}
          aria-label="เพิ่มรายการ"
          className="fixed bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] right-5 z-30 grid h-14 w-14 place-items-center rounded-full bg-blush-600 text-white shadow-soft hover:bg-blush-700 sm:hidden"
        >
          <Plus className="h-6 w-6" />
        </button>
      </main>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="เพิ่มรายการ">
        <TransactionForm onSubmit={add} embedded />
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="แก้ไขรายการ">
        {editing && (
          <TransactionForm
            initial={editing}
            onSubmit={edit}
            embedded
            submitLabel="บันทึกการแก้ไข"
          />
        )}
      </Modal>

      <ConfirmDialog
        open={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        onConfirm={remove}
        title="ลบรายการ"
        message={`ต้องการลบ "${pendingDelete?.description ?? "รายการนี้"}" ใช่หรือไม่`}
        confirmLabel="ลบรายการ"
      />

      <MonthlyReportTemplate
        ref={reportRef}
        monthLabel={monthLabel(year, month0)}
        income={totals.income}
        expense={totals.expense}
        balance={totals.balance}
        categories={reportCategories}
        accounts={[]}
        generatedAt={new Date().toLocaleString("th-TH")}
      />
    </>
  );
}
