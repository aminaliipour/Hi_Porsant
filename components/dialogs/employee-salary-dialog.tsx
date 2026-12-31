"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { NumberInput } from "@/components/number-input"
import { CommissionInvoicePdf } from "@/components/CommissionInvoicePdf"
import { Switch } from "@/components/ui/switch"
import { AdditionsDialog } from "./additions-dialog"
import { DeductionsDialog } from "./deductions-dialog"

interface TeamMember {
  _id: string
  fullName: string
  position: string
}

interface UserAssignment {
  projectId?: string
  projectName: string
  sectionName: string
  itemName?: string
  fieldName: string
  commission: number
  income: number
  weight: number
  systemPercent: number
  isActive: boolean // وضعیت فعال/غیرفعال
}

interface EmployeeSalaryDialogProps {
  employee: TeamMember
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EmployeeSalaryDialog({ employee, open, onOpenChange }: EmployeeSalaryDialogProps) {
  const [assignments, setAssignments] = useState<UserAssignment[]>([])
  // ردیف‌های اطلاعاتی طراحی (معوق به ماه بعد / پرداخت‌شده در ماه‌های قبل) برای فیش
  const [designInfoAssignments, setDesignInfoAssignments] = useState<UserAssignment[]>([])
  const [baseSalaryAmount, setBaseSalaryAmount] = useState(133911989) // مقدار قابل تغییر حقوق پایه
  const [insuranceDeduction, setInsuranceDeduction] = useState(true) // کسر بیمه به صورت پیش‌فرض فعال
  const [salary, setSalary] = useState({
    baseSalary: 0,
    additions: [] as Array<{ title: string, amount: number }>, // تفصیلی شد
    deductions: [] as Array<{ title: string, amount: number }>, // تفصیلی شد
    taxDeduction: 0, // کسر 7% مالیات اضافه شد
    description: "", // فیلد توضیحات اضافه شد
    isPorsanti: false, // حالت پورسانتی
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [commissionStates, setCommissionStates] = useState<Record<string, boolean>>({}) // state برای toggle ها
  const { toast } = useToast()

  useEffect(() => {
    if (open && employee?._id) {
      fetchData()
    }
  }, [open, employee?._id])

  const fetchData = async () => {
    try {
      setLoading(true)
      setError(null)

      // دریافت archiveId فعال
      let archiveId = ""
      const stored = localStorage.getItem("activeArchive")
      if (stored) {
        try { archiveId = JSON.parse(stored)._id } catch { }
      }

      // دریافت پورسانت‌ها فقط برای آرشیو فعال
      let commissionsUrl = `/api/user-commissions/${employee._id}?includeDesignPending=1`
      if (archiveId) commissionsUrl += `&archiveId=${archiveId}`
      const commissionsResponse = await fetch(commissionsUrl)
      if (!commissionsResponse.ok) {
        throw new Error("خطا در دریافت پورسانت‌ها")
      }
      const allCommissionsData = await commissionsResponse.json()
      // ردیف‌های طراحی که این ماه پرداخت نمی‌شوند فقط برای نمایش در فیش هستند
      const isDesignInfoRow = (a: any) => a?.designPaymentStatus === 'pending' || a?.designPaymentStatus === 'paidBefore'
      const commissionsData = Array.isArray(allCommissionsData)
        ? allCommissionsData.filter((a: any) => !isDesignInfoRow(a))
        : allCommissionsData
      setDesignInfoAssignments(Array.isArray(allCommissionsData) ? allCommissionsData.filter(isDesignInfoRow) : [])
      if (Array.isArray(commissionsData)) {
        setAssignments(commissionsData)

        // تنظیم state های toggle ها
        const states: Record<string, boolean> = {}
        commissionsData.forEach((assignment: UserAssignment, index: number) => {
          const key = `${assignment.projectName}_${assignment.sectionName}_${assignment.itemName || ""}_${assignment.fieldName}_${index}`
          states[key] = assignment.isActive ?? true // اگر isActive تعریف نشده، پیش‌فرض true
        })
        setCommissionStates(states)
      } else {
        setAssignments([])
        setCommissionStates({})
      }

      // دریافت اطلاعات حقوق فقط برای آرشیو فعال
      let salaryUrl = `/api/employee-salaries?employeeId=${employee._id}`
      if (archiveId) salaryUrl += `&archiveId=${archiveId}`
      const salaryResponse = await fetch(salaryUrl)
      if (!salaryResponse.ok) {
        throw new Error("خطا در دریافت اطلاعات حقوق")
      }
      const salaryData = await salaryResponse.json()
      console.log("Fetched salary data:", salaryData)
      if (Array.isArray(salaryData) && salaryData.length > 0) {
        const latestSalary = salaryData[0]
        console.log("Latest salary:", latestSalary)

        // بارگذاری مبلغ حقوق پایه و وضعیت کسر بیمه از دیتابیس
        const loadedSalary1Base = latestSalary.salary1Base || 133911989
        const loadedInsuranceDeduction = latestSalary.insuranceDeduction ?? true
        setBaseSalaryAmount(loadedSalary1Base)
        setInsuranceDeduction(loadedInsuranceDeduction)

        setSalary({
          baseSalary: latestSalary.baseSalary || 0,
          additions: Array.isArray(latestSalary.additions) ? latestSalary.additions : [],
          deductions: Array.isArray(latestSalary.deductions) ? latestSalary.deductions : [],
          taxDeduction: latestSalary.taxDeduction || Math.round((latestSalary.baseSalary || 0) * 0.07), // محاسبه 7%
          description: latestSalary.description || "", // فیلد توضیحات اضافه شد
          isPorsanti: latestSalary.isPorsanti || false,
        })
      } else {
        setBaseSalaryAmount(133911989)
        setInsuranceDeduction(true)
        setSalary({
          baseSalary: 0,
          additions: [],
          deductions: [],
          taxDeduction: 0, // کسر 7% مالیات اضافه شد
          description: "", // فیلد توضیحات اضافه شد
          isPorsanti: false,
        })
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "خطا در دریافت اطلاعات")
      toast({
        title: "خطا",
        description: "خطا در دریافت اطلاعات",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const getTotalCommission = () => {
    return assignments.reduce((sum, assignment) => {
      // فقط پورسانت‌های فعال را محاسبه کن
      return assignment.isActive !== false ? sum + assignment.commission : sum
    }, 0)
  }

  // محاسبات بلادرنگ و بدون تاخیر استیت
  const totalCommission = getTotalCommission()
  const salary1Insurance = insuranceDeduction ? Math.round(baseSalaryAmount * 0.07) : 0
  const salary1 = salary.isPorsanti ? (baseSalaryAmount - salary1Insurance) : 0
  const salary2 = (salary.isPorsanti && totalCommission > baseSalaryAmount) ? (totalCommission - baseSalaryAmount) : 0

  const calculatePorsantiSalaries = (
    totalIncome: number = totalCommission,
    baseAmount: number = baseSalaryAmount,
    hasInsurance: boolean = insuranceDeduction
  ) => {
    const salary1Base = baseAmount
    const ins = hasInsurance ? Math.round(salary1Base * 0.07) : 0
    const s1 = salary1Base - ins
    let s2 = 0
    if (totalIncome > salary1Base) {
      s2 = totalIncome - salary1Base
    }
    return { salary1: s1, salary2: s2, salary1Base, salary1Insurance: ins }
  }

  const handleSalaryChange = (field: string, value: number | string | boolean) => {
    console.log(`Salary field ${field} changed to:`, value)
    setSalary(prev => {
      const newSalary = {
        ...prev,
        [field]: value,
      }

      // اگر حقوق پایه تغییر کرد، 7% آن را محاسبه کن
      if (field === 'baseSalary' && typeof value === 'number') {
        newSalary.taxDeduction = Math.round(value * 0.07)
      }

      return newSalary
    })
  }

  const handleCommissionToggle = (key: string, index: number) => {
    const currentIsActive = assignments[index]?.isActive !== false
    const newState = !currentIsActive
    setCommissionStates(prev => ({
      ...prev,
      [key]: newState
    }))

    // به‌روزرسانی assignment
    setAssignments(prev => prev.map((assignment, i) =>
      i === index ? { ...assignment, isActive: newState } : assignment
    ))
  }

  const handleProjectCommissionsToggle = (
    items: Array<{ originalIndex: number; stateKey: string }>,
    newState: boolean
  ) => {
    const indicesSet = new Set(items.map(item => item.originalIndex))
    setCommissionStates(prev => {
      const updated = { ...prev }
      items.forEach(item => {
        updated[item.stateKey] = newState
      })
      return updated
    })
    setAssignments(prev =>
      prev.map((assignment, i) =>
        indicesSet.has(i) ? { ...assignment, isActive: newState } : assignment
      )
    )
  }

  // دسته‌بندی پورسانت‌ها بر اساس پروژه
  const groupedAssignments = assignments.reduce((acc, assignment, index) => {
    const projectName = assignment.projectName || "پروژه نامشخص"
    if (!acc[projectName]) {
      acc[projectName] = {
        projectName,
        items: [],
      }
    }
    const stateKey = `${assignment.projectName}_${assignment.sectionName}_${assignment.itemName || ""}_${assignment.fieldName}_${index}`
    acc[projectName].items.push({
      assignment,
      originalIndex: index,
      stateKey,
    })
    return acc
  }, {} as Record<string, {
    projectName: string
    items: Array<{ assignment: UserAssignment; originalIndex: number; stateKey: string }>
  }>)

  const getTotalPayment = () => {
    const totalAdditions = salary.additions.reduce((sum, item) => sum + item.amount, 0)
    const totalDeductions = salary.deductions.reduce((sum, item) => sum + item.amount, 0)

    if (salary.isPorsanti) {
      // در حالت پورسانتی: حقوق اول + حقوق دوم + اضافات - کسورات
      return salary1 + salary2 + totalAdditions - totalDeductions
    } else {
      // حالت عادی
      return salary.baseSalary + totalAdditions + totalCommission - totalDeductions - salary.taxDeduction
    }
  }

  const saveSalary = async () => {
    console.log("Save salary called with:", salary)
    // دریافت archiveId فعال
    let archiveId = ""
    const stored = localStorage.getItem("activeArchive")
    if (stored) {
      try { archiveId = JSON.parse(stored)._id } catch { }
    }
    if (!archiveId) {
      toast({
        title: "خطا",
        description: "آرشیو فعال انتخاب نشده است!",
        variant: "destructive",
      })
      return
    }
    try {
      // ذخیره حقوق پایه
      console.log("Sending salary data:", {
        employeeId: employee._id,
        baseSalary: salary.baseSalary,
        additions: salary.additions,
        deductions: salary.deductions,
        description: salary.description,
        archiveId,
      })

      const response = await fetch("/api/employee-salaries", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          employeeId: employee._id,
          baseSalary: salary.baseSalary,
          additions: salary.additions,
          deductions: salary.deductions,
          taxDeduction: salary.isPorsanti ? salary1Insurance : salary.taxDeduction, // کسر 7% اضافه شد
          description: salary.description, // فیلد توضیحات اضافه شد
          isPorsanti: salary.isPorsanti, // حالت پورسانتی
          salary1: salary1, // حقوق اول
          salary2: salary2, // حقوق دوم
          salary1Base: baseSalaryAmount, // مبلغ حقوق پایه - هر شخص مبلغ خودش
          insuranceDeduction: insuranceDeduction, // وضعیت کسر بیمه
          archiveId,
        }),
      })

      if (!response.ok) {
        throw new Error("خطا در ذخیره اطلاعات حقوق")
      }

      const savedData = await response.json()
      console.log("Saved salary data:", savedData)

      // ذخیره حالت toggle های پورسانت‌ها
      const commissionStatesResponse = await fetch("/api/user-commissions/update-status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          employeeId: employee._id,
          archiveId,
          commissionStates: assignments.map((assignment, index) => ({
            projectName: assignment.projectName,
            sectionName: assignment.sectionName,
            itemName: assignment.itemName || "",
            fieldName: assignment.fieldName,
            isActive: assignment.isActive !== false
          }))
        }),
      })

      if (!commissionStatesResponse.ok) {
        console.warn("خطا در ذخیره حالت پورسانت‌ها")
      }

      toast({
        title: "موفق",
        description: "اطلاعات حقوق با موفقیت ذخیره شد",
      })
      await fetchData() // اطلاعات جدید را واکشی کن
      onOpenChange(false) // دیالوگ را ببند
    } catch (error) {
      console.error("Error saving salary:", error)
      toast({
        title: "خطا",
        description: "خطا در ذخیره اطلاعات حقوق",
        variant: "destructive",
      })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>حقوق و مزایای {employee?.fullName}</DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center p-4">
            <span>در حال بارگذاری...</span>
          </div>
        ) : error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : (
          <ScrollArea className="max-h-[600px]">
            <div className="space-y-6 p-2">
              <Card>
                <CardHeader>
                  <CardTitle>حقوق پایه و مزایا</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* سوئیچ پورسانتی */}
                  <div className="flex items-center justify-between p-4 border rounded-lg bg-blue-50">
                    <div>
                      <label className="font-medium text-lg">حالت پورسانتی</label>
                      <p className="text-sm text-gray-600">
                        فعال‌سازی محاسبه حقوق بر اساس سیستم پورسانتی
                      </p>
                    </div>
                    <Switch
                      checked={salary.isPorsanti}
                      onCheckedChange={(checked) => {
                        setSalary(prev => ({
                          ...prev,
                          isPorsanti: checked,
                        }))
                      }}
                    />
                  </div>

                  {/* فیلد ورودی حقوق پایه - فقط در حالت پورسانتی */}
                  {salary.isPorsanti && (
                    <div className="space-y-2 p-4 border rounded-lg bg-purple-50">
                      <label className="font-medium">مبلغ حقوق پایه:</label>
                      <NumberInput
                        value={baseSalaryAmount.toString()}
                        onChange={(value) => {
                          const numValue = typeof value === 'string' ? parseInt(value) || 0 : Number(value) || 0
                          setBaseSalaryAmount(numValue)
                        }}
                        placeholder="مبلغ حقوق پایه"
                      />
                    </div>
                  )}

                  {/* سوئیچ کسر بیمه - فقط در حالت پورسانتی */}
                  {salary.isPorsanti && (
                    <div className="flex items-center justify-between p-4 border rounded-lg bg-orange-50">
                      <div>
                        <label className="font-medium text-lg">کسر بیمه (7%)</label>
                        <p className="text-sm text-gray-600">
                          کسر 7% بیمه از حقوق پایه
                        </p>
                      </div>
                      <Switch
                        checked={insuranceDeduction}
                        onCheckedChange={(checked) => {
                          setInsuranceDeduction(checked)
                        }}
                      />
                    </div>
                  )}

                  {salary.isPorsanti ? (
                    // نمایش حقوق اول و دوم برای حالت پورسانتی
                    <div className="space-y-4">
                      <div className="p-4 border rounded-lg bg-green-50">
                        <label className="font-medium text-lg block mb-2">حقوق اول</label>
                        <div className="space-y-2">
                          <div className="flex justify-between">
                            <span className="text-sm">مبلغ پایه:</span>
                            <span className="font-medium">
                              {new Intl.NumberFormat('fa-IR').format(baseSalaryAmount)} ریال
                            </span>
                          </div>
                          {insuranceDeduction && (
                            <div className="flex justify-between text-red-600">
                              <span className="text-sm">کسر بیمه (7%):</span>
                              <span className="font-medium">
                                {new Intl.NumberFormat('fa-IR').format(salary1Insurance)} ریال
                              </span>
                            </div>
                          )}
                          <div className="flex justify-between pt-2 border-t border-green-300">
                            <span className="font-bold">حقوق اول خالص:</span>
                            <span className="font-bold text-green-700">
                              {new Intl.NumberFormat('fa-IR').format(salary1)} ریال
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="p-4 border rounded-lg bg-yellow-50">
                        <label className="font-medium text-lg block mb-2">حقوق دوم</label>
                        {totalCommission < baseSalaryAmount ? (
                          <div className="text-center py-2 text-orange-600">
                            <p className="font-medium">مجموع درآمد کمتر از حقوق پایه است</p>
                            <p className="text-sm mt-1">
                              کمبود: {new Intl.NumberFormat('fa-IR').format(baseSalaryAmount - totalCommission)} ریال
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="flex justify-between">
                              <span className="text-sm">مجموع درآمد:</span>
                              <span className="font-medium">
                                {new Intl.NumberFormat('fa-IR').format(totalCommission)} ریال
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-sm">منهای حقوق پایه:</span>
                              <span className="font-medium">
                                {new Intl.NumberFormat('fa-IR').format(baseSalaryAmount)} ریال
                              </span>
                            </div>
                            <div className="flex justify-between pt-2 border-t border-yellow-300">
                              <span className="font-bold">حقوق دوم:</span>
                              <span className="font-bold text-yellow-700">
                                {new Intl.NumberFormat('fa-IR').format(salary2)} ریال
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    // نمایش معمولی حقوق پایه
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label>حقوق پایه:</label>
                        <NumberInput
                          value={salary.baseSalary.toString()}
                          onChange={(value) => handleSalaryChange("baseSalary", value)}
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="font-medium">اضافات (پاداش و مزایا):</label>
                      <div className="flex items-center justify-between p-3 border rounded-md bg-green-50">
                        <div className="text-sm">
                          <span className="font-medium">تعداد آیتم‌ها: </span>
                          <span>{salary.additions.length}</span>
                          <br />
                          <span className="font-medium text-green-700">مجموع: </span>
                          <span className="text-green-700">
                            {new Intl.NumberFormat('fa-IR').format(salary.additions.reduce((sum, item) => sum + item.amount, 0))} ریال
                          </span>
                        </div>
                        <AdditionsDialog
                          additions={salary.additions}
                          onAdditionsChange={(newAdditions) => {
                            console.log("Additions updated:", newAdditions)
                            setSalary({ ...salary, additions: newAdditions })
                          }}
                        >
                          <Button variant="outline" size="sm">
                            مدیریت اضافات
                          </Button>
                        </AdditionsDialog>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="font-medium">کسورات (بیمه، مالیات و سایر):</label>
                      <div className="flex items-center justify-between p-3 border rounded-md bg-red-50">
                        <div className="text-sm">
                          <span className="font-medium">تعداد آیتم‌ها: </span>
                          <span>{salary.deductions.length}</span>
                          <br />
                          <span className="font-medium text-red-700">مجموع: </span>
                          <span className="text-red-700">
                            {new Intl.NumberFormat('fa-IR').format(salary.deductions.reduce((sum, item) => sum + item.amount, 0))} ریال
                          </span>
                        </div>
                        <DeductionsDialog
                          deductions={salary.deductions}
                          onDeductionsChange={(newDeductions) => {
                            console.log("Deductions updated:", newDeductions)
                            setSalary({ ...salary, deductions: newDeductions })
                          }}
                        >
                          <Button variant="outline" size="sm">
                            مدیریت کسورات
                          </Button>
                        </DeductionsDialog>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label>کسر 7% (بیمه):</label>
                      <div className="p-2 bg-red-50 rounded-md text-red-600 font-medium">
                        {new Intl.NumberFormat('fa-IR').format(salary.isPorsanti ? salary1Insurance : salary.taxDeduction)} ریال
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label>مجموع پورسانت:</label>
                      <div className="p-2 bg-gray-50 rounded-md text-green-600 font-medium">
                        {new Intl.NumberFormat('fa-IR').format(totalCommission)} ریال
                      </div>
                    </div>
                  </div>

                  {/* قسمت توضیحات */}
                  <div className="space-y-2 mt-4">
                    <label>توضیحات:</label>
                    <Textarea
                      value={salary.description}
                      onChange={(e) => {
                        console.log("Description changed to:", e.target.value)
                        handleSalaryChange("description", e.target.value)
                      }}
                      placeholder="توضیحات مربوط به حقوق و مزایا..."
                      className="min-h-[100px]"
                    />
                    <div className="text-xs text-gray-500">
                      طول فعلی: {salary.description?.length || 0} کاراکتر
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t">
                    <div className="flex justify-between items-center">
                      <span className="font-bold">جمع کل دریافتی:</span>
                      <span className="font-bold text-lg text-green-600">
                        {new Intl.NumberFormat('fa-IR').format(getTotalPayment())} ریال
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {assignments.length > 0 && (
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                    <CardTitle>جزئیات پورسانت‌ها</CardTitle>
                    <span className="text-xs text-muted-foreground bg-muted px-2.5 py-1 rounded-full">
                      {Object.keys(groupedAssignments).length.toLocaleString('fa-IR')} پروژه • {assignments.length.toLocaleString('fa-IR')} مورد
                    </span>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-5">
                      {Object.values(groupedAssignments).map((projectGroup) => {
                        const projectTotal = projectGroup.items.reduce(
                          (sum, { assignment }) =>
                            assignment.isActive !== false ? sum + assignment.commission : sum,
                          0
                        )
                        const allActive = projectGroup.items.every(
                          ({ assignment }) => assignment.isActive !== false
                        )

                        return (
                          <div
                            key={projectGroup.projectName}
                            className="border rounded-xl overflow-hidden bg-card shadow-sm"
                          >
                            {/* هدر پروژه */}
                            <div className="bg-muted/60 px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-2">
                                <span className="h-2.5 w-2.5 rounded-full bg-primary shrink-0" />
                                <h4 className="font-bold text-base text-foreground">
                                  {projectGroup.projectName}
                                </h4>
                                <span className="text-xs text-muted-foreground bg-background border px-2 py-0.5 rounded-md">
                                  {projectGroup.items.length.toLocaleString('fa-IR')} پورسانت
                                </span>
                              </div>

                              <div className="flex items-center gap-4">
                                <div className="text-left">
                                  <span className="text-xs text-muted-foreground ml-1.5">
                                    جمع پروژه:
                                  </span>
                                  <span
                                    className={`font-bold text-sm ${
                                      projectTotal > 0 ? "text-green-600" : "text-gray-400"
                                    }`}
                                  >
                                    {new Intl.NumberFormat("fa-IR").format(projectTotal)} ریال
                                  </span>
                                </div>
                                {projectGroup.items.length > 1 && (
                                  <div className="flex items-center gap-1.5 pr-3 border-r">
                                    <Switch
                                      checked={allActive}
                                      onCheckedChange={(checked) =>
                                        handleProjectCommissionsToggle(projectGroup.items, checked)
                                      }
                                      label="همه"
                                      size="small"
                                    />
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* لیست پورسانت‌های این پروژه */}
                            <div className="divide-y">
                              {projectGroup.items.map(({ assignment, originalIndex, stateKey }) => {
                                const isActive = assignment.isActive !== false
                                const taskTitle =
                                  assignment.itemName && assignment.fieldName
                                    ? `${assignment.itemName} - ${assignment.fieldName}`
                                    : assignment.fieldName || assignment.itemName || ""

                                return (
                                  <div
                                    key={stateKey}
                                    className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                                      isActive ? "bg-background" : "bg-muted/20 opacity-70"
                                    }`}
                                  >
                                    <div className="space-y-1.5 flex-1">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="inline-flex items-center rounded-md bg-primary/20 px-2 py-0.5 text-xs font-semibold text-foreground">
                                          {assignment.sectionName}
                                        </span>
                                        {taskTitle && (
                                          <span className="font-medium text-sm text-foreground">
                                            {taskTitle}
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                        <span>
                                          درآمد: {new Intl.NumberFormat("fa-IR").format(assignment.income)} ریال
                                        </span>
                                        <span>پورسانت: {assignment.weight}%</span>
                                      </div>
                                    </div>

                                    <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0">
                                      <div className="text-left">
                                        <p
                                          className={`font-semibold text-sm ${
                                            isActive ? "text-green-600" : "text-gray-400"
                                          }`}
                                        >
                                          {isActive
                                            ? new Intl.NumberFormat("fa-IR").format(assignment.commission)
                                            : "0"}{" "}
                                          ریال
                                        </p>
                                        {!isActive && assignment.commission > 0 && (
                                          <p className="text-xs text-gray-400 line-through">
                                            {new Intl.NumberFormat("fa-IR").format(assignment.commission)} ریال
                                          </p>
                                        )}
                                      </div>

                                      <Switch
                                        checked={isActive}
                                        onCheckedChange={() =>
                                          handleCommissionToggle(stateKey, originalIndex)
                                        }
                                        label={isActive ? "فعال" : "غیرفعال"}
                                        size="small"
                                      />
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </ScrollArea>
        )}

        <DialogFooter>
          <Button onClick={saveSalary}>ذخیره</Button>
          <CommissionInvoicePdf
            fullName={employee.fullName}
            position={employee.position}
            assignments={assignments.filter(assignment => assignment.isActive !== false)} // فقط پورسانت‌های فعال
            designInfoAssignments={designInfoAssignments}
            totalCommission={totalCommission}
            baseSalary={salary.isPorsanti ? baseSalaryAmount : salary.baseSalary}
            additions={salary.additions}
            deductions={salary.deductions}
            taxDeduction={salary.isPorsanti ? salary1Insurance : salary.taxDeduction}
            isPorsanti={salary.isPorsanti}
            salary1={salary1}
            salary2={salary2}
            description={salary.description} // فیلد توضیحات اضافه شد
            employeeId={employee._id} // اضافه شد برای آپلود
            onComplete={() => {
              toast({
                title: "موفق",
                description: "عملیات با موفقیت انجام شد",
              })
            }}
          />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
