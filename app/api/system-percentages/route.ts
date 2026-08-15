import { NextResponse } from "next/server"
import dbConnect from "@/lib/db"
import { SystemPercentages } from "@/lib/models"

export async function GET(request: Request) {
  try {
    await dbConnect()
    const { searchParams } = new URL(request.url)
    const archiveId = searchParams.get("archiveId")
    if (!archiveId) {
      return NextResponse.json({ error: "archiveId الزامی است" }, { status: 400 })
    }
    const percentages = await SystemPercentages.find({ archiveId }).sort({ createdAt: -1 }).limit(1)
    if (percentages.length > 0) {
      return NextResponse.json(percentages[0])
    }

    // فال‌بک به رکورد قدیمی گلوبال (قبل از archive-specific)
    const globalRecord = await SystemPercentages.find({ archiveId: { $exists: false } }).sort({ createdAt: -1 }).limit(1)
    if (globalRecord.length > 0) {
      return NextResponse.json(globalRecord[0])
    }

    return NextResponse.json({
      خرید: 0,
      همکاری: 0,
      فروش: 0,
      طراحی: 0,
      پیمانکاری: 0,
      مشاوره: 0
    })
  } catch (error) {
    console.error("Error in system-percentages GET:", error)
    return NextResponse.json({ error: "خطا در دریافت درصدهای سیستم" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    await dbConnect()
    const body = await request.json()
    const archiveId = body.archiveId
    if (!archiveId) {
      return NextResponse.json({ error: "archiveId الزامی است" }, { status: 400 })
    }

    // حذف رکوردهای قبلی فقط برای همین آرشیو
    await SystemPercentages.deleteMany({ archiveId })

    const percentages = new SystemPercentages({
      archiveId,
      خرید: Number(body.خرید) || 0,
      همکاری: Number(body.همکاری) || 0,
      فروش: Number(body.فروش) || 0,
      طراحی: Number(body.طراحی) || 0,
      پیمانکاری: Number(body.پیمانکاری) || 0,
      مشاوره: Number(body.مشاوره) || 0,
    })

    await percentages.save()
    return NextResponse.json(percentages)
  } catch (error) {
    console.error("Error in system-percentages POST:", error)
    return NextResponse.json({ error: "خطا در ذخیره درصدهای سیستم" }, { status: 500 })
  }
}
