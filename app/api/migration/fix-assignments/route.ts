import { NextResponse } from "next/server"
import dbConnect from "@/lib/db"
import { DesignDetails, ContractingDetails, ConsultationDetails, PurchaseDetails, CollaborationDetails, SaleDetails } from "@/lib/models"

export async function POST(request: Request) {
  try {
    await dbConnect()

    let totalFixed = 0

    // Fix DesignDetails
    const designDetails = await DesignDetails.find({})
    for (const detail of designDetails) {
      if (detail.details && Object.keys(detail.details).length > 0) {
        detail.markModified('details')
        await detail.save()
        totalFixed++
      }
      if (detail.assignedMembers && Object.keys(detail.assignedMembers).length > 0) {
        detail.markModified('assignedMembers')
        await detail.save()
      }
    }

    // Fix ContractingDetails
    const contractingDetails = await ContractingDetails.find({})
    for (const detail of contractingDetails) {
      if (detail.details && Object.keys(detail.details).length > 0) {
        detail.markModified('details')
        await detail.save()
        totalFixed++
      }
      if (detail.assignedMembers && Object.keys(detail.assignedMembers).length > 0) {
        detail.markModified('assignedMembers')
        await detail.save()
      }
    }

    // Fix ConsultationDetails
    const consultationDetails = await ConsultationDetails.find({})
    for (const detail of consultationDetails) {
      if (detail.details && Object.keys(detail.details).length > 0) {
        detail.markModified('details')
        await detail.save()
        totalFixed++
      }
      if (detail.assignedMembers && Object.keys(detail.assignedMembers).length > 0) {
        detail.markModified('assignedMembers')
        await detail.save()
      }
    }

    // Fix PurchaseDetails
    const purchaseDetails = await PurchaseDetails.find({})
    for (const detail of purchaseDetails) {
      if (detail.details && Object.keys(detail.details).length > 0) {
        detail.markModified('details')
        await detail.save()
        totalFixed++
      }
      if (detail.assignedMembers && Object.keys(detail.assignedMembers).length > 0) {
        detail.markModified('assignedMembers')
        await detail.save()
      }
    }

    // Fix CollaborationDetails
    const collaborationDetails = await CollaborationDetails.find({})
    for (const detail of collaborationDetails) {
      if (detail.details && Object.keys(detail.details).length > 0) {
        detail.markModified('details')
        await detail.save()
        totalFixed++
      }
      if (detail.assignedMembers && Object.keys(detail.assignedMembers).length > 0) {
        detail.markModified('assignedMembers')
        await detail.save()
      }
    }

    // Fix SaleDetails
    const saleDetails = await SaleDetails.find({})
    for (const detail of saleDetails) {
      if (detail.details && Object.keys(detail.details).length > 0) {
        detail.markModified('details')
        await detail.save()
        totalFixed++
      }
      if (detail.assignedMembers && Object.keys(detail.assignedMembers).length > 0) {
        detail.markModified('assignedMembers')
        await detail.save()
      }
    }

    return NextResponse.json({
      success: true,
      message: "تمام داده‌های قدیمی برای ثبت در دیتابیس آماده شدند",
      totalFixed,
    })
  } catch (error) {
    console.error("Migration error:", error)
    return NextResponse.json(
      { error: "خطا در اجرای migration", details: String(error) },
      { status: 500 }
    )
  }
}
