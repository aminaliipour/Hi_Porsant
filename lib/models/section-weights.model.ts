import mongoose, { Schema, type Document } from "mongoose"

export interface ISectionWeights extends Document {
  archiveId: string
  sectionName: string
  fieldName: string
  weight: number
  createdAt: Date
  updatedAt: Date
}

const SectionWeightsSchema: Schema = new Schema(
  {
    archiveId: { type: String, required: true },
    sectionName: { type: String, required: true },
    fieldName: { type: String, required: true },
    weight: { type: Number, default: 0 },
  },
  { timestamps: true },
)

// ایندکس ترکیبی با archiveId برای جلوگیری از تکرار در هر آرشیو
SectionWeightsSchema.index({ archiveId: 1, sectionName: 1, fieldName: 1 }, { unique: true })

export const SectionWeights =
  mongoose.models.SectionWeights || mongoose.model<ISectionWeights>("SectionWeights", SectionWeightsSchema)
