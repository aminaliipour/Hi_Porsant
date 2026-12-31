// منطق مشترک «درصد دریافتی» طراحی (پرداخت مرحله‌ای فیلد به فیلد)
//
// مدل داده روی ProjectIncome:
// - designPaymentPercentage: درصد مرحله جاری (مثلاً ۶۰ یا ۴۰)
// - designPaidPercentage: مجموع درصد مراحلی که کامل پرداخت شده‌اند
// - designPaymentFields: فیلدهایی که «این ماه» از مرحله جاری پرداخت می‌شوند
//   (undefined/null = همه فیلدهای فعال، برای سازگاری با داده‌های قدیمی)
// - designPrevPaidFields: فیلدهایی از مرحله جاری که در ماه‌های قبل پرداخت شده‌اند
// - designIsContinuation: پروژه کپی‌شده از ماه قبل (درآمد دفتر دوباره حساب نمی‌شود)

export const DESIGN_FIELDS = [
  "برداشت میدانی",
  "ترسیم وضع موجود",
  "طراحی اولیه",
  "نقشه نهایی 2d",
  "نقشه آماده 3d(نما-مقطع-پلان-روف-محوطه)",
  "3D Modeling",
  "3D Rendering & Animation",
  "نقشه اجرایی فاز ۱",
  "نقشه اجرایی فاز ۲",
  "آلبوم عکس و نقشه",
]

export type DesignFieldPaymentStatus = "current" | "pending" | "paidBefore"

export interface DesignPaymentState {
  designPaymentEnabled?: boolean
  designPaymentPercentage?: number
  designPaidPercentage?: number
  designPaymentFields?: string[] | null
  designPrevPaidFields?: string[]
  designIsContinuation?: boolean
}

/** فیلدهای فعال طراحی بر اساس details بخش طراحی (isActive !== false) */
export const getActiveDesignFields = (details: Record<string, any> | undefined | null): string[] =>
  DESIGN_FIELDS.filter(f => details?.[f]?.isActive !== false)

export const isDesignPaymentActive = (s: DesignPaymentState) =>
  !!s.designPaymentEnabled && (s.designPaymentPercentage || 0) > 0

/** وضعیت پرداخت یک فیلد طراحی در مرحله جاری */
export const getDesignFieldStatus = (s: DesignPaymentState, field: string): DesignFieldPaymentStatus => {
  if ((s.designPrevPaidFields || []).includes(field)) return "paidBefore"
  if (s.designPaymentFields == null) return "current"
  return s.designPaymentFields.includes(field) ? "current" : "pending"
}

/** وضعیت پروژه در آرشیو بعدی هنگام کپی */
export const computeNextDesignPaymentState = (s: DesignPaymentState, activeFields: string[]) => {
  const pct = s.designPaymentPercentage || 0
  const paidPct = s.designPaidPercentage || 0

  // مرحله‌ای تعریف نشده: رفتار قبلی (فقط درصد پرداخت‌شده منتقل می‌شود)
  if (!s.designPaymentEnabled || pct <= 0) {
    return {
      designPaymentPercentage: 0,
      designPaidPercentage: Math.min(100, paidPct + pct),
      designPaymentFields: [...activeFields],
      designPrevPaidFields: [] as string[],
      stageCompleted: false,
    }
  }

  const current = s.designPaymentFields == null ? activeFields : s.designPaymentFields
  const paidNow = activeFields.filter(f => (s.designPrevPaidFields || []).includes(f) || current.includes(f))
  const stageCompleted = activeFields.length > 0 && paidNow.length === activeFields.length

  if (stageCompleted) {
    // مرحله کامل شد → ورود به باقیمانده کل پروژه، همه فیلدها دوباره تیک‌دار
    const newPaid = Math.min(100, paidPct + pct)
    const remaining = Math.max(0, 100 - newPaid)
    return {
      designPaymentPercentage: remaining,
      designPaidPercentage: newPaid,
      designPaymentFields: remaining > 0 ? [...activeFields] : [],
      designPrevPaidFields: [] as string[],
      stageCompleted: true,
    }
  }

  // مرحله هنوز ادامه دارد → فیلدهای پرداخت‌شده قفل، بقیه بدون تیک
  return {
    designPaymentPercentage: pct,
    designPaidPercentage: paidPct,
    designPaymentFields: [] as string[],
    designPrevPaidFields: paidNow,
    stageCompleted: false,
  }
}
