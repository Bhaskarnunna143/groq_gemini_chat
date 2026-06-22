import "dotenv/config";
import readline from "readline/promises";
import { stdin as input, stdout as output } from "process";
import colors from "./utils/colors.js";
import { GroqService } from "./services/groq.js";
import { GeminiService } from "./services/gemini.js";
import { generateWithFallback } from "./utils/fallback.js";

// Initialize services
let groqService;
let geminiService;

try {
  groqService = new GroqService();
} catch (err) {
  console.warn(colors.yellow(`[Warning] Groq Service initialization failed: ${err.message}`));
}

try {
  geminiService = new GeminiService();
} catch (err) {
  console.warn(colors.yellow(`[Warning] Gemini Service initialization failed: ${err.message}`));
}

// Active model state
let activeModel = "Groq"; // Default
const history = [];

// Create readline interface
const rl = readline.createInterface({ input, output });

// Graceful exit on Ctrl+C
rl.on("SIGINT", () => {
  console.log(colors.magenta("\n\nExiting chat. Goodbye!"));
  rl.close();
  process.exit(0);
});

/**
 * Print help guidelines.
 */
function printHelp() {
  console.log(colors.bold(colors.cyan("\n--- Available Commands ---")));
  console.log(`${colors.bold("/groq")}    - Switch active model to Groq (${process.env.GROQ_MODEL || "llama-3.3-70b-versatile"})`);
  console.log(`${colors.bold("/gemini")}  - Switch active model to Gemini (${process.env.GEMINI_MODEL || "gemini-1.5-flash"})`);
  console.log(`${colors.bold("/clear")}   - Clear terminal screen and history`);
  console.log(`${colors.bold("/help")}    - Show this help menu`);
  console.log(`${colors.bold("/exit")}    - Exit application`);
  console.log(colors.cyan("---------------------------\n"));
}

/**
 * Clear the screen and reset history.
 */
function clearScreen() {
  console.clear();
  history.length = 0;
  console.log(colors.bold(colors.brightGreen("=== Terminal AI Chatbot ===")));
  console.log(colors.gray("Chat history cleared. Active model: ") + colors.bold(colors.brightCyan(activeModel)));
  console.log(colors.gray("Type /help to see all available commands."));
  console.log(colors.gray("===========================\n"));
}

/**
 * Main application runner.
 */
async function start() {
  console.clear();
  console.log(colors.bold(colors.brightMagenta("==================================================")));
  console.log(colors.bold(colors.brightGreen("    Welcome to the Terminal-Based AI Chat System!")));
  console.log(colors.bold(colors.brightMagenta("==================================================")));
  console.log(colors.gray("Integrates Groq & Gemini with automatic fallback."));
  console.log(colors.gray("Author: Antigravity AI\n"));

  // Check if at least one service initialized
  if (!groqService && !geminiService) {
    console.error(colors.bold(colors.red("Critical Error: Both Groq and Gemini API keys are missing or invalid.")));
    console.error(colors.red("Please configure GROQ_API_KEY or GEMINI_API_KEY in your .env file."));
    rl.close();
    process.exit(1);
  }

  // Startup model selection menu
  console.log(colors.bold("Choose your startup model:"));
  if (groqService) {
    console.log(`1. ${colors.bold("Groq")} (${colors.dim(process.env.GROQ_MODEL || "llama-3.3-70b-versatile")})`);
  } else {
    console.log(`1. ${colors.gray("Groq (Unavailable - No API Key)")}`);
  }
  
  if (geminiService) {
    console.log(`2. ${colors.bold("Gemini")} (${colors.dim(process.env.GEMINI_MODEL || "gemini-1.5-flash")})`);
  } else {
    console.log(`2. ${colors.gray("Gemini (Unavailable - No API Key)")}`);
  }

  const choice = await rl.question(colors.cyan("\nEnter choice (1 or 2, default 1): "));
  if (choice.trim() === "2") {
    if (geminiService) {
      activeModel = "Gemini";
    } else {
      console.log(colors.yellow("Gemini key is missing. Defaulting to Groq..."));
      activeModel = "Groq";
    }
  } else {
    if (groqService) {
      activeModel = "Groq";
    } else {
      console.log(colors.yellow("Groq key is missing. Defaulting to Gemini..."));
      activeModel = "Gemini";
    }
  }

  console.log(colors.green(`\nUsing ${colors.bold(activeModel)} Model.`));
  printHelp();

  // Primary REPL Chat Loop
  while (true) {
    const promptColor = activeModel === "Groq" ? colors.brightCyan : colors.brightMagenta;
    const userPrompt = await rl.question(`${colors.bold(colors.brightGreen("User"))} (${promptColor(activeModel)}) > `);
    const cleanedPrompt = userPrompt.trim();

    if (!cleanedPrompt) {
      console.log(colors.yellow("Input cannot be empty. Please type something!\n"));
      continue;
    }

    // Command matching
    if (cleanedPrompt.startsWith("/")) {
      const command = cleanedPrompt.toLowerCase();
      if (command === "/exit") {
        console.log(colors.magenta("\nExiting chat. Goodbye!"));
        break;
      } else if (command === "/groq") {
        if (!groqService) {
          console.log(colors.red("Groq service is unavailable (API key missing).\n"));
        } else {
          activeModel = "Groq";
          console.log(colors.green(`\nUsing Groq Model (${process.env.GROQ_MODEL || "llama-3.3-70b-versatile"})\n`));
        }
        continue;
      } else if (command === "/gemini") {
        if (!geminiService) {
          console.log(colors.red("Gemini service is unavailable (API key missing).\n"));
        } else {
          activeModel = "Gemini";
          console.log(colors.green(`\nUsing Gemini Model (${process.env.GEMINI_MODEL || "gemini-1.5-flash"})\n`));
        }
        continue;
      } else if (command === "/clear") {
        clearScreen();
        continue;
      } else if (command === "/help") {
        printHelp();
        continue;
      } else {
        console.log(colors.red(`Unknown command: ${cleanedPrompt}. Type /help for details.\n`));
        continue;
      }
    }

    // Set up primary and secondary configurations based on current selection
    let primaryService = activeModel === "Groq" ? groqService : geminiService;
    let secondaryService = activeModel === "Groq" ? geminiService : groqService;
    let primaryName = activeModel;
    let secondaryName = activeModel === "Groq" ? "Gemini" : "Groq";

    // Handle fallback scenarios where one model was never initialized
    if (!primaryService) {
      // Auto fallback immediately if primary is not initialized
      primaryService = secondaryService;
      primaryName = secondaryName;
      console.log(colors.yellow(`Active model ${activeModel} is not initialized. Using ${primaryName} instead.`));
    }

    let isFallbackTriggered = false;

    // Stream the AI response with fallback handling
    process.stdout.write(`${colors.bold(colors.yellow("AI"))} > `);
    let fullResponse = "";

    try {
      const stream = generateWithFallback({
        primaryService,
        secondaryService,
        primaryName,
        secondaryName,
        prompt: cleanedPrompt,
        history,
        onFallback: (backupName, errorReason) => {
          isFallbackTriggered = true;
          // Clear current output line (which is 'AI > ')
          process.stdout.write("\r\x1b[K"); 
          console.log(colors.bold(colors.red("\nPrimary Model Failed.")));
          console.log(colors.red(`Reason: ${errorReason}`));
          console.log(colors.yellow(`Switching to ${backupName}...`));
          
          // Switch global active state
          activeModel = backupName;
          
          // Print new AI label for backup response stream
          process.stdout.write(`${colors.bold(colors.yellow("AI"))} > `);
        },
      });

      for await (const chunk of stream) {
        process.stdout.write(chunk);
        fullResponse += chunk;
      }
      
      console.log("\n"); // Newline after stream completion

      if (isFallbackTriggered) {
        console.log(colors.green("Response Generated Successfully.\n"));
      }

      // Save to chat history
      history.push({ role: "user", content: cleanedPrompt });
      history.push({ role: "assistant", content: fullResponse });

    } catch (err) {
      // Clear line and log critical failure
      process.stdout.write("\r\x1b[K"); 
      console.log(colors.bold(colors.red(`\nError: ${err.message}\n`)));
    }
  }

  rl.close();
}

start();
