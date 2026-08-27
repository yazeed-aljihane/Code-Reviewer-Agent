import { generateText, type ModelMessage, Output} from "ai";
import { groq } from "@ai-sdk/groq"
import { z } from "zod"
import { SYSTEM_PROMPT } from "./prompt"
import { config } from "dotenv";
import { tools } from "../tools/index"
import { executeTool } from "../tools/execaute-tool"
config();

const MODEL_NAME = "openai/gpt-oss-20b"
const finalResponseSchema = z.object({
  status: z
    .enum(["completed", "insufficient_context", "max_steps_reached"])
    .describe(
      "The status of the agent's response, either 'completed' or 'insufficient_context', 'max_steps_reached'.",
    ),
  summary: z
    .string()
    .describe("A summary of the the review or the error message."),
  reviewedFiles: z
    .array(z.string())
    .describe("A list of files that were reviewed."),
  findings: z
    .array(
      z.object({
        severity: z
          .enum(["low", "medium", "high", "critical"])
          .describe(
            "The severity of the finding, e.g., 'low', 'medium', 'high'.",
          ),
        title: z.string().describe("A brief title for the finding."),
        filePath: z
          .string()
          .describe(
            "The relative path to the file where the finding was identified.",
          ),
        whyItMatters: z
          .string()
          .describe("An explanation of why this finding is important."),
        recommendation: z
          .string()
          .describe("A recommendation for addressing the finding."),
      }),
    )
    .describe(
      "A list of findings identified during the review if there are not any findings put [].",
    ),
  limitations: z
    .array(z.string())
    .describe(
      "A list of limitations or constraints that affected the review process.",
    ),
});

export async function runAgent(input: string, conversation_history: ModelMessage[] = []) {

const messages: ModelMessage[] = [
    ...conversation_history,
    {role: "user", content: input}
]
    let i = 0;
    const MAX_ITERATIONS = 10; // Set a maximum number of iterations to prevent infinite loops
    while (i < MAX_ITERATIONS) {
    const response = await generateText({
        model: groq(MODEL_NAME),
        system: SYSTEM_PROMPT,
        messages: messages,
        tools
    })

    if (response.toolCalls.length === 0 ) {
        const finalResponse = await generateText({
          model: groq(MODEL_NAME),
          system: SYSTEM_PROMPT,
          messages,
          experimental_output: Output.object({
            schema: finalResponseSchema,
          }),
        });
        return finalResponse.experimental_output;
    }



    

    if(response.toolCalls.length > 0) {
        for (const toolCall of response.toolCalls) {
            const toolId = toolCall.toolCallId
            const toolName = toolCall.toolName
            const toolInput = toolCall.input
            messages.push({
              role: "assistant",
              content: [
                {
                  type: "tool-call",
                  toolCallId: toolId,
                  toolName,
                  input: toolInput,
                },
              ],
            });
            const toolOutput = await executeTool(toolName, toolInput)
            messages.push({role: "tool", content: [{type: "tool-result", toolCallId: toolId, toolName,  output: {type: "text", value: toolOutput}}]})

        }
    }
    i++;
}
    return finalResponseSchema.parse({
      status: "max_steps_reached",
      summary: "The agent reached its maximum number of iterations before completing the review.",
      reviewedFiles: [],
      findings: [],
      limitations: [
        "The review stopped because the maximum iteration limit was reached.",
      ],
    });
}
