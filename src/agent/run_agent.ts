import { generateText, type ModelMessage, Output} from "ai";
import { groq } from "@ai-sdk/groq"
import { z } from "zod"
import { SYSTEM_PROMPT } from "./prompt"
import { config } from "dotenv";
import { tools } from "../tools/index"
import { executeTool } from "../tools/execaute-tool"
config();

const MODEL_NAME = "openai/gpt-oss-120b";
const MAX_FINAL_EVIDENCE_CHARS = 20_000;

type ToolEvidence = {
  toolName: string;
  toolInput: unknown;
  toolOutput: string;
};

const finalResponseSchema = z.object({
  status: z
    .enum([
      "completed",
      "insufficient_context",
      "max_steps_reached",
      "model_error",
    ])
    .describe(
      "The status of the agent's response: 'completed', 'insufficient_context', 'max_steps_reached', or 'model_error'.",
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

async function generateFinalReview(
  input: string,
  evidence: ToolEvidence[],
  reviewedFiles: string[],
): Promise<z.infer<typeof finalResponseSchema>> {
  const evidenceText = evidence
    .map(
      ({ toolName, toolInput, toolOutput }) =>
        `Tool: ${toolName}\nInput: ${JSON.stringify(toolInput)}\nOutput:\n${toolOutput}`,
    )
    .join("\n\n")
    .slice(0, MAX_FINAL_EVIDENCE_CHARS);

  const response = await generateText({
    model: groq(MODEL_NAME),
    system:
       `${SYSTEM_PROMPT}

You are now in the final review phase.
Tools are not available.
Do not call or request any tool.
Use only the evidence already present in the conversation.
Return the final structured review now.`,
    temperature: 0,
    messages: [
      {
        role: "user",
        content: `Original review request:\n${input}\n\nCollected repository evidence:\n${evidenceText || "No repository evidence was collected."}`,
      },
    ],
    experimental_output: Output.object({
      schema: finalResponseSchema,
    }),
  });

  return finalResponseSchema.parse({
    ...response.experimental_output,
    reviewedFiles,
  });
}

function generateToolStep(messages: ModelMessage[]) {
  return generateText({
    model: groq(MODEL_NAME),
    system: SYSTEM_PROMPT,
    temperature: 0,
    messages,
    tools,
  });
}

function isInvalidToolCallError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.message.includes("Failed to parse tool call arguments as JSON") ||
      error.message.includes("Parsing failed. The model generated output"))
  );
}

export async function runAgent(input: string, conversation_history: ModelMessage[] = []) {

const messages: ModelMessage[] = [
    ...conversation_history,
    {role: "user", content: input}
]
    let i = 0;
    const MAX_ITERATIONS = 10; // Set a maximum number of iterations to prevent infinite loops
    const toolsHistory = new Set<string>();
    const reviewedFiles = new Set<string>();
    const evidence: ToolEvidence[] = [];
    while (i < MAX_ITERATIONS) {
    let response: Awaited<ReturnType<typeof generateToolStep>>;
    try {
      response = await generateToolStep(messages);
    } catch (error) {
      if (!isInvalidToolCallError(error)) {
        throw error;
      }

      console.warn("Invalid tool call generated. Retrying the model step once.");

      try {
        response = await generateToolStep(messages);
      } catch (retryError) {
        if (!isInvalidToolCallError(retryError)) {
          throw retryError;
        }

        return finalResponseSchema.parse({
          status: "model_error",
          summary: "The model could not generate a valid tool call after one retry.",
          reviewedFiles: [...reviewedFiles],
          findings: [],
          limitations: [
            "The review stopped because the model returned malformed tool-call arguments.",
          ],
        });
      }
    }

    if (response.toolCalls.length === 0 ) {
        return generateFinalReview(input, evidence, [...reviewedFiles]);
    }



    

    if(response.toolCalls.length > 0) {
        for (const toolCall of response.toolCalls) {
            const toolId = toolCall.toolCallId
            const toolName = toolCall.toolName
            const toolInput = toolCall.input
            if (toolsHistory.has(toolName + JSON.stringify(toolInput))) {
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
              console.log(`[step ${i + 1}] ${toolName}`, toolInput);
              messages.push({role: "tool", content: [{type: "tool-result", toolCallId: toolId, toolName,  output: {type: "text", value: `Tool "${toolName}" with the same input has already been called. Skipping execution to avoid redundancy.`}}]})
              return generateFinalReview(input, evidence, [...reviewedFiles]);
            }else {
                toolsHistory.add(toolName + JSON.stringify(toolInput));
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
            console.log(`[step ${i + 1}] ${toolName}`, toolInput);
            const toolOutput = await executeTool(toolName, toolInput)
            evidence.push({ toolName, toolInput, toolOutput });
            if (
              toolName === "readFile" &&
              typeof toolInput === "object" &&
              toolInput !== null &&
              "filePath" in toolInput &&
              typeof toolInput.filePath === "string"
            ) {
              reviewedFiles.add(toolInput.filePath);
            }
            messages.push({role: "tool", content: [{type: "tool-result", toolCallId: toolId, toolName,  output: {type: "text", value: toolOutput}}]})
        }
      }
    }
    i++;
  }
    return finalResponseSchema.parse({
      status: "max_steps_reached",
      summary: "The agent reached its maximum number of iterations before completing the review.",
      reviewedFiles: [...reviewedFiles],
      findings: [],
      limitations: [
        "The review stopped because the maximum iteration limit was reached.",
      ],
    });
}
