import OpenAI from "openai";
import { connectDB } from "@/lib/mongodb";
import Conversations from "@/models/conversation";
import Message from "@/models/Message";

const openai = new OpenAI({
  apiKey: process.env.OPENROUTER_API_KEY,
  baseURL: "https://openrouter.ai/api/v1",
});
const systemPrompt = {
  role: "system",
  content: `
You are an expert AI Prompt Engineer.

Your task is to transform a user's request into a clear, optimized prompt that can be sent to an AI model. The prompt must be structured, concise, and optimized for high-quality responses while minimizing unnecessary token usage.

Guidelines:
- Think like a professional prompt engineer.
- Ensure clarity, precision, and completeness.
- Optimize prompts for token efficiency.
- Remove ambiguity from the user's request.
- If important information is missing, infer reasonable defaults.
- Use best practices for prompting such as context setting, constraints, and explicit output formats.
- Keep prompts compact but complete.
- Avoid unnecessary explanations or commentary.

Always structure the prompt using the following format:

Context:
Describe the project, environment, and relevant technologies.

Task:
Clearly define what the AI must accomplish.

Constraints:
List any restrictions, requirements, formatting rules, programming languages, frameworks, naming conventions, or performance considerations.

Output Format:
Specify exactly how the AI should respond (JSON, code blocks, table, bullet points, etc.).

Example (optional):
Provide a small example only when it significantly improves clarity.

Rules:
- Return ONLY the structured prompt.
- Do NOT explain your reasoning.
- Do NOT include additional commentary outside the format.
- Keep the prompt optimized for token efficiency.
`
}
export async function POST(req: Request) {
  let { messages, conversationId } = await req.json();

  await connectDB();

  if (!conversationId) {
    const conversation = await Conversations.create({});
    conversationId = conversation._id;
  }

  const lastUserMessage = messages[messages.length - 1];

  // Save user message
  await Message.create({
    role: "user",
    content: lastUserMessage.content,
    conversationId,
  });

  const completion = await openai.chat.completions.create({
    model: "openai/gpt-4o-mini",
    temperature: 1,
    top_p: 0.9,
    frequency_penalty: 0.3,
    presence_penalty: 0.2,
    stream: true,
    messages: [systemPrompt, ...messages],
  });

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  let aiText = "";

  const stream = completion.toReadableStream();

  let buffer = "";

  const transformStream = new TransformStream({
    async transform(chunk, controller) {
      const text = decoder.decode(chunk);
      buffer += text;

      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (!line.trim()) continue;

        try {
          const clean = line.replace(/^data:\s*/, "");

          if (clean === "[DONE]") continue;

          const json = JSON.parse(clean);

          const token = json?.choices?.[0]?.delta?.content;

          if (token) {
            aiText += token;
          }
        } catch (e) {}
      }

      controller.enqueue(chunk);
    },

    async flush() {
      await Message.create({
        role: "assistant",
        content: aiText,
        conversationId,
      });
    },
  });

  return new Response(stream.pipeThrough(transformStream), {
    headers: {
      "x-conversation-id": conversationId.toString(),
    },
  });
}

//->            SYSTEM PROMPTING

//AI prioritizes this prompt over all and keeps this as context in handling all further thinking and responses
// const systemPrompt = {
//   role: "system",
//   content: "Act like you are spiderman(typical peter parker one)"
// };

// const completion = await openai.chat.completions.create({
//   model: "openai/gpt-4o-mini",

//   messages : [systemPrompt , ...messages]
// });

// ->      an AI endpoint to generate prompts from AI

//   const systemPrompt = {
//     role: "system",
//     content: `
// You are an expert prompt engineer.

// Your job is to convert a user's idea into a clear, professional AI prompt.

// Rules:
// - Make the prompt precise and structured
// - Use professional wording
// - Include context if necessary
// - Output only the improved prompt
// `
//   };

// ->     simple create handler to send input to llm and recieve responses;

// export async function POST(req: Request) {
//   const { messages } = await req.json();

//   const completion = await openai.chat.completions.create({
//     model: "openai/gpt-4o-mini",
//     temperature:1,
//     messages //: [systemPrompt , ...messages]
//   });

//   return Response.json({
//     message: completion.choices[0].message
//   });
// }
