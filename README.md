# Terminal-Based AI Chat System (Groq & Gemini)

A premium, interactive, terminal-based chatbot built with Node.js that integrates both **Groq** and **Gemini** APIs. The system features a custom ANSI color palette, real-time response streaming, interactive commands, and an automatic fallback architecture that switches models transparently if the primary API fails.

---

## Features

- **Dual API Integration:** Connects to Groq (`llama-3.3-70b-versatile`) and Gemini (`gemini-2.5-flash`).
- **Interactive Terminal UI:** A beautifully formatted colored output using custom ANSI escape codes (no external styling package overhead).
- **Streaming Responses:** Response tokens are displayed live as they are received from the API instead of waiting for the full block.
- **Model Switching at Runtime:** Switch between active models at any point using `/groq` and `/gemini` commands.
- **Automatic Fallback System:** If the primary selected model fails to initialize (e.g. rate limit, invalid key, service downtime), the system automatically triggers a failover, outputs status logs, and fulfills the prompt using the backup model.
- **Helper Commands:** Support for `/help`, `/clear` (clears screen and chat history), and `/exit`.

---

## Folder Structure

```
groq-gemini-chat/
├── services/
│   ├── groq.js         # Groq API integration (supports streaming)
│   └── gemini.js       # Gemini API integration (supports streaming)
├── utils/
│   ├── fallback.js     # Automatic failover mechanism between models
│   └── colors.js       # ANSI-based terminal color helper
├── .env                # Configured API keys (ignored by Git)
├── .env.example        # Environment variable template
├── index.js            # Main terminal chat loop and CLI command processor
├── package.json        # Node.js dependencies & scripts
└── README.md           # Documentation and review answers
```

---

## Installation & Setup

1. **Clone or navigate** to the project directory:
   ```bash
   cd groq-gemini-chat
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   Create a `.env` file in the root directory and add your API keys:
   ```env
   # API Keys
   GROQ_API_KEY=gsk_your_groq_key
   GEMINI_API_KEY=AQ.your_gemini_key

   # Optional Model Overrides
   GROQ_MODEL=llama-3.3-70b-versatile
   GEMINI_MODEL=gemini-2.5-flash
   ```

4. **Run the chatbot:**
   ```bash
   npm start
   ```

---

## Evaluation Review Answers

### 1. How API Calling Works
API calling in this application is done over HTTPS. When the user enters a prompt, the application constructs a payload containing the chat history and new message, and sends it to the respective model's API endpoint. 
- The libraries use the standard global `fetch` or HTTP clients under the hood.
- For streaming, the client establishes a Server-Sent Events (SSE) connection. This keeps an open socket where the server pushes small chunks of data (tokens) as they are computed, rather than sending a single large JSON response.

### 2. How Groq Integration Works
The Groq service is implemented in [services/groq.js](file:///C:/Users/nhsbh/.gemini/antigravity/scratch/groq-gemini-chat/services/groq.js). 
- It uses the official `groq-sdk` NPM package.
- It instantiates a client using the `GROQ_API_KEY` from environment variables.
- When calling `generateStream(prompt, history)`, it maps the general application chat history directly into OpenAI-compatible format: `[{ role: "user" | "assistant", content: "..." }]`.
- It sets `stream: true` in `groq.chat.completions.create` and iterates over the chunks using a standard `for await...of` loop, yielding individual token deltas.

### 3. How Gemini Integration Works
The Gemini service is implemented in [services/gemini.js](file:///C:/Users/nhsbh/.gemini/antigravity/scratch/groq-gemini-chat/services/gemini.js).
- It uses the official `@google/generative-ai` SDK.
- Because Gemini has specific structural requirements, the service maps our application history format (`role: "assistant"`) to Gemini's expected format (`role: "model"`) and wraps the message string in a `parts` array: `[{ role: "user" | "model", parts: [{ text: "..." }] }]`.
- It invokes `model.generateContentStream` with the compiled contents and yields the text chunks using `chunk.text()`.

### 4. How Fallback Logic Works
The fallback logic is decoupled and managed inside [utils/fallback.js](file:///C:/Users/nhsbh/.gemini/antigravity/scratch/groq-gemini-chat/utils/fallback.js).
- When a prompt is submitted, the system attempts to initialize the connection by retrieving the first chunk from the primary service's stream iterator.
- If it encounters a connection error, authorization error (invalid API key), or rate-limit failure before yielding text, the `catch` block intercepts it.
- The wrapper invokes a UI callback `onFallback` to output warning messages in yellow/red on the terminal and switches the active model selection.
- It then initializes the secondary backup model and streams its tokens seamlessly to the user.

### 5. Why Async/Await Is Used
Async/await is used because network requests to LLM endpoints are asynchronous operations that take time.
- Standard synchronous code blocks execution, which would freeze the terminal and make the UI unresponsive.
- Using `async/await` ensures that Node's single-threaded event loop can continue processing events (like keyboard inputs, terminal updates) while waiting for network responses.
- It enables the use of **Async Generators** (`async *generateStream`) and **Async Iterators** (`for await...of`), which are modern JavaScript patterns used to read streaming data chunks as soon as they cross the network sockets.

### 6. How Model Switching Is Implemented
Model switching is handled at runtime in [index.js](file:///C:/Users/nhsbh/.gemini/antigravity/scratch/groq-gemini-chat/index.js).
- The active model state is tracked in a simple string variable `activeModel` (either `"Groq"` or `"Gemini"`).
- During the REPL loop, the application inspects the user input. If it matches `/groq` or `/gemini`, it switches the `activeModel` variable.
- In the next turn, the loop assigns the primary service to the selected model and the secondary service to the other model.
- If a fallback fails over, the system automatically updates the `activeModel` variable so that subsequent prompts default to the working backup model.
