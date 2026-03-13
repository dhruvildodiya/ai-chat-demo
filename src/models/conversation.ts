import mongoose from "mongoose"

const ConversationSchema = new mongoose.Schema({
  title: String
}, { timestamps: true })

export default mongoose.models.Conversation || mongoose.model("Conversation", ConversationSchema)