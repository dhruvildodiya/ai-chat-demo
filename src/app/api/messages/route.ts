import { connectDB } from "@/lib/mongodb"
import Message from "@/models/Message"

export async function GET(req: Request) {

  await connectDB()

  const messages = await Message
    .find()


  return Response.json(messages)
}