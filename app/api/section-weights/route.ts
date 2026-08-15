import { NextResponse } from "next/server"
import dbConnect from "@/lib/db"
import { SectionWeights } from "@/lib/models"

export async function GET(request: Request) {
  try {
    await dbConnect()
    const { searchParams } = new URL(request.url)
    const archiveId = searchParams.get("archiveId")
    if (!archiveId) {
      return NextResponse.json({ error: "archiveId الزامی است" }, { status: 400 })
    }
    const weights = await SectionWeights.find({ archiveId })
    if (weights.length > 0) {
      return NextResponse.json(weights)
    }

    // فال‌بک به رکوردهای قدیمی گلوبال (قبل از archive-specific)
    const globalWeights = await SectionWeights.find({ archiveId: { $exists: false } })
    return NextResponse.json(globalWeights)
  } catch (error) {
    return NextResponse.json({ error: "خطا در دریافت وزن‌های بخش‌ها" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    await dbConnect()
    const archiveId = body.archiveId
    if (!archiveId) {
      return NextResponse.json({ error: "archiveId الزامی است" }, { status: 400 })
    }

    if (body.weights && Array.isArray(body.weights)) {
      // حذف وزن‌های قبلی فقط برای همین آرشیو
      await SectionWeights.deleteMany({ archiveId })

      const weights = await SectionWeights.insertMany(
        body.weights.map((w: { sectionName: string; fieldName: string; weight: number }) => ({ ...w, archiveId }))
      )
      return NextResponse.json(weights, { status: 201 })
    } else {
      return NextResponse.json({ error: "داده‌های نامعتبر" }, { status: 400 })
    }
  } catch (error) {
    return NextResponse.json({ error: "خطا در ذخیره وزن‌های بخش‌ها" }, { status: 500 })
  }
}
