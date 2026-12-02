// Selected identifiers from https://github.com/ai-robots-txt/ai.robots.txt/tree/v2.2 (MIT).
export const AI_CRAWLERS = [
  "Applebot-Extended", "ApifyBot", "ApifyWebsiteContentCrawler", "Bytespider",
  "CCBot", "ChatGPT-User", "Claude-Agent", "Claude-User", "ClaudeBot",
  "cohere-training-data-crawler", "FirecrawlAgent", "Google-Extended", "GPTBot",
  "Meta-ExternalAgent", "Perplexity-User", "PerplexityBot",
];

export const AI_CRAWLER_AGENT = new RegExp(`\\b(?:${AI_CRAWLERS.join("|")})\\b`, "i");
