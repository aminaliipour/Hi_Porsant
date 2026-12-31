import { NextResponse } from "next/server"
import dbConnect from "@/lib/db"
import { Project, ProjectSection, ProjectIncome, DesignDetails } from "@/lib/models"
import { DESIGN_FIELDS, getActiveDesignFields, computeNextDesignPaymentState } from "@/lib/design-payment"

export async function POST(request: Request) {
  try {
    const { sourceProjectId, targetArchiveId } = await request.json()

    if (!sourceProjectId || !targetArchiveId) {
      return NextResponse.json({ error: "sourceProjectId و targetArchiveId الزامی است" }, { status: 400 })
    }

    await dbConnect()

    // دریافت پروژه منبع
    const sourceProject = await Project.findById(sourceProjectId).lean() as any
    if (!sourceProject) {
      return NextResponse.json({ error: "پروژه منبع یافت نشد" }, { status: 404 })
    }

    // ایجاد پروژه جدید در آرشیو مقصد
    const newProject = new Project({
      name: sourceProject.name,
      archiveId: targetArchiveId,
      useCustomTaadol: sourceProject.useCustomTaadol,
      customTaadolPercentages: sourceProject.customTaadolPercentages,
      customSectionWeights: sourceProject.customSectionWeights,
    })
    await newProject.save()

    // کپی بخش‌های پروژه
    const sourceSections = await ProjectSection.find({ projectId: sourceProjectId }).lean() as any[]
    // فیلدهای فعال طراحی (برای پیگیری پرداخت مرحله‌ای)
    let activeDesignFields: string[] = DESIGN_FIELDS

    for (const section of sourceSections) {
      const newSection = new ProjectSection({
        projectId: newProject._id,
        sectionName: section.sectionName,
        isActive: section.sectionName === 'طراحی', // فقط طراحی در پروژه کپی‌شده فعال باشد
        archiveId: targetArchiveId,
      })
      await newSection.save()

      // کپی جزئیات بخش طراحی
      if (section.sectionName === "طراحی") {
        const sourceDetails = await DesignDetails.findOne({ sectionId: section._id }).lean() as any
        if (sourceDetails) {
          const detailsObj = sourceDetails.details instanceof Map
            ? Object.fromEntries(sourceDetails.details)
            : (sourceDetails.details || {})
          activeDesignFields = getActiveDesignFields(detailsObj)
          const newDetails = new DesignDetails({
            sectionId: newSection._id,
            details: sourceDetails.details,
          })
          await newDetails.save()
        }
      }
    }

    // اگر بخشی وجود نداشت، بخش‌های پیش‌فرض بساز
    if (sourceSections.length === 0) {
      const defaultSections = ["خرید", "همکاری", "فروش", "طراحی", "پیمانکاری", "مشاوره"]
      for (const sectionName of defaultSections) {
        await new ProjectSection({
          projectId: newProject._id,
          sectionName,
          isActive: true,
          archiveId: targetArchiveId,
        }).save()
      }
    }

    // دریافت درآمد منبع
    const sourceIncome = await ProjectIncome.findOne({ projectId: sourceProjectId }).lean() as any

    if (sourceIncome) {
      // وضعیت پرداخت مرحله‌ای طراحی در ماه بعد
      const next = computeNextDesignPaymentState(sourceIncome, activeDesignFields)

      // ایجاد درآمد جدید با همان تنظیمات اما با درصد پرداخت بروز شده
      const newIncome = new ProjectIncome({
        projectId: newProject._id,
        archiveId: targetArchiveId,
        // مقادیر سود صفر هستند تا کاربر در دوره جدید تنظیم کند
        purchaseProfit: 0,
        designProfit: 0,
        collaborationProfit: 0,
        contractingProfit: 0,
        salesProfit: 0,
        consultationProfit: 0,
        rawPurchaseProfit: 0,
        rawDesignProfit: 0,
        rawCollaborationProfit: 0,
        rawContractingProfit: 0,
        rawSalesProfit: 0,
        rawConsultationProfit: 0,
        // کپی تنظیمات
        calculationType: sourceIncome.calculationType || {},
        fixedValues: sourceIncome.fixedValues || {},
        itemCalculationType: sourceIncome.itemCalculationType || {},
        itemFixedValues: sourceIncome.itemFixedValues || {},
        designAllocations: sourceIncome.designAllocations || {},
        details: sourceIncome.details || {},
        // بروزرسانی درصد دریافتی طراحی
        designPaymentEnabled: true,
        designPaymentPercentage: next.designPaymentPercentage,
        designPaidPercentage: next.designPaidPercentage,
        designPaymentFields: next.designPaymentFields,
        designPrevPaidFields: next.designPrevPaidFields,
        designIsContinuation: true,
      })
      await newIncome.save()
    }

    return NextResponse.json({ project: newProject, success: true }, { status: 201 })
  } catch (error) {
    console.error("Error copying project:", error)
    return NextResponse.json({ error: "خطا در کپی پروژه" }, { status: 500 })
  }
}
