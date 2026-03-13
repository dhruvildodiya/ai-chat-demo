import mongoose from "mongoose"

const MessageSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ["user", "assistant"],
    required: true
  },
  content: {
    type: String,
    required: true
  },
  conversationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Conversation"
  }
}, { timestamps: true })

export default mongoose.models.Message || mongoose.model("Message", MessageSchema)