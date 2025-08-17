import Groq from "groq-sdk";
import { tavily } from "@tavily/core";
import dotenv from "dotenv";
import readline from "readline";
import { readableStreamAsyncIterable } from "groq-sdk/lib/streaming.mjs";
dotenv.config();
const groq = new Groq({ apiKey: process.env.GROK_API_KEY });
const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY });

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const systemPrompt = {
  role: "system",
  content: `You are GyaniBot, a Smart AI assistant. Make sure to give answers in paragraphs and in a way that is easy to understand for the user. Provide answer in the Indian Context.



You have Access to the Following Tools:
1. webSearch({ query: string }): This tool allows you to search the latest and real-time data from the Internet. You can use this tool to find information that is not available in your training data or to get the latest updates on a topic.
`,
};



async function main() {
  let messages = [systemPrompt];

  while (true) {
    const userInput = await ask("Ask your question :- ");
   
    messages.push({ role: "user", content: userInput });
 
    while(true) {
      const completion = await groq.chat.completions.create({
        messages: messages,
        tools: [
          {
            type: "function",
            function: {
              name: "webSearch",
              description: "Search the latest and Real time data from the Internet.",
              parameters: {
                type: "object",
                properties: {
                  query: {
                    type: "string",
                    description: "The search query to Perform Search from the Internet.",
                  },
                },
                required: ["query"],
              },
            },
          },
        ],
        tool_choice: "auto",
        model: "llama3-70b-8192",
      });

      messages.push(completion.choices[0].message);

      if(completion.choices[0].message.content) {
        console.log("\nAI Answer:\n" + completion.choices[0].message.content);
      } else {
        console.log("/n Tool calls made by the AI.");
      }

      const toolCalls = completion.choices[0].message.tool_calls;

      if (!toolCalls || toolCalls.length === 0) {
        console.log("No tool calls made by the AI.");
        break;
      }

      for (const call of toolCalls) {
        if (call.function.name === "webSearch") {
          const args = JSON.parse(call.function.arguments);
          const toolResult = await webSearch({ query: args.query });
          messages.push({
            role: "tool",
            tool_call_id: call.id, // REQUIRED for Groq API!
            name: "webSearch",
            content: toolResult,
          });

          // Call Groq again with updated messages to get the final answer
          const followUp = await groq.chat.completions.create({
            messages: messages,
            model: "llama3-70b-8192",
          });

          // Log the final AI answer after tool result
          const finalContent = followUp.choices[0].message.content;
          if (finalContent) {
            console.log("\nAI Final Answer:\n" + finalContent);
          } else {
            console.log("\nAI Final Answer: (No content returned)");
          }
        } else {
          console.log("Unknown tool call:", call);
        }
      }
    }
    
  }
}

function ask(query) {
  return new Promise((resolve) => rl.question(query, resolve));
}

async function webSearch({ query }) {
  const response = await tvly.search(query, {
    searchDepth: "advanced", // Must be a string 
    searchType: "web",
    searchLanguage: "en",
  });

  // Join all results into a single string
  const finalResult = response.results
    .map((result) => Array.isArray(result.content) ? result.content.join("\n") : result.content)
    .join("\n\n");

  return finalResult;
}



main();