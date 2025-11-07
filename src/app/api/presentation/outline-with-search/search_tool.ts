import { env } from "@/env";
import { tavily } from "@tavily/core";
import { type Tool } from "ai";
import z from "zod";

// Only initialize Tavily if API key is available
const tavilyService = env.TAVILY_API_KEY
  ? tavily({ apiKey: env.TAVILY_API_KEY })
  : null;

export const search_tool: Tool = {
  description:
    "A search engine optimized for comprehensive, accurate, and trusted results. Useful for when you need to answer questions about current events like news, weather, stock price etc. Input should be a search query.",
  parameters: z.object({
    query: z.string(),
  }),
  execute: async ({ query }: { query: string }) => {
    try {
      if (!tavilyService) {
        return JSON.stringify({
          error:
            "TAVILY_API_KEY is not configured. Web search is disabled. Please set TAVILY_API_KEY in your .env file to enable web search.",
        });
      }
      const response = await tavilyService.search(query, { max_results: 5 });
      return JSON.stringify(response);
    } catch (error) {
      console.error("Search error:", error);
      return "Search failed";
    }
  },
};
