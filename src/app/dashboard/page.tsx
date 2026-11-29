"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, Loader2, Plus, Trash2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useToast } from "@/components/ToastProvider";
import { useAuth } from "@/lib/auth-context";
import { useData } from "@/lib/data-context";
import { addTransaction, removeTransaction, subscribeTransactions } from "@/lib/transactions";
import { formatMoney, todayIso } from "@/lib/format";
import type { NewTransaction, Transaction, TxType } from "@/lib/types";

export default function Dashboard() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { notify } = useToast();
  const { accounts, categoriesForType, labelOf } = useData();
  const [rows, setRows] = useState<Transaction[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [type, setType] = useState<TxType>("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [accountId, setAccountId] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState("");

  useEffect(() => { if (!loading && !user) router.replace("/"); }, [loading, user, router]);
  useEffect(() => { if (!user) return; return subscribeTransactions(user.uid, (items) => { setRows(items); setDataLoading(false); }); }, [user]);

  const month = todayIso().slice(0, 7);
  const totals = useMemo(() => rows.filter((row) => row.date.startsWith(month)).reduce((sum, row) => ({ income: sum.income + (row.type === "income" ? row.amount : 0), expense: sum.expense + (row.type === "expense" ? row.amount : 0) }), { income: 0, expense: 0 }), [rows, month]);
  const categoryOptions = useMemo(() => categoriesForType(type), [categoriesForType, type]);

  useEffect(() => {
    if (categoryOptions.length > 0 && !categoryOptions.some((item) => item.key === category)) {
      setCategory(categoryOptions[0].key);
    }
  }, [category, categoryOptions]);

  const chooseType = (next: TxType) => {
    setType(next);
    const options = categoriesForType(next);
    setCategory(options[0]?.key ?? "");
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user || Number(amount) <= 0 || !category) return;
    setSaving(true);
    try {
      const tx: NewTransaction = {
        type,
        amount: Number(amount),
        category,
        description: description.trim() || labelOf(category),
        date,
        note: note.trim() || undefined,
        accountId: accountId || undefined,
      };
      await addTransaction(user.uid, tx);
      setAmount("");
      setDescription("");
      setNote("");
      notify("บันทึกรายการเรียบร้อย", "success");
    } catch {
      notify("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง", "error");
    } finally {
      setSaving(false);
    }
  };

  const deleteRow = async (id: string) => {
    if (!user || !window.confirm("ลบรายการนี้ใช่ไหม?")) return;
    try {
      await removeTransaction(user.uid, id);
      notify("ลบรายการเรียบร้อย", "success");
    } catch {
      notify("ลบรายการไม่สำเร็จ ลองใหม่อีกครั้ง", "error");
    }
  };

  if (loading || !user) return <main className="grid min-h-screen place-items-center"><Loader2 className="h-8 w-8 animate-spin text-blush-600" /></main>;
  const balance = totals.income - totals.expense;
  return (
    <>
      <Navbar />
      <main className="pb-safe mx-auto max-w-6xl px-5 py-10">
        <p className="text-sm font-semibold text-blush-600 dark:text-blush-300">ภาพรวมเดือนนี้</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-blush-700 dark:text-blush-100">
          เงินของคุณกำลังไปทางไหน?
        </h1>

        <section className="mt-7 grid gap-4 sm:grid-cols-3">
          <Stat label="คงเหลือ" value={formatMoney(balance)} tone="bg-blush-700 text-white" />
          <Stat label="รายรับ" value={`+ ${formatMoney(totals.income)}`} tone="bg-white dark:bg-plum-900/60 text-emerald-700 dark:text-emerald-300" />
          <Stat label="รายจ่าย" value={`− ${formatMoney(totals.expense)}`} tone="bg-white dark:bg-plum-900/60 text-rose-600 dark:text-rose-300" />
        </section>

        <section className="mt-7 grid gap-6 lg:grid-cols-[330px_1fr]">
          <aside className="rounded-2xl border border-blush-100 bg-white p-6 shadow-soft dark:border-plum-800 dark:bg-plum-900/60">
            <h2 className="text-lg font-bold text-blush-700 dark:text-blush-100">เพิ่มรายการ</h2>
            <form className="mt-5 space-y-4" onSubmit={submit}>
              <div className="grid grid-cols-2 rounded-xl bg-blush-50 p-1 text-sm font-medium dark:bg-plum-800">
                <button type="button" onClick={() => chooseType("expense")} className={`rounded-lg px-3 py-2 ${type === "expense" ? "bg-white text-blush-700 shadow-sm dark:bg-plum-700 dark:text-blush-100" : "text-blush-500"}`}>รายจ่าย</button>
                <button type="button" onClick={() => chooseType("income")} className={`rounded-lg px-3 py-2 ${type === "income" ? "bg-white text-blush-700 shadow-sm dark:bg-plum-700 dark:text-blush-100" : "text-blush-500"}`}>รายรับ</button>
              </div>
              <Field label="จำนวนเงิน"><input required inputMode="decimal" type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" /></Field>
              <Field label="หมวดหมู่">
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  {categoryOptions.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                </select>
              </Field>
              {accounts.length > 0 && (
                <Field label="บัญชี">
                  <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                    <option value="">ไม่ระบุบัญชี</option>
                    {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
                  </select>
                </Field>
              )}
              <Field label="รายละเอียด"><input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="เช่น ข้าวกลางวัน" /></Field>
              <Field label="วันที่"><input required type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
              <Field label="โน้ต (ไม่บังคับ)"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="เพิ่มเติม" /></Field>
              <button disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-xl bg-blush-700 px-4 py-3 font-semibold text-white hover:bg-blush-600 disabled:opacity-60">
                <Plus className="h-4 w-4" />
                {saving ? "กำลังบันทึก..." : "บันทึกรายการ"}
              </button>
            </form>
          </aside>

          <section className="min-h-[480px] rounded-2xl border border-blush-100 bg-white p-6 shadow-soft dark:border-plum-800 dark:bg-plum-900/60">
            <h2 className="text-lg font-bold text-blush-700 dark:text-blush-100">รายการล่าสุด</h2>
            <p className="mt-1 text-sm text-blush-500 dark:text-blush-300">แสดง 30 รายการล่าสุด</p>
            <div className="mt-4 divide-y divide-blush-100 border-t border-blush-100 dark:divide-plum-800 dark:border-plum-800">
              {dataLoading ? (
                <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-blush-600" /></div>
              ) : rows.length === 0 ? (
                <div className="py-24 text-center text-blush-500 dark:text-blush-300">ยังไม่มีรายการ<br /><span className="text-sm">เริ่มบันทึกรายการแรกของคุณได้เลย</span></div>
              ) : rows.slice(0, 30).map((row) => <TransactionRow key={row.id} row={row} labelOf={labelOf} onDelete={deleteRow} />)}
            </div>
          </section>
        </section>
      </main>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block text-sm font-medium text-slate-700"><span className="mb-1.5 block">{label}</span>{children}</label>; }
function Stat({ label, value, tone }: { label: string; value: string; tone: string }) { return <article className={`rounded-2xl border border-blush-100 p-5 shadow-sm ${tone}`}><span className="text-sm opacity-70">{label}</span><strong className="mt-1 block text-2xl tracking-tight">{value}</strong></article>; }
function TransactionRow({ row, labelOf, onDelete }: { row: Transaction; labelOf: (key: string) => string; onDelete: (id: string) => void }) { const income = row.type === "income"; return <article className="flex items-center gap-3 py-4"><span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${income ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600"}`}>{income ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownLeft className="h-5 w-5" />}</span><div className="min-w-0 flex-1"><p className="truncate font-semibold text-blush-700 dark:text-blush-100">{row.description}</p><p className="truncate text-xs text-blush-500 dark:text-blush-300">{labelOf(row.category)} · {row.date}{row.note ? ` · ${row.note}` : ""}</p></div><strong className={`text-sm ${income ? "text-emerald-700 dark:text-emerald-300" : "text-rose-600 dark:text-rose-300"}`}>{income ? "+" : "−"} {formatMoney(row.amount)}</strong><button onClick={() => onDelete(row.id)} aria-label="ลบรายการ" className="rounded-lg p-2 text-blush-300 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button></article>; }
